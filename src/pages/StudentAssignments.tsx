import React, { useEffect, useState } from 'react';
import { Clock, Upload, CheckCircle, AlertCircle, FileText, Download, Eye } from 'lucide-react';
import AdminLayout from '@/layouts/AdminLayout';
import Modal from '@/components/Modal';
import Loader from '@/components/Loader';
import { dbOnValue, dbPush, dbGet, uploadToCloudinary } from '@/services/firebase';
import { objectToArray, formatDate } from '@/utils/helpers';
import { useAuth } from '@/contexts/AuthContext';
import { auditLog } from '@/services/auditLog';
import toast from 'react-hot-toast';

interface Assignment {
  id: string;
  title: string;
  description: string;
  classId: string;
  sectionId: string;
  subjectId: string;
  dueDate: string;
  allowLate: boolean;
  attachmentUrl?: string;
  status: 'Active' | 'Closed' | 'Deleted';
}

interface Submission {
  id: string;
  studentId: string;
  fileUrl: string;
  submittedAt: string;
  isLate: boolean;
  marks?: number;
  remarks?: string;
}

const StudentAssignments: React.FC = () => {
  const { user } = useAuth();
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [submissions, setSubmissions] = useState<Record<string, Submission>>({});
  const [subjects, setSubjects] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [selectedAssignment, setSelectedAssignment] = useState<Assignment | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!user?.classId || !user?.sectionId) {
      setLoading(false);
      return;
    }

    const unsubs = [
      dbOnValue('assignments', (data) => {
        const allAssignments = objectToArray(data) as Assignment[];
        // Filter ONLY for student's class+section
        const myAssignments = allAssignments.filter(a =>
          a.classId === user.classId &&
          a.sectionId === user.sectionId &&
          a.status !== 'Deleted'
        );
        setAssignments(myAssignments);
        setLoading(false);
      }),
      dbOnValue('subjects', (data) => setSubjects(objectToArray(data))),
    ];

    // Load my submissions
    const loadSubmissions = async () => {
      const allSubs: Record<string, Submission> = {};
      for (const assignment of assignments) {
        const data = await dbGet(`assignmentSubmissions/${assignment.id}`);
        if (data) {
          const mySub = Object.entries(data).find(([_, s]: any) => s.studentId === user.id);
          if (mySub) {
            allSubs[assignment.id] = { id: mySub[0], ...mySub[1] as any };
          }
        }
      }
      setSubmissions(allSubs);
    };

    if (assignments.length > 0 && user?.id) loadSubmissions();

    return () => unsubs.forEach(u => u());
  }, [user, assignments.length]);

  const getSubjectName = (id: string) => subjects.find(s => s.id === id)?.name || '-';

  const getAssignmentStatus = (assignment: Assignment) => {
    const now = new Date();
    const dueDate = new Date(assignment.dueDate);
    const mySubmission = submissions[assignment.id];

    if (mySubmission) {
      return { status: 'submitted', label: 'Submitted', canSubmit: false };
    }
    if (assignment.status === 'Closed') {
      return { status: 'closed', label: 'Closed', canSubmit: false };
    }
    if (now > dueDate) {
      if (assignment.allowLate) {
        return { status: 'late', label: 'Late Submission', canSubmit: true };
      }
      return { status: 'missed', label: 'Missed', canSubmit: false };
    }
    return { status: 'active', label: 'Active', canSubmit: true };
  };

  const handleSubmitClick = (assignment: Assignment) => {
    setSelectedAssignment(assignment);
    setFile(null);
    setShowSubmitModal(true);
  };

  const handleSubmit = async () => {
    if (!selectedAssignment || !file || !user) return;

    setSubmitting(true);
    try {
      const fileUrl = await uploadToCloudinary(file);
      const now = new Date();
      const isLate = now > new Date(selectedAssignment.dueDate);

      await dbPush(`assignmentSubmissions/${selectedAssignment.id}`, {
        studentId: user.id,
        studentName: user.name,
        fileUrl,
        submittedAt: now.toISOString(),
        isLate,
      });

      await auditLog.quizSubmit(selectedAssignment.id, user.id, 'assignment');
      toast.success('Assignment submitted successfully!');
      setShowSubmitModal(false);

      // Refresh submissions
      const data = await dbGet(`assignmentSubmissions/${selectedAssignment.id}`);
      if (data) {
        const mySub = Object.entries(data).find(([_, s]: any) => s.studentId === user.id);
        if (mySub) {
          setSubmissions(prev => ({
            ...prev,
            [selectedAssignment.id]: { id: mySub[0], ...mySub[1] as any }
          }));
        }
      }
    } catch (error) {
      toast.error('Failed to submit assignment');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <AdminLayout><Loader text="Loading assignments..." /></AdminLayout>;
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
            <h1 className="page-title">My Assignments</h1>
            <p className="page-subtitle">View and submit assignments</p>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-card border border-border rounded-xl p-4">
            <p className="text-2xl font-bold text-foreground">{assignments.length}</p>
            <p className="text-sm text-muted-foreground">Total</p>
          </div>
          <div className="bg-card border border-border rounded-xl p-4">
            <p className="text-2xl font-bold text-green-600">{Object.keys(submissions).length}</p>
            <p className="text-sm text-muted-foreground">Submitted</p>
          </div>
          <div className="bg-card border border-border rounded-xl p-4">
            <p className="text-2xl font-bold text-amber-600">
              {assignments.filter(a => getAssignmentStatus(a).status === 'active').length}
            </p>
            <p className="text-sm text-muted-foreground">Pending</p>
          </div>
          <div className="bg-card border border-border rounded-xl p-4">
            <p className="text-2xl font-bold text-red-600">
              {assignments.filter(a => getAssignmentStatus(a).status === 'missed').length}
            </p>
            <p className="text-sm text-muted-foreground">Missed</p>
          </div>
        </div>

        {/* Assignment List */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {assignments.map((assignment) => {
            const { status, label, canSubmit } = getAssignmentStatus(assignment);
            const mySubmission = submissions[assignment.id];

            return (
              <div key={assignment.id} className="bg-card border border-border rounded-xl overflow-hidden">
                <div className="p-4">
                  <div className="flex items-start justify-between mb-2">
                    <h3 className="font-semibold text-foreground">{assignment.title}</h3>
                    <span className={`px-2 py-0.5 text-xs rounded-full ${
                      status === 'submitted' ? 'bg-green-100 text-green-700' :
                      status === 'active' ? 'bg-blue-100 text-blue-700' :
                      status === 'late' ? 'bg-amber-100 text-amber-700' :
                      'bg-red-100 text-red-700'
                    }`}>
                      {label}
                    </span>
                  </div>

                  <p className="text-sm text-muted-foreground line-clamp-2 mb-3">{assignment.description}</p>

                  <div className="space-y-1 text-sm text-muted-foreground">
                    <div className="flex items-center gap-2">
                      <FileText className="w-4 h-4" />
                      {getSubjectName(assignment.subjectId)}
                    </div>
                    <div className="flex items-center gap-2">
                      <Clock className="w-4 h-4" />
                      Due: {formatDate(assignment.dueDate)}
                    </div>
                    {assignment.attachmentUrl && (
                      <a
                        href={assignment.attachmentUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-2 text-primary hover:underline"
                      >
                        <Download className="w-4 h-4" />
                        Download Attachment
                      </a>
                    )}
                  </div>

                  {mySubmission?.marks !== undefined && (
                    <div className="mt-3 p-2 bg-green-50 dark:bg-green-900/20 rounded-lg">
                      <p className="text-sm font-medium text-green-700 dark:text-green-400">
                        Marks: {mySubmission.marks}
                      </p>
                      {mySubmission.remarks && (
                        <p className="text-xs text-green-600 dark:text-green-500 mt-1">
                          {mySubmission.remarks}
                        </p>
                      )}
                    </div>
                  )}
                </div>

                <div className="px-4 py-3 bg-muted/30 border-t border-border">
                  {canSubmit ? (
                    <button
                      onClick={() => handleSubmitClick(assignment)}
                      className="btn-primary w-full text-sm"
                    >
                      <Upload className="w-4 h-4" />
                      Submit Assignment
                    </button>
                  ) : mySubmission ? (
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-muted-foreground flex items-center gap-1">
                        <CheckCircle className="w-4 h-4 text-green-500" />
                        Submitted {mySubmission.isLate && '(Late)'}
                      </span>
                      <a
                        href={mySubmission.fileUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-sm text-primary hover:underline"
                      >
                        <Eye className="w-4 h-4" />
                      </a>
                    </div>
                  ) : (
                    <p className="text-center text-sm text-muted-foreground">
                      {status === 'closed' ? 'Assignment closed' : 'Submission period ended'}
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {assignments.length === 0 && (
          <div className="text-center py-12 text-muted-foreground">
            No assignments available for your class yet.
          </div>
        )}

        {/* Submit Modal */}
        <Modal isOpen={showSubmitModal} onClose={() => setShowSubmitModal(false)} title={`Submit: ${selectedAssignment?.title}`} size="sm">
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">{selectedAssignment?.description}</p>

            <div>
              <label className="form-label">Upload File (PDF/Image) *</label>
              <input
                type="file"
                accept=".pdf,image/*"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                className="form-input"
              />
            </div>

            <div className="flex justify-end gap-3">
              <button onClick={() => setShowSubmitModal(false)} className="btn-outline">Cancel</button>
              <button
                onClick={handleSubmit}
                disabled={!file || submitting}
                className="btn-primary"
              >
                {submitting ? 'Submitting...' : 'Submit'}
              </button>
            </div>
          </div>
        </Modal>
      </div>
    </AdminLayout>
  );
};

export default StudentAssignments;
