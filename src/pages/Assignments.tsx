import React, { useEffect, useState } from 'react';
import { Plus, Edit2, Trash2, Eye, Upload, CheckCircle, Clock, AlertCircle, FileText, Download } from 'lucide-react';
import AdminLayout from '@/layouts/AdminLayout';
import Modal from '@/components/Modal';
import ConfirmDialog from '@/components/ConfirmDialog';
import Loader from '@/components/Loader';
import { dbOnValue, dbPush, dbUpdate, dbGet, uploadToCloudinary } from '@/services/firebase';
import { objectToArray, formatDate } from '@/utils/helpers';
import { useAuth } from '@/contexts/AuthContext';
import { useTeacherPermissions, getAcademicYear } from '@/hooks/usePermissions';
import { validateTeacherAction } from '@/services/permissions';
import { auditLog } from '@/services/auditLog';
import toast from 'react-hot-toast';

interface Assignment {
  id: string;
  title: string;
  description: string;
  classId: string;
  sectionId: string;
  subjectId: string;
  assignedBy: string;
  dueDate: string;
  allowLate: boolean;
  attachmentUrl?: string;
  academicYear: string;
  createdAt: string;
  status: 'Active' | 'Closed' | 'Deleted';
}

interface Submission {
  id: string;
  studentId: string;
  studentName: string;
  fileUrl: string;
  submittedAt: string;
  isLate: boolean;
  marks?: number;
  remarks?: string;
  evaluatedBy?: string;
  evaluatedAt?: string;
}

const initialForm = {
  title: '',
  description: '',
  classId: '',
  sectionId: '',
  subjectId: '',
  dueDate: '',
  allowLate: false,
};

