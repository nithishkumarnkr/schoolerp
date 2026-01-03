import React, { useEffect, useState } from 'react';
import { Plus, Edit2, Trash2, Play, Clock, CheckCircle, Users, Calendar, Eye, Send } from 'lucide-react';
import AdminLayout from '@/layouts/AdminLayout';
import Modal from '@/components/Modal';
import ConfirmDialog from '@/components/ConfirmDialog';
import { dbOnValue, dbPush, dbUpdate, dbGet, uploadToCloudinary } from '@/services/firebase';
import { objectToArray, formatDate } from '@/utils/helpers';
import { useAuth } from '@/contexts/AuthContext';
import { useTeacherPermissions, getAcademicYear } from '@/hooks/usePermissions';
import { validateTeacherAction } from '@/services/permissions';
import { auditLog } from '@/services/auditLog';
import { notifications } from '@/services/notifications';
import toast from 'react-hot-toast';
import Loader from '@/components/Loader';

interface Question {
  qId: string;
  type: 'mcq' | 'descriptive';
  stem: string;
  options?: string[];
  correctAnswer?: string;
  marks: number;
}

interface Quiz {
  id: string;
  title: string;
  description: string;
  classId: string;
  sectionId: string;
  subjectId: string;
  createdBy: string;
  createdAt: string;
  scheduledDate: string;
  startTime: string;
  endTime: string;
  allowedAttempts: number;
  totalMarks: number;
  questions: Question[];
  isPublished: boolean;
  isActive: boolean;
  academicYear: string;
  scheduleForWeekend: boolean;
}

interface QuizSubmission {
  submissionId: string;
  quizId: string;
  studentId: string;
  studentName: string;
  answers: { qId: string; answer: string }[];
  submittedAt: string;
  isLate: boolean;
  marksObtained?: number;
  evaluatedBy?: string;
  evaluatedAt?: string;
  attemptNumber: number;
}

const initialQuizForm = {
  title: '',
  description: '',
  classId: '',
  sectionId: '',
  subjectId: '',
  scheduledDate: '',
  startTime: '09:00',
  endTime: '10:00',
  allowedAttempts: 1,
  scheduleForWeekend: false,
  isPublished: false,
  isActive: true,
};

