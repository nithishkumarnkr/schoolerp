import React, { useEffect, useState } from 'react';
import { FileText, Award, Download, Calendar, Eye } from 'lucide-react';
import AdminLayout from '@/layouts/AdminLayout';
import Loader from '@/components/Loader';
import { useAuth } from '@/contexts/AuthContext';
import { dbOnValue, dbGet } from '@/services/firebase';
import { objectToArray, formatDate } from '@/utils/helpers';

interface Exam {
  id: string;
  title: string;
  examType: string;
  classId: string;
  sectionId: string;
  subjectId: string;
  scheduledDate: string;
  totalMarks: number;
  isPublished: boolean;
}

interface ExamSubmission {
  submissionId: string;
  examId: string;
  studentId: string;
  fileUrl?: string;
  marksObtained?: number;
  isPublishedToStudent: boolean;
  comments?: string;
}

const StudentExams: React.FC = () => {
  const { user } = useAuth();
  const [exams, setExams] = useState<Exam[]>([]);
  const [submissions, setSubmissions] = useState<Record<string, ExamSubmission>>({});
  const [subjects, setSubjects] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user?.classId || !user?.sectionId) {
      setLoading(false);
      return;
    }

    const unsubs = [
      dbOnValue('exams', async (data) => {
        const allExams = objectToArray(data) as Exam[];
        // Filter ONLY for student's class+section
        const myExams = allExams.filter(e => 
          e.classId === user.classId && 
          e.sectionId === user.sectionId &&
          e.isPublished
        );
        setExams(myExams);

        // Load submissions for each exam
        const subs: Record<string, ExamSubmission> = {};
        for (const exam of myExams) {
          const subData = await dbGet(`examSubmissions/${exam.id}/${user.id}`);
          if (subData) {
            const subList = Object.values(subData) as ExamSubmission[];
            if (subList.length > 0 && subList[subList.length - 1].isPublishedToStudent) {
              subs[exam.id] = subList[subList.length - 1];
            }
          }
        }
        setSubmissions(subs);
        setLoading(false);
      }),
      dbOnValue('subjects', (data) => setSubjects(objectToArray(data))),
    ];

    return () => unsubs.forEach(u => u());
  }, [user]);

  const getSubjectName = (id: string) => subjects.find(s => s.id === id)?.name || '-';

  const getExamTypeColor = (type: string) => {
    const colors: Record<string, string> = {
      Weekly: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400',
      Unit: 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400',
      Quarterly: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400',
      HalfYearly: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
      Annual: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400',
    };
    return colors[type] || 'bg-gray-100 text-gray-700';
  };

  const getGrade = (marks: number, total: number) => {
    const percentage = (marks / total) * 100;
    if (percentage >= 90) return { grade: 'A+', color: 'text-emerald-500' };
    if (percentage >= 80) return { grade: 'A', color: 'text-green-500' };
    if (percentage >= 70) return { grade: 'B+', color: 'text-blue-500' };
    if (percentage >= 60) return { grade: 'B', color: 'text-cyan-500' };
    if (percentage >= 50) return { grade: 'C', color: 'text-amber-500' };
    if (percentage >= 40) return { grade: 'D', color: 'text-orange-500' };
    return { grade: 'F', color: 'text-red-500' };
  };

  if (loading) {
    return <AdminLayout><Loader text="Loading exams..." /></AdminLayout>;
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

  return (
    <AdminLayout>
      <div className="space-y-6 animate-fade-in">
        <div className="page-header">
          <div>
            <h1 className="page-title">My Exams & Results</h1>
            <p className="page-subtitle">View your exam results and answer sheets</p>
          </div>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-card border border-border rounded-xl p-4">
            <p className="text-sm text-muted-foreground">Total Exams</p>
            <p className="text-2xl font-bold text-foreground">{exams.length}</p>
          </div>
          <div className="bg-card border border-border rounded-xl p-4">
            <p className="text-sm text-muted-foreground">Results Published</p>
            <p className="text-2xl font-bold text-primary">{Object.keys(submissions).length}</p>
          </div>
          <div className="bg-card border border-border rounded-xl p-4">
            <p className="text-sm text-muted-foreground">Average Score</p>
            <p className="text-2xl font-bold text-emerald-500">
              {Object.keys(submissions).length > 0 
                ? Math.round(
                    Object.values(submissions).reduce((sum, s) => {
                      const exam = exams.find(e => e.id === s.examId);
                      return sum + ((s.marksObtained || 0) / (exam?.totalMarks || 100)) * 100;
                    }, 0) / Object.keys(submissions).length
                  )
                : 0}%
            </p>
          </div>
        </div>

        {/* Exams List */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {exams.map((exam) => {
            const submission = submissions[exam.id];
            const { grade, color } = submission 
              ? getGrade(submission.marksObtained || 0, exam.totalMarks)
              : { grade: '-', color: 'text-muted-foreground' };

            return (
              <div key={exam.id} className="bg-card border border-border rounded-xl overflow-hidden">
                <div className="p-4">
                  <div className="flex items-start justify-between mb-2">
                    <h3 className="font-semibold text-foreground">{exam.title}</h3>
                    <span className={`px-2 py-0.5 text-xs rounded-full ${getExamTypeColor(exam.examType)}`}>
                      {exam.examType}
                    </span>
                  </div>
                  
                  <div className="space-y-1 text-sm text-muted-foreground mb-4">
                    <div className="flex items-center gap-2">
                      <FileText className="w-4 h-4" />
                      {getSubjectName(exam.subjectId)}
                    </div>
                    <div className="flex items-center gap-2">
                      <Calendar className="w-4 h-4" />
                      {exam.scheduledDate ? formatDate(exam.scheduledDate) : 'Not scheduled'}
                    </div>
                    <div className="flex items-center gap-2">
                      <Award className="w-4 h-4" />
                      Total: {exam.totalMarks} marks
                    </div>
                  </div>

                  {submission ? (
                    <div className="p-4 bg-muted/50 rounded-lg">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-sm text-muted-foreground">Your Score</p>
                          <p className="text-xl font-bold text-foreground">
                            {submission.marksObtained}/{exam.totalMarks}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="text-sm text-muted-foreground">Grade</p>
                          <p className={`text-2xl font-bold ${color}`}>{grade}</p>
                        </div>
                      </div>
                      {submission.comments && (
                        <p className="text-xs text-muted-foreground mt-2 border-t border-border pt-2">
                          {submission.comments}
                        </p>
                      )}
                    </div>
                  ) : (
                    <div className="p-4 bg-muted/30 rounded-lg text-center">
                      <p className="text-sm text-muted-foreground">Results not published yet</p>
                    </div>
                  )}
                </div>

                {submission?.fileUrl && (
                  <div className="px-4 py-3 bg-muted/30 border-t border-border">
                    <a
                      href={submission.fileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm text-primary hover:underline flex items-center gap-2 justify-center"
                    >
                      <Eye className="w-4 h-4" />
                      View Answer Sheet
                    </a>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {exams.length === 0 && (
          <div className="text-center py-12 text-muted-foreground">
            No exams available for your class yet.
          </div>
        )}
      </div>
    </AdminLayout>
  );
};

export default StudentExams;
