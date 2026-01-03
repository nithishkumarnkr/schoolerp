import React, { useEffect, useState } from 'react';
import { Clock, Play, CheckCircle, AlertCircle, FileText, Award } from 'lucide-react';
import AdminLayout from '@/layouts/AdminLayout';
import Loader from '@/components/Loader';
import { useAuth } from '@/contexts/AuthContext';
import { dbOnValue, dbPush, dbGet } from '@/services/firebase';
import { objectToArray, formatDate } from '@/utils/helpers';
import { auditLog } from '@/services/auditLog';
import toast from 'react-hot-toast';

interface Quiz {
  id: string;
  title: string;
  description: string;
  classId: string;
  sectionId: string;
  subjectId: string;
  scheduledDate: string;
  startTime: string;
  endTime: string;
  totalMarks: number;
  questions: any[];
  isPublished: boolean;
  allowedAttempts: number;
}

interface Submission {
  submissionId: string;
  quizId: string;
  marksObtained?: number;
  submittedAt: string;
  attemptNumber: number;
}

const StudentQuizzes: React.FC = () => {
  const { user } = useAuth();
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [submissions, setSubmissions] = useState<Record<string, Submission[]>>({});
  const [subjects, setSubjects] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [attemptingQuiz, setAttemptingQuiz] = useState<Quiz | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!user?.classId || !user?.sectionId) {
      setLoading(false);
      return;
    }

    const unsubs = [
      dbOnValue('quizzes', (data) => {
        const allQuizzes = objectToArray(data) as Quiz[];
        // Filter ONLY for student's class+section
        const myQuizzes = allQuizzes.filter(q => 
          q.classId === user.classId && 
          q.sectionId === user.sectionId &&
          q.isPublished
        );
        setQuizzes(myQuizzes);
        setLoading(false);
      }),
      dbOnValue('subjects', (data) => setSubjects(objectToArray(data))),
    ];

    // Load submissions
    const loadSubmissions = async () => {
      const allSubs: Record<string, Submission[]> = {};
      for (const quiz of quizzes) {
        const data = await dbGet(`quizSubmissions/${quiz.id}`);
        if (data) {
          const studentSubs = Object.values(data).filter((s: any) => s.studentId === user.id);
          allSubs[quiz.id] = studentSubs as Submission[];
        }
      }
      setSubmissions(allSubs);
    };
    
    if (quizzes.length > 0) loadSubmissions();

    return () => unsubs.forEach(u => u());
  }, [user, quizzes.length]);

  const getSubjectName = (id: string) => subjects.find(s => s.id === id)?.name || '-';

  const getQuizStatus = (quiz: Quiz) => {
    const now = new Date();
    const quizDate = new Date(quiz.scheduledDate);
    const [startH, startM] = quiz.startTime.split(':').map(Number);
    const [endH, endM] = quiz.endTime.split(':').map(Number);
    
    const startTime = new Date(quizDate);
    startTime.setHours(startH, startM, 0);
    
    const endTime = new Date(quizDate);
    endTime.setHours(endH, endM, 0);

    const mySubs = submissions[quiz.id] || [];
    const attemptCount = mySubs.length;

    if (attemptCount >= quiz.allowedAttempts) {
      return { status: 'completed', label: 'Completed', canAttempt: false };
    }
    if (now < startTime) {
      return { status: 'upcoming', label: 'Upcoming', canAttempt: false };
    }
    if (now > endTime) {
      return { status: 'missed', label: 'Missed', canAttempt: false };
    }
    return { status: 'active', label: 'Active Now', canAttempt: true };
  };

  const handleStartQuiz = (quiz: Quiz) => {
    setAttemptingQuiz(quiz);
    setAnswers({});
  };

  const handleSubmitQuiz = async () => {
    if (!attemptingQuiz || !user) return;

    setSubmitting(true);
    try {
      // Auto-evaluate MCQs
      let marksObtained = 0;
      attemptingQuiz.questions.forEach(q => {
        if (q.type === 'mcq' && answers[q.qId] === q.correctAnswer) {
          marksObtained += q.marks;
        }
      });

      const mySubs = submissions[attemptingQuiz.id] || [];
      
      await dbPush(`quizSubmissions/${attemptingQuiz.id}`, {
        quizId: attemptingQuiz.id,
        studentId: user.id,
        studentName: user.name,
        answers: Object.entries(answers).map(([qId, answer]) => ({ qId, answer })),
        submittedAt: new Date().toISOString(),
        isLate: false,
        marksObtained,
        attemptNumber: mySubs.length + 1,
      });

      await auditLog.quizSubmit(attemptingQuiz.id, user.id, `sub_${Date.now()}`);
      
      toast.success(`Quiz submitted! You scored ${marksObtained}/${attemptingQuiz.totalMarks}`);
      setAttemptingQuiz(null);
    } catch (error) {
      toast.error('Failed to submit quiz');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <AdminLayout><Loader text="Loading quizzes..." /></AdminLayout>;
  }

  if (!user?.classId || !user?.sectionId) {
    return (
      <AdminLayout>
        <div className="text-center py-12 text-muted-foreground">
          Please contact admin to assign your class and section.
        </div>
      </AdminLayout>
    );
  }

  // Quiz attempt view
  if (attemptingQuiz) {
    return (
      <AdminLayout>
        <div className="max-w-3xl mx-auto space-y-6 animate-fade-in">
          <div className="bg-card border border-border rounded-xl p-6">
            <h1 className="text-xl font-bold text-foreground">{attemptingQuiz.title}</h1>
            <p className="text-muted-foreground mt-1">{attemptingQuiz.description}</p>
            <div className="flex gap-4 mt-3 text-sm text-muted-foreground">
              <span>Total Marks: {attemptingQuiz.totalMarks}</span>
              <span>Questions: {attemptingQuiz.questions.length}</span>
            </div>
          </div>

          <div className="space-y-4">
            {attemptingQuiz.questions.map((q, idx) => (
              <div key={q.qId} className="bg-card border border-border rounded-xl p-6">
                <div className="flex justify-between mb-3">
                  <span className="font-medium text-foreground">Question {idx + 1}</span>
                  <span className="text-sm text-muted-foreground">{q.marks} marks</span>
                </div>
                <p className="text-foreground mb-4">{q.stem}</p>
                
                {q.type === 'mcq' ? (
                  <div className="space-y-2">
                    {q.options?.map((opt: string, optIdx: number) => (
                      <label key={optIdx} className="flex items-center gap-3 p-3 rounded-lg border border-border hover:bg-muted/50 cursor-pointer">
                        <input
                          type="radio"
                          name={q.qId}
                          value={opt}
                          checked={answers[q.qId] === opt}
                          onChange={(e) => setAnswers({ ...answers, [q.qId]: e.target.value })}
                          className="text-primary"
                        />
                        <span className="text-foreground">{opt}</span>
                      </label>
                    ))}
                  </div>
                ) : (
                  <textarea
                    value={answers[q.qId] || ''}
                    onChange={(e) => setAnswers({ ...answers, [q.qId]: e.target.value })}
                    className="form-input min-h-[100px]"
                    placeholder="Enter your answer..."
                  />
                )}
              </div>
            ))}
          </div>

          <div className="flex gap-3">
            <button
              onClick={() => setAttemptingQuiz(null)}
              className="btn-outline flex-1"
            >
              Cancel
            </button>
            <button
              onClick={handleSubmitQuiz}
              disabled={submitting}
              className="btn-primary flex-1"
            >
              {submitting ? 'Submitting...' : 'Submit Quiz'}
            </button>
          </div>
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <div className="space-y-6 animate-fade-in">
        <div className="page-header">
          <div>
            <h1 className="page-title">My Quizzes</h1>
            <p className="page-subtitle">View and attempt quizzes for your class</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {quizzes.map((quiz) => {
            const { status, label, canAttempt } = getQuizStatus(quiz);
            const mySubs = submissions[quiz.id] || [];
            const bestScore = mySubs.length > 0 
              ? Math.max(...mySubs.map(s => s.marksObtained || 0))
              : null;

            return (
              <div key={quiz.id} className="bg-card border border-border rounded-xl overflow-hidden">
                <div className="p-4">
                  <div className="flex items-start justify-between mb-2">
                    <h3 className="font-semibold text-foreground">{quiz.title}</h3>
                    <span className={`px-2 py-0.5 text-xs rounded-full ${
                      status === 'active' ? 'bg-green-100 text-green-700' :
                      status === 'completed' ? 'bg-blue-100 text-blue-700' :
                      status === 'upcoming' ? 'bg-amber-100 text-amber-700' :
                      'bg-red-100 text-red-700'
                    }`}>
                      {label}
                    </span>
                  </div>
                  
                  <p className="text-sm text-muted-foreground line-clamp-2 mb-3">{quiz.description}</p>
                  
                  <div className="space-y-1 text-sm text-muted-foreground">
                    <div className="flex items-center gap-2">
                      <FileText className="w-4 h-4" />
                      {getSubjectName(quiz.subjectId)}
                    </div>
                    <div className="flex items-center gap-2">
                      <Clock className="w-4 h-4" />
                      {formatDate(quiz.scheduledDate)} • {quiz.startTime} - {quiz.endTime}
                    </div>
                    <div className="flex items-center gap-2">
                      <Award className="w-4 h-4" />
                      {quiz.totalMarks} marks • {quiz.questions?.length} questions
                    </div>
                  </div>

                  {bestScore !== null && (
                    <div className="mt-3 p-2 bg-primary/10 rounded-lg">
                      <p className="text-sm text-primary font-medium">
                        Best Score: {bestScore}/{quiz.totalMarks}
                      </p>
                    </div>
                  )}
                </div>

                <div className="px-4 py-3 bg-muted/30 border-t border-border">
                  {canAttempt ? (
                    <button
                      onClick={() => handleStartQuiz(quiz)}
                      className="btn-primary w-full text-sm"
                    >
                      <Play className="w-4 h-4" />
                      Start Quiz
                    </button>
                  ) : mySubs.length > 0 ? (
                    <div className="text-center text-sm text-muted-foreground">
                      Attempts: {mySubs.length}/{quiz.allowedAttempts}
                    </div>
                  ) : (
                    <div className="text-center text-sm text-muted-foreground">
                      {status === 'upcoming' ? 'Available soon' : 'Not available'}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {quizzes.length === 0 && (
          <div className="text-center py-12 text-muted-foreground">
            No quizzes available for your class yet.
          </div>
        )}
      </div>
    </AdminLayout>
  );
};

export default StudentQuizzes;