const QuizManagement: React.FC = () => {
  const { user, isAdmin, isTeacher } = useAuth();
  const { assignedClassSections, loading: permLoading } = useTeacherPermissions();
  
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [classes, setClasses] = useState<any[]>([]);
  const [sections, setSections] = useState<any[]>([]);
  const [subjects, setSubjects] = useState<any[]>([]);
  const [students, setStudents] = useState<any[]>([]);
  const [submissions, setSubmissions] = useState<QuizSubmission[]>([]);
  const [loading, setLoading] = useState(true);
  
  const [showModal, setShowModal] = useState(false);
  const [showQuestionsModal, setShowQuestionsModal] = useState(false);
  const [showSubmissionsModal, setShowSubmissionsModal] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  
  const [editingQuiz, setEditingQuiz] = useState<Quiz | null>(null);
  const [deletingQuiz, setDeletingQuiz] = useState<Quiz | null>(null);
  const [selectedQuiz, setSelectedQuiz] = useState<Quiz | null>(null);
  
  const [formData, setFormData] = useState(initialQuizForm);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const unsubs = [
      dbOnValue('quizzes', (data) => {
        let list = objectToArray(data) as Quiz[];
        // Filter for teacher's assigned classes only
        if (isTeacher && !isAdmin) {
          list = list.filter(q => 
            assignedClassSections.some(a => a.classId === q.classId && a.sectionId === q.sectionId)
          );
        }
        setQuizzes(list);
        setLoading(false);
      }),
      dbOnValue('classes', (data) => setClasses(objectToArray(data))),
      dbOnValue('sections', (data) => setSections(objectToArray(data))),
      dbOnValue('subjects', (data) => setSubjects(objectToArray(data))),
      dbOnValue('students', (data) => setStudents(objectToArray(data).filter((s: any) => s.status === 'active'))),
    ];
    
    return () => unsubs.forEach(u => u());
  }, [isTeacher, isAdmin, assignedClassSections]);

  // Filter classes and sections based on teacher permissions
  const availableClasses = isTeacher && !isAdmin
    ? classes.filter(c => assignedClassSections.some(a => a.classId === c.id))
    : classes;
  
  const availableSections = sections.filter(s => 
    s.classId === formData.classId &&
    (isAdmin || assignedClassSections.some(a => a.classId === s.classId && a.sectionId === s.id))
  );

  const getClassName = (id: string) => classes.find(c => c.id === id)?.name || '-';
  const getSectionName = (id: string) => sections.find(s => s.id === id)?.name || '-';
  const getSubjectName = (id: string) => subjects.find(s => s.id === id)?.name || '-';

  // Get next weekend date
  const getNextWeekendDate = () => {
    const today = new Date();
    const dayOfWeek = today.getDay();
    const daysUntilSaturday = (6 - dayOfWeek + 7) % 7 || 7;
    const nextSaturday = new Date(today);
    nextSaturday.setDate(today.getDate() + daysUntilSaturday);
    return nextSaturday.toISOString().split('T')[0];
  };

  const handleOpenModal = (quiz?: Quiz) => {
    if (quiz) {
      setEditingQuiz(quiz);
      setFormData({
        title: quiz.title,
        description: quiz.description,
        classId: quiz.classId,
        sectionId: quiz.sectionId,
        subjectId: quiz.subjectId,
        scheduledDate: quiz.scheduledDate,
        startTime: quiz.startTime,
        endTime: quiz.endTime,
        allowedAttempts: quiz.allowedAttempts,
        scheduleForWeekend: quiz.scheduleForWeekend,
        isPublished: quiz.isPublished,
        isActive: quiz.isActive,
      });
      setQuestions(quiz.questions || []);
    } else {
      setEditingQuiz(null);
      setFormData({
        ...initialQuizForm,
        classId: assignedClassSections[0]?.classId || '',
        sectionId: assignedClassSections[0]?.sectionId || '',
      });
      setQuestions([]);
    }
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.title || !formData.classId || !formData.sectionId) {
      toast.error('Please fill all required fields');
      return;
    }

    // Validate teacher permission
    if (!isAdmin) {
      const validation = await validateTeacherAction(
        user?.id || '',
        user?.role || '',
        formData.classId,
        formData.sectionId,
        'create quizzes'
      );
      if (!validation.allowed) {
        toast.error(validation.error);
        auditLog.permissionDenied('quiz_create', `quizzes`, validation.error || '');
        return;
      }
    }

    setSaving(true);
    try {
      const quizData = {
        ...formData,
        scheduledDate: formData.scheduleForWeekend ? getNextWeekendDate() : formData.scheduledDate,
        totalMarks: questions.reduce((sum, q) => sum + q.marks, 0),
        questions,
        academicYear: getAcademicYear(),
        createdBy: user?.id,
      };

      if (editingQuiz) {
        await dbUpdate(`quizzes/${editingQuiz.id}`, quizData);
        await auditLog.quizEdit(editingQuiz.id, quizData);
        toast.success('Quiz updated');
      } else {
        const id = await dbPush('quizzes', quizData);
        if (id) await auditLog.quizCreate(id, formData.title, formData.classId, formData.sectionId);
        toast.success('Quiz created');
      }
      
      setShowModal(false);
    } catch (error) {
      toast.error('Failed to save quiz');
    } finally {
      setSaving(false);
    }
  };

  const handlePublish = async (quiz: Quiz) => {
    try {
      await dbUpdate(`quizzes/${quiz.id}`, { isPublished: true });
      await auditLog.quizPublish(quiz.id, quiz.title);
      
      // Notify students
      await notifications.quizPublished(quiz.classId, quiz.sectionId, quiz.title, quiz.id);
      
      toast.success('Quiz published and students notified');
    } catch (error) {
      toast.error('Failed to publish quiz');
    }
  };

  const handleDelete = async () => {
    if (!deletingQuiz) return;
    try {
      await dbUpdate(`quizzes/${deletingQuiz.id}`, { isActive: false, status: 'Deleted' });
      await auditLog.quizDelete(deletingQuiz.id, deletingQuiz.title);
      toast.success('Quiz deleted');
    } catch (error) {
      toast.error('Failed to delete quiz');
    } finally {
      setIsDeleteOpen(false);
      setDeletingQuiz(null);
    }
  };

  const addQuestion = () => {
    setQuestions([
      ...questions,
      {
        qId: `q_${Date.now()}`,
        type: 'mcq',
        stem: '',
        options: ['', '', '', ''],
        correctAnswer: '',
        marks: 1,
      },
    ]);
  };

  const updateQuestion = (index: number, updates: Partial<Question>) => {
    const updated = [...questions];
    updated[index] = { ...updated[index], ...updates };
    setQuestions(updated);
  };

  const removeQuestion = (index: number) => {
    setQuestions(questions.filter((_, i) => i !== index));
  };

  const viewSubmissions = async (quiz: Quiz) => {
    setSelectedQuiz(quiz);
    const data = await dbGet(`quizSubmissions/${quiz.id}`);
    if (data) {
      setSubmissions(objectToArray(data) as QuizSubmission[]);
    } else {
      setSubmissions([]);
    }
    setShowSubmissionsModal(true);
  };

  const getSubmissionCount = (quizId: string) => {
    return submissions.filter(s => s.quizId === quizId).length;
  };

  if (loading || permLoading) {
    return <AdminLayout><Loader text="Loading quizzes..." /></AdminLayout>;
  }

  return (
    <AdminLayout>
      <div className="space-y-6 animate-fade-in">
        <div className="page-header">
          <div>
            <h1 className="page-title">Weekend Quizzes</h1>
            <p className="page-subtitle">Create and manage quizzes for your assigned classes</p>
          </div>
          <button onClick={() => handleOpenModal()} className="btn-primary">
            <Plus className="w-4 h-4" />
            Create Quiz
          </button>
        </div>

        {/* Quiz Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {quizzes.filter(q => q.isActive !== false).map((quiz) => (
            <div key={quiz.id} className="bg-card border border-border rounded-xl overflow-hidden hover:shadow-lg transition-shadow">
              <div className="p-4">
                <div className="flex items-start justify-between mb-3">
                  <h3 className="font-semibold text-foreground">{quiz.title}</h3>
                  <span className={`px-2 py-0.5 text-xs rounded-full ${
                    quiz.isPublished 
                      ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400'
                      : 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400'
                  }`}>
                    {quiz.isPublished ? 'Published' : 'Draft'}
                  </span>
                </div>
                
                <p className="text-sm text-muted-foreground line-clamp-2 mb-3">{quiz.description}</p>
                
                <div className="flex flex-wrap gap-2 mb-3">
                  <span className="px-2 py-0.5 bg-primary/10 text-primary text-xs rounded-full">
                    {getClassName(quiz.classId)} - {getSectionName(quiz.sectionId)}
                  </span>
                  <span className="px-2 py-0.5 bg-secondary text-secondary-foreground text-xs rounded-full">
                    {getSubjectName(quiz.subjectId)}
                  </span>
                </div>

                <div className="space-y-1 text-sm text-muted-foreground">
                  <div className="flex items-center gap-2">
                    <Calendar className="w-4 h-4" />
                    {formatDate(quiz.scheduledDate)}
                    {quiz.scheduleForWeekend && <span className="text-xs text-amber-500">(Weekend)</span>}
                  </div>
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4" />
                    {quiz.startTime} - {quiz.endTime}
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4" />
                    {quiz.questions?.length || 0} questions • {quiz.totalMarks} marks
                  </div>
                </div>
              </div>

              <div className="px-4 py-3 bg-muted/30 border-t border-border flex items-center justify-between">
                <button
                  onClick={() => viewSubmissions(quiz)}
                  className="text-sm text-primary hover:underline flex items-center gap-1"
                >
                  <Users className="w-4 h-4" />
                  View Submissions
                </button>
                <div className="flex items-center gap-1">
                  {!quiz.isPublished && (
                    <button
                      onClick={() => handlePublish(quiz)}
                      className="p-1.5 rounded-lg hover:bg-green-100 text-green-600 transition-colors"
                      title="Publish"
                    >
                      <Send className="w-4 h-4" />
                    </button>
                  )}
                  <button
                    onClick={() => handleOpenModal(quiz)}
                    className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground transition-colors"
                    title="Edit"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => { setDeletingQuiz(quiz); setIsDeleteOpen(true); }}
                    className="p-1.5 rounded-lg hover:bg-destructive/10 text-destructive transition-colors"
                    title="Delete"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>

        {quizzes.filter(q => q.isActive !== false).length === 0 && (
          <div className="text-center py-12 text-muted-foreground">
            No quizzes found. Create your first quiz!
          </div>
        )}

        {/* Create/Edit Quiz Modal */}
        <Modal
          isOpen={showModal}
          onClose={() => setShowModal(false)}
          title={editingQuiz ? 'Edit Quiz' : 'Create Quiz'}
          size="lg"
        >
          <form onSubmit={handleSubmit} className="space-y-4 max-h-[70vh] overflow-y-auto">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="md:col-span-2">
                <label className="form-label">Quiz Title *</label>
                <input
                  type="text"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  className="form-input"
                  required
                />
              </div>
              
              <div className="md:col-span-2">
                <label className="form-label">Description</label>
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="form-input min-h-[60px]"
                />
              </div>

              <div>
                <label className="form-label">Class *</label>
                <select
                  value={formData.classId}
                  onChange={(e) => setFormData({ ...formData, classId: e.target.value, sectionId: '' })}
                  className="form-select"
                  required
                >
                  <option value="">Select Class</option>
                  {availableClasses.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>

              <div>
                <label className="form-label">Section *</label>
                <select
                  value={formData.sectionId}
                  onChange={(e) => setFormData({ ...formData, sectionId: e.target.value })}
                  className="form-select"
                  required
                  disabled={!formData.classId}
                >
                  <option value="">Select Section</option>
                  {availableSections.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>

              <div>
                <label className="form-label">Subject</label>
                <select
                  value={formData.subjectId}
                  onChange={(e) => setFormData({ ...formData, subjectId: e.target.value })}
                  className="form-select"
                >
                  <option value="">Select Subject</option>
                  {subjects.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>

              <div>
                <label className="form-label">Allowed Attempts</label>
                <input
                  type="number"
                  min="1"
                  max="5"
                  value={formData.allowedAttempts}
                  onChange={(e) => setFormData({ ...formData, allowedAttempts: parseInt(e.target.value) })}
                  className="form-input"
                />
              </div>

              <div className="md:col-span-2">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.scheduleForWeekend}
                    onChange={(e) => setFormData({ ...formData, scheduleForWeekend: e.target.checked })}
                    className="rounded border-border"
                  />
                  <span className="text-sm">Schedule for Next Weekend (Saturday)</span>
                </label>
              </div>

              {!formData.scheduleForWeekend && (
                <div>
                  <label className="form-label">Scheduled Date</label>
                  <input
                    type="date"
                    value={formData.scheduledDate}
                    onChange={(e) => setFormData({ ...formData, scheduledDate: e.target.value })}
                    className="form-input"
                  />
                </div>
              )}

              <div>
                <label className="form-label">Start Time</label>
                <input
                  type="time"
                  value={formData.startTime}
                  onChange={(e) => setFormData({ ...formData, startTime: e.target.value })}
                  className="form-input"
                />
              </div>

              <div>
                <label className="form-label">End Time</label>
                <input
                  type="time"
                  value={formData.endTime}
                  onChange={(e) => setFormData({ ...formData, endTime: e.target.value })}
                  className="form-input"
                />
              </div>
            </div>

            {/* Questions Section */}
            <div className="border-t border-border pt-4">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-semibold text-foreground">Questions</h3>
                <button
                  type="button"
                  onClick={addQuestion}
                  className="btn-outline text-sm"
                >
                  <Plus className="w-4 h-4" />
                  Add Question
                </button>
              </div>

              <div className="space-y-4">
                {questions.map((q, idx) => (
                  <div key={q.qId} className="p-4 bg-muted/30 rounded-lg border border-border">
                    <div className="flex items-start justify-between mb-3">
                      <span className="text-sm font-medium text-muted-foreground">Question {idx + 1}</span>
                      <button
                        type="button"
                        onClick={() => removeQuestion(idx)}
                        className="text-destructive hover:text-destructive/80"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    
                    <div className="space-y-3">
                      <div className="flex gap-3">
                        <select
                          value={q.type}
                          onChange={(e) => updateQuestion(idx, { type: e.target.value as 'mcq' | 'descriptive' })}
                          className="form-select w-32"
                        >
                          <option value="mcq">MCQ</option>
                          <option value="descriptive">Descriptive</option>
                        </select>
                        <input
                          type="number"
                          min="1"
                          value={q.marks}
                          onChange={(e) => updateQuestion(idx, { marks: parseInt(e.target.value) })}
                          className="form-input w-20"
                          placeholder="Marks"
                        />
                      </div>

                      <textarea
                        value={q.stem}
                        onChange={(e) => updateQuestion(idx, { stem: e.target.value })}
                        className="form-input min-h-[60px]"
                        placeholder="Enter question..."
                      />

                      {q.type === 'mcq' && (
                        <div className="grid grid-cols-2 gap-2">
                          {q.options?.map((opt, optIdx) => (
                            <input
                              key={optIdx}
                              type="text"
                              value={opt}
                              onChange={(e) => {
                                const newOptions = [...(q.options || [])];
                                newOptions[optIdx] = e.target.value;
                                updateQuestion(idx, { options: newOptions });
                              }}
                              className="form-input text-sm"
                              placeholder={`Option ${optIdx + 1}`}
                            />
                          ))}
                          <select
                            value={q.correctAnswer}
                            onChange={(e) => updateQuestion(idx, { correctAnswer: e.target.value })}
                            className="form-select col-span-2 text-sm"
                          >
                            <option value="">Select Correct Answer</option>
                            {q.options?.map((opt, optIdx) => (
                              <option key={optIdx} value={opt}>{opt || `Option ${optIdx + 1}`}</option>
                            ))}
                          </select>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t border-border sticky bottom-0 bg-card">
              <button type="button" onClick={() => setShowModal(false)} className="btn-outline">
                Cancel
              </button>
              <button type="submit" className="btn-primary" disabled={saving}>
                {saving ? 'Saving...' : editingQuiz ? 'Update Quiz' : 'Create Quiz'}
              </button>
            </div>
          </form>
        </Modal>

        {/* Submissions Modal */}
        <Modal
          isOpen={showSubmissionsModal}
          onClose={() => setShowSubmissionsModal(false)}
          title={`Submissions: ${selectedQuiz?.title}`}
          size="lg"
        >
          <div className="space-y-4">
            {submissions.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">No submissions yet</p>
            ) : (
              <div className="space-y-3">
                {submissions.map((sub) => (
                  <div key={sub.submissionId} className="p-4 bg-muted/30 rounded-lg border border-border">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-medium text-foreground">{sub.studentName}</p>
                        <p className="text-sm text-muted-foreground">
                          Submitted: {formatDate(sub.submittedAt)}
                          {sub.isLate && <span className="text-amber-500 ml-2">(Late)</span>}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-lg font-bold text-primary">
                          {sub.marksObtained !== undefined ? `${sub.marksObtained}/${selectedQuiz?.totalMarks}` : 'Pending'}
                        </p>
                        <p className="text-xs text-muted-foreground">Attempt #{sub.attemptNumber}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Modal>

        <ConfirmDialog
          isOpen={isDeleteOpen}
          onClose={() => setIsDeleteOpen(false)}
          onConfirm={handleDelete}
          title="Delete Quiz"
          message={`Are you sure you want to delete "${deletingQuiz?.title}"?`}
          confirmText="Delete"
          type="danger"
        />
      </div>
    </AdminLayout>
  );
};

export default QuizManagement;