const Assignments: React.FC = () => {
  const { user, isAdmin } = useAuth();
  const { assignedClassSections, loading: permLoading } = useTeacherPermissions();

  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [submissions, setSubmissions] = useState<Record<string, Submission[]>>({});
  const [classes, setClasses] = useState<any[]>([]);
  const [sections, setSections] = useState<any[]>([]);
  const [subjects, setSubjects] = useState<any[]>([]);
  const [students, setStudents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [showModal, setShowModal] = useState(false);
  const [showSubmissionsModal, setShowSubmissionsModal] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [editingAssignment, setEditingAssignment] = useState<Assignment | null>(null);
  const [deletingAssignment, setDeletingAssignment] = useState<Assignment | null>(null);
  const [selectedAssignment, setSelectedAssignment] = useState<Assignment | null>(null);

  const [formData, setFormData] = useState(initialForm);
  const [file, setFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);

  // Grading state
  const [gradingSubmission, setGradingSubmission] = useState<Submission | null>(null);
  const [gradeData, setGradeData] = useState({ marks: 0, remarks: '' });

  useEffect(() => {
    const unsubs = [
      dbOnValue('assignments', (data) => {
        let list = objectToArray(data) as Assignment[];
        // Filter for teacher's assigned classes only
        if (!isAdmin) {
          list = list.filter(a =>
            assignedClassSections.some(ac => ac.classId === a.classId && ac.sectionId === a.sectionId)
          );
        }
        setAssignments(list.filter(a => a.status !== 'Deleted'));
        setLoading(false);
      }),
      dbOnValue('classes', (data) => setClasses(objectToArray(data).filter((c: any) => !c.isDeleted))),
      dbOnValue('sections', (data) => setSections(objectToArray(data).filter((s: any) => !s.isDeleted))),
      dbOnValue('subjects', (data) => setSubjects(objectToArray(data))),
      dbOnValue('students', (data) => setStudents(objectToArray(data).filter((s: any) => s.status === 'active'))),
    ];

    return () => unsubs.forEach(u => u());
  }, [isAdmin, assignedClassSections]);

  // Filter based on permissions
  const availableClasses = isAdmin
    ? classes
    : classes.filter(c => assignedClassSections.some(a => a.classId === c.id));

  const availableSections = sections.filter(s =>
    s.classId === formData.classId &&
    (isAdmin || assignedClassSections.some(a => a.classId === s.classId && a.sectionId === s.id))
  );

  const getClassName = (id: string) => classes.find(c => c.id === id)?.name || '-';
  const getSectionName = (id: string) => sections.find(s => s.id === id)?.name || '-';
  const getSubjectName = (id: string) => subjects.find(s => s.id === id)?.name || '-';

  const handleOpenModal = (assignment?: Assignment) => {
    if (assignment) {
      setEditingAssignment(assignment);
      setFormData({
        title: assignment.title,
        description: assignment.description,
        classId: assignment.classId,
        sectionId: assignment.sectionId,
        subjectId: assignment.subjectId,
        dueDate: assignment.dueDate,
        allowLate: assignment.allowLate,
      });
    } else {
      setEditingAssignment(null);
      setFormData({
        ...initialForm,
        classId: assignedClassSections[0]?.classId || '',
        sectionId: assignedClassSections[0]?.sectionId || '',
      });
    }
    setFile(null);
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.title || !formData.classId || !formData.sectionId || !formData.dueDate) {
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
        'create assignments'
      );
      if (!validation.allowed) {
        toast.error(validation.error);
        return;
      }
    }

    setSaving(true);
    try {
      let attachmentUrl = editingAssignment?.attachmentUrl;

      // Upload file if provided
      if (file) {
        attachmentUrl = await uploadToCloudinary(file);
      }

      const assignmentData = {
        ...formData,
        attachmentUrl,
        academicYear: getAcademicYear(),
        assignedBy: user?.id,
        status: 'Active',
      };

      if (editingAssignment) {
        await dbUpdate(`assignments/${editingAssignment.id}`, assignmentData);
        toast.success('Assignment updated');
      } else {
        const id = await dbPush('assignments', { ...assignmentData, createdAt: new Date().toISOString() });
        if (id) await auditLog.materialUpload(id, formData.title, 'Assignment', formData.classId);
        toast.success('Assignment created');
      }

      setShowModal(false);
    } catch (error) {
      toast.error('Failed to save assignment');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deletingAssignment) return;
    try {
      await dbUpdate(`assignments/${deletingAssignment.id}`, { status: 'Deleted' });
      toast.success('Assignment deleted');
    } catch (error) {
      toast.error('Failed to delete');
    } finally {
      setIsDeleteOpen(false);
      setDeletingAssignment(null);
    }
  };

  const viewSubmissions = async (assignment: Assignment) => {
    setSelectedAssignment(assignment);
    const data = await dbGet(`assignmentSubmissions/${assignment.id}`);
    if (data) {
      setSubmissions({ [assignment.id]: objectToArray(data) as Submission[] });
    } else {
      setSubmissions({ [assignment.id]: [] });
    }
    setShowSubmissionsModal(true);
  };

  const handleGradeSubmit = async () => {
    if (!gradingSubmission || !selectedAssignment) return;
    try {
      await dbUpdate(`assignmentSubmissions/${selectedAssignment.id}/${gradingSubmission.id}`, {
        marks: gradeData.marks,
        remarks: gradeData.remarks,
        evaluatedBy: user?.id,
        evaluatedAt: new Date().toISOString(),
      });
      toast.success('Graded successfully');
      setGradingSubmission(null);
      // Refresh submissions
      viewSubmissions(selectedAssignment);
    } catch (error) {
      toast.error('Failed to grade');
    }
  };

  const closeAssignment = async (assignment: Assignment) => {
    try {
      await dbUpdate(`assignments/${assignment.id}`, { status: 'Closed' });
      toast.success('Assignment closed');
    } catch (error) {
      toast.error('Failed to close');
    }
  };

  if (loading || permLoading) {
    return <AdminLayout><Loader text="Loading assignments..." /></AdminLayout>;
  }

  const currentSubs = selectedAssignment ? (submissions[selectedAssignment.id] || []) : [];

  return (
    <AdminLayout>
      <div className="space-y-6 animate-fade-in">
        <div className="page-header">
          <div>
            <h1 className="page-title">Assignments & Homework</h1>
            <p className="page-subtitle">Create and manage assignments for your class</p>
          </div>
          <button onClick={() => handleOpenModal()} className="btn-primary">
            <Plus className="w-4 h-4" />
            Create Assignment
          </button>
        </div>

        {/* Assignment Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {assignments.map((assignment) => {
            const isPastDue = new Date(assignment.dueDate) < new Date();
            const submissionCount = submissions[assignment.id]?.length || 0;

            return (
              <div key={assignment.id} className="bg-card border border-border rounded-xl overflow-hidden hover:shadow-lg transition-shadow">
                <div className="p-4">
                  <div className="flex items-start justify-between mb-2">
                    <h3 className="font-semibold text-foreground">{assignment.title}</h3>
                    <span className={`px-2 py-0.5 text-xs rounded-full ${
                      assignment.status === 'Closed'
                        ? 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-400'
                        : isPastDue
                          ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'
                          : 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400'
                    }`}>
                      {assignment.status === 'Closed' ? 'Closed' : isPastDue ? 'Past Due' : 'Active'}
                    </span>
                  </div>

                  <p className="text-sm text-muted-foreground line-clamp-2 mb-3">{assignment.description}</p>

                  <div className="flex flex-wrap gap-2 mb-3">
                    <span className="px-2 py-0.5 bg-primary/10 text-primary text-xs rounded-full">
                      {getClassName(assignment.classId)} - {getSectionName(assignment.sectionId)}
                    </span>
                    <span className="px-2 py-0.5 bg-secondary text-secondary-foreground text-xs rounded-full">
                      {getSubjectName(assignment.subjectId)}
                    </span>
                  </div>

                  <div className="space-y-1 text-sm text-muted-foreground">
                    <div className="flex items-center gap-2">
                      <Clock className="w-4 h-4" />
                      Due: {formatDate(assignment.dueDate)}
                    </div>
                    {assignment.attachmentUrl && (
                      <div className="flex items-center gap-2">
                        <FileText className="w-4 h-4" />
                        <a href={assignment.attachmentUrl} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
                          View Attachment
                        </a>
                      </div>
                    )}
                  </div>
                </div>

                <div className="px-4 py-3 bg-muted/30 border-t border-border flex items-center justify-between">
                  <button
                    onClick={() => viewSubmissions(assignment)}
                    className="text-sm text-primary hover:underline flex items-center gap-1"
                  >
                    <Eye className="w-4 h-4" />
                    Submissions
                  </button>
                  <div className="flex items-center gap-1">
                    {assignment.status === 'Active' && (
                      <button
                        onClick={() => closeAssignment(assignment)}
                        className="p-1.5 rounded-lg hover:bg-amber-100 text-amber-600 transition-colors"
                        title="Close"
                      >
                        <CheckCircle className="w-4 h-4" />
                      </button>
                    )}
                    <button
                      onClick={() => handleOpenModal(assignment)}
                      className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground transition-colors"
                      title="Edit"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => { setDeletingAssignment(assignment); setIsDeleteOpen(true); }}
                      className="p-1.5 rounded-lg hover:bg-destructive/10 text-destructive transition-colors"
                      title="Delete"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {assignments.length === 0 && (
          <div className="text-center py-12 text-muted-foreground">
            No assignments yet. Create your first assignment!
          </div>
        )}

        {/* Create/Edit Modal */}
        <Modal isOpen={showModal} onClose={() => setShowModal(false)} title={editingAssignment ? 'Edit Assignment' : 'Create Assignment'} size="lg">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="form-label">Title *</label>
              <input
                type="text"
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                className="form-input"
                required
              />
            </div>

            <div>
              <label className="form-label">Description</label>
              <textarea
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                className="form-input min-h-[80px]"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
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
                <label className="form-label">Due Date *</label>
                <input
                  type="date"
                  value={formData.dueDate}
                  onChange={(e) => setFormData({ ...formData, dueDate: e.target.value })}
                  className="form-input"
                  required
                />
              </div>
            </div>

            <div>
              <label className="form-label">Attachment (PDF/Image)</label>
              <input
                type="file"
                accept=".pdf,image/*"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                className="form-input"
              />
            </div>

            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="allowLate"
                checked={formData.allowLate}
                onChange={(e) => setFormData({ ...formData, allowLate: e.target.checked })}
                className="rounded border-border"
              />
              <label htmlFor="allowLate" className="text-sm text-foreground">Allow late submissions</label>
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t">
              <button type="button" onClick={() => setShowModal(false)} className="btn-outline">Cancel</button>
              <button type="submit" className="btn-primary" disabled={saving}>
                {saving ? 'Saving...' : editingAssignment ? 'Update' : 'Create'}
              </button>
            </div>
          </form>
        </Modal>

        {/* Submissions Modal */}
        <Modal isOpen={showSubmissionsModal} onClose={() => setShowSubmissionsModal(false)} title={`Submissions - ${selectedAssignment?.title}`} size="lg">
          <div className="space-y-4 max-h-[60vh] overflow-y-auto">
            {currentSubs.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">No submissions yet</p>
            ) : (
              currentSubs.map((sub) => (
                <div key={sub.id} className="p-4 border border-border rounded-lg">
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="font-medium text-foreground">{sub.studentName}</p>
                      <p className="text-sm text-muted-foreground">
                        Submitted: {formatDate(sub.submittedAt)}
                        {sub.isLate && <span className="ml-2 text-amber-500">(Late)</span>}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <a href={sub.fileUrl} target="_blank" rel="noopener noreferrer" className="btn-outline text-xs py-1 px-2">
                        <Download className="w-3 h-3" /> View
                      </a>
                      {sub.marks !== undefined ? (
                        <span className="px-2 py-1 bg-green-100 text-green-700 text-xs rounded-full">
                          {sub.marks} marks
                        </span>
                      ) : (
                        <button
                          onClick={() => { setGradingSubmission(sub); setGradeData({ marks: 0, remarks: '' }); }}
                          className="btn-primary text-xs py-1 px-2"
                        >
                          Grade
                        </button>
                      )}
                    </div>
                  </div>
                  {sub.remarks && (
                    <p className="mt-2 text-sm text-muted-foreground">
                      <span className="font-medium">Remarks:</span> {sub.remarks}
                    </p>
                  )}
                </div>
              ))
            )}
          </div>
        </Modal>

        {/* Grading Modal */}
        <Modal isOpen={!!gradingSubmission} onClose={() => setGradingSubmission(null)} title="Grade Submission" size="sm">
          <div className="space-y-4">
            <div>
              <label className="form-label">Marks</label>
              <input
                type="number"
                min="0"
                value={gradeData.marks}
                onChange={(e) => setGradeData({ ...gradeData, marks: Number(e.target.value) })}
                className="form-input"
              />
            </div>
            <div>
              <label className="form-label">Remarks</label>
              <textarea
                value={gradeData.remarks}
                onChange={(e) => setGradeData({ ...gradeData, remarks: e.target.value })}
                className="form-input min-h-[80px]"
              />
            </div>
            <div className="flex justify-end gap-3">
              <button onClick={() => setGradingSubmission(null)} className="btn-outline">Cancel</button>
              <button onClick={handleGradeSubmit} className="btn-primary">Save Grade</button>
            </div>
          </div>
        </Modal>

        {/* Delete Confirmation */}
        <ConfirmDialog
          isOpen={isDeleteOpen}
          onClose={() => setIsDeleteOpen(false)}
          onConfirm={handleDelete}
          title="Delete Assignment"
          message={`Are you sure you want to delete "${deletingAssignment?.title}"?`}
          confirmText="Delete"
          cancelText="Cancel"
        />
      </div>
    </AdminLayout>
  );
};

export default Assignments;
