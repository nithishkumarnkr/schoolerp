import React, { useEffect, useState } from 'react';
import { 
  Plus, Edit2, Trash2, Upload, FileText, CheckCircle, 
  Users, Calendar, Award, Eye, Send, Download, GraduationCap 
} from 'lucide-react';
import AdminLayout from '@/layouts/AdminLayout';
import Modal from '@/components/Modal';
import ConfirmDialog from '@/components/ConfirmDialog';
import { dbOnValue, dbPush, dbUpdate, dbGet, uploadToCloudinary } from '@/services/firebase';
import { objectToArray, formatDate, formatCurrency } from '@/utils/helpers';
import { useAuth } from '@/contexts/AuthContext';
import { useTeacherPermissions, getAcademicYear } from '@/hooks/usePermissions';
import { validateTeacherAction } from '@/services/permissions';
import { auditLog } from '@/services/auditLog';
import { notifications } from '@/services/notifications';
import toast from 'react-hot-toast';
import Loader from '@/components/Loader';

interface ExamSubmission {
  submissionId: string;
  examId: string;
  studentId: string;
  fileUrl?: string;
  marksObtained?: number;
  gradedBy?: string;
  gradedAt?: string;
  isPublishedToStudent: boolean;
  comments?: string;
}

interface Exam {
  id: string;
  title: string;
  examType: 'Weekly' | 'Unit' | 'Quarterly' | 'HalfYearly' | 'Annual' | 'Custom';
  classId: string;
  sectionId: string;
  subjectId: string;
  academicYear: string;
  scheduledDate: string;
  totalMarks: number;
  createdBy: string;
  isPublished: boolean;
  weightage?: number;
  allowTeacherUpload: boolean;
  presetId?: string;
  status: 'Active' | 'Completed' | 'Deleted';
}

interface ExamPreset {
  id: string;
  name: string;
  board: 'CBSE' | 'ICSE' | 'State' | 'Custom';
  examTypes: string[];
  weightages: Record<string, number>;
  allowPractical: boolean;
  description: string;
}

const defaultPresets: Partial<ExamPreset>[] = [
  {
    name: 'CBSE Pattern',
    board: 'CBSE',
    examTypes: ['Unit', 'HalfYearly', 'Annual'],
    weightages: { Unit: 20, HalfYearly: 30, Annual: 50 },
    allowPractical: true,
    description: 'CBSE board exam pattern with unit tests, half-yearly and annual exams',
  },
  {
    name: 'ICSE Pattern',
    board: 'ICSE',
    examTypes: ['Unit', 'Terminal', 'Final'],
    weightages: { Unit: 25, Terminal: 25, Final: 50 },
    allowPractical: true,
    description: 'ICSE board pattern emphasizing internal assessment and projects',
  },
  {
    name: 'State Board (Generic)',
    board: 'State',
    examTypes: ['Weekly', 'Quarterly', 'HalfYearly', 'Annual'],
    weightages: { Weekly: 10, Quarterly: 20, HalfYearly: 30, Annual: 40 },
    allowPractical: false,
    description: 'Generic state board pattern - customizable',
  },
];

const ExamManagement: React.FC = () => {
  const { user, isAdmin, isTeacher } = useAuth();
  const { assignedClassSections, loading: permLoading } = useTeacherPermissions();
  
  const [exams, setExams] = useState<Exam[]>([]);
  const [classes, setClasses] = useState<any[]>([]);
  const [sections, setSections] = useState<any[]>([]);
  const [subjects, setSubjects] = useState<any[]>([]);
  const [students, setStudents] = useState<any[]>([]);
  const [presets, setPresets] = useState<ExamPreset[]>([]);
  const [loading, setLoading] = useState(true);
  
  const [showModal, setShowModal] = useState(false);
  const [showMarksModal, setShowMarksModal] = useState(false);
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  
  const [editingExam, setEditingExam] = useState<Exam | null>(null);
  const [deletingExam, setDeletingExam] = useState<Exam | null>(null);
  const [selectedExam, setSelectedExam] = useState<Exam | null>(null);
  const [submissions, setSubmissions] = useState<Record<string, ExamSubmission>>({});
  
  const [formData, setFormData] = useState({
    title: '',
    examType: 'Unit' as Exam['examType'],
    classId: '',
    sectionId: '',
    subjectId: '',
    scheduledDate: '',
    totalMarks: 100,
    weightage: 0,
    allowTeacherUpload: true,
    presetId: '',
  });
  
  const [marksData, setMarksData] = useState<Record<string, { marks: number; comments: string }>>({});
  const [uploadData, setUploadData] = useState<{ studentId: string; file: File | null }>({ studentId: '', file: null });
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    const unsubs = [
      dbOnValue('exams', (data) => {
        let list = objectToArray(data) as Exam[];
        if (isTeacher && !isAdmin) {
          list = list.filter(e => 
            assignedClassSections.some(a => a.classId === e.classId && a.sectionId === e.sectionId)
          );
        }
        setExams(list.filter(e => e.status !== 'Deleted'));
        setLoading(false);
      }),
      dbOnValue('classes', (data) => setClasses(objectToArray(data))),
      dbOnValue('sections', (data) => setSections(objectToArray(data))),
      dbOnValue('subjects', (data) => setSubjects(objectToArray(data))),
      dbOnValue('students', (data) => setStudents(objectToArray(data).filter((s: any) => s.status === 'active'))),
      dbOnValue('config/examPresets', (data) => {
        if (data) {
          setPresets(objectToArray(data) as ExamPreset[]);
        }
      }),
    ];
    
    return () => unsubs.forEach(u => u());
  }, [isTeacher, isAdmin, assignedClassSections]);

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
  const getStudentName = (id: string) => students.find(s => s.id === id)?.name || '-';

  const handleOpenModal = (exam?: Exam) => {
    if (exam) {
      setEditingExam(exam);
      setFormData({
        title: exam.title,
        examType: exam.examType,
        classId: exam.classId,
        sectionId: exam.sectionId,
        subjectId: exam.subjectId,
        scheduledDate: exam.scheduledDate,
        totalMarks: exam.totalMarks,
        weightage: exam.weightage || 0,
        allowTeacherUpload: exam.allowTeacherUpload,
        presetId: exam.presetId || '',
      });
    } else {
      setEditingExam(null);
      setFormData({
        title: '',
        examType: 'Unit',
        classId: assignedClassSections[0]?.classId || '',
        sectionId: assignedClassSections[0]?.sectionId || '',
        subjectId: '',
        scheduledDate: '',
        totalMarks: 100,
        weightage: 0,
        allowTeacherUpload: true,
        presetId: '',
      });
    }
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.title || !formData.classId || !formData.sectionId) {
      toast.error('Please fill all required fields');
      return;
    }

    if (!isAdmin) {
      const validation = await validateTeacherAction(
        user?.id || '',
        user?.role || '',
        formData.classId,
        formData.sectionId,
        'create exams'
      );
      if (!validation.allowed) {
        toast.error(validation.error);
        return;
      }
    }

    setSaving(true);
    try {
      const examData = {
        ...formData,
        academicYear: getAcademicYear(),
        createdBy: user?.id,
        isPublished: false,
        status: 'Active',
      };

      if (editingExam) {
        await dbUpdate(`exams/${editingExam.id}`, examData);
        toast.success('Exam updated');
      } else {
        const id = await dbPush('exams', examData);
        if (id) await auditLog.examCreate(id, formData.title, formData.classId, formData.sectionId);
        toast.success('Exam created');
      }
      
      setShowModal(false);
    } catch (error) {
      toast.error('Failed to save exam');
    } finally {
      setSaving(false);
    }
  };

  const openMarksModal = async (exam: Exam) => {
    setSelectedExam(exam);
    
    // Load existing submissions
    const data = await dbGet(`examSubmissions/${exam.id}`);
    const submissionsMap: Record<string, ExamSubmission> = {};
    if (data) {
      Object.entries(data).forEach(([studentId, subs]: [string, any]) => {
        const subList = Object.values(subs) as ExamSubmission[];
        if (subList.length > 0) {
          submissionsMap[studentId] = subList[subList.length - 1]; // Latest submission
        }
      });
    }
    setSubmissions(submissionsMap);
    
    // Initialize marks data
    const examStudents = students.filter(s => s.classId === exam.classId && s.sectionId === exam.sectionId);
    const marks: Record<string, { marks: number; comments: string }> = {};
    examStudents.forEach(s => {
      marks[s.id] = {
        marks: submissionsMap[s.id]?.marksObtained || 0,
        comments: submissionsMap[s.id]?.comments || '',
      };
    });
    setMarksData(marks);
    
    setShowMarksModal(true);
  };

  const handleSaveMarks = async () => {
    if (!selectedExam) return;
    
    setSaving(true);
    try {
      for (const [studentId, data] of Object.entries(marksData)) {
        const submissionId = submissions[studentId]?.submissionId || `sub_${Date.now()}_${studentId}`;
        
        await dbUpdate(`examSubmissions/${selectedExam.id}/${studentId}/${submissionId}`, {
          submissionId,
          examId: selectedExam.id,
          studentId,
          marksObtained: data.marks,
          comments: data.comments,
          gradedBy: user?.id,
          gradedAt: new Date().toISOString(),
          isPublishedToStudent: false,
        });
        
        await auditLog.examMarksEntry(selectedExam.id, studentId, data.marks);
      }
      
      toast.success('Marks saved successfully');
      setShowMarksModal(false);
    } catch (error) {
      toast.error('Failed to save marks');
    } finally {
      setSaving(false);
    }
  };

  const handlePublishMarks = async () => {
    if (!selectedExam) return;
    
    try {
      for (const studentId of Object.keys(marksData)) {
        const submissionData = submissions[studentId];
        if (submissionData) {
          await dbUpdate(`examSubmissions/${selectedExam.id}/${studentId}/${submissionData.submissionId}`, {
            isPublishedToStudent: true,
          });
          
          // Notify student
          await notifications.marksPublished(
            studentId,
            selectedExam.title,
            selectedExam.id,
            marksData[studentId].marks
          );
        }
      }
      
      await dbUpdate(`exams/${selectedExam.id}`, { isPublished: true });
      await auditLog.examPublish(selectedExam.id, selectedExam.title);
      
      toast.success('Marks published and students notified');
      setShowMarksModal(false);
    } catch (error) {
      toast.error('Failed to publish marks');
    }
  };

  const handleUploadAnswerSheet = async (studentId: string, file: File) => {
    if (!selectedExam) return;
    
    setUploading(true);
    try {
      const fileUrl = await uploadToCloudinary(file);
      const submissionId = `sub_${Date.now()}_${studentId}`;
      
      await dbUpdate(`examSubmissions/${selectedExam.id}/${studentId}/${submissionId}`, {
        submissionId,
        examId: selectedExam.id,
        studentId,
        fileUrl,
        isPublishedToStudent: false,
        uploadedAt: new Date().toISOString(),
        uploadedBy: user?.id,
      });
      
      await auditLog.examUpload(selectedExam.id, studentId, fileUrl);
      await notifications.answerSheetUploaded(studentId, selectedExam.title, selectedExam.id);
      
      toast.success('Answer sheet uploaded');
      
      // Refresh submissions
      openMarksModal(selectedExam);
    } catch (error) {
      toast.error('Failed to upload answer sheet');
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async () => {
    if (!deletingExam) return;
    try {
      await dbUpdate(`exams/${deletingExam.id}`, { status: 'Deleted' });
      toast.success('Exam deleted');
    } catch (error) {
      toast.error('Failed to delete exam');
    } finally {
      setIsDeleteOpen(false);
      setDeletingExam(null);
    }
  };

  const getExamTypeColor = (type: string) => {
    const colors: Record<string, string> = {
      Weekly: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400',
      Unit: 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400',
      Quarterly: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400',
      HalfYearly: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
      Annual: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400',
      Custom: 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-400',
    };
    return colors[type] || colors.Custom;
  };

  if (loading || permLoading) {
    return <AdminLayout><Loader text="Loading exams..." /></AdminLayout>;
  }

  const examStudents = selectedExam 
    ? students.filter(s => s.classId === selectedExam.classId && s.sectionId === selectedExam.sectionId)
    : [];

  return (
    <AdminLayout>
      <div className="space-y-6 animate-fade-in">
        <div className="page-header">
          <div>
            <h1 className="page-title">Exam Management</h1>
            <p className="page-subtitle">Create exams, upload answer sheets, and enter marks</p>
          </div>
          <button onClick={() => handleOpenModal()} className="btn-primary">
            <Plus className="w-4 h-4" />
            Create Exam
          </button>
        </div>

        {/* Exam Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {exams.map((exam) => (
            <div key={exam.id} className="bg-card border border-border rounded-xl overflow-hidden hover:shadow-lg transition-shadow">
              <div className="p-4">
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <h3 className="font-semibold text-foreground">{exam.title}</h3>
                    <span className={`inline-block mt-1 px-2 py-0.5 text-xs rounded-full ${getExamTypeColor(exam.examType)}`}>
                      {exam.examType}
                    </span>
                  </div>
                  <span className={`px-2 py-0.5 text-xs rounded-full ${
                    exam.isPublished 
                      ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400'
                      : 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400'
                  }`}>
                    {exam.isPublished ? 'Published' : 'Draft'}
                  </span>
                </div>
                
                <div className="flex flex-wrap gap-2 mb-3">
                  <span className="px-2 py-0.5 bg-primary/10 text-primary text-xs rounded-full">
                    {getClassName(exam.classId)} - {getSectionName(exam.sectionId)}
                  </span>
                  <span className="px-2 py-0.5 bg-secondary text-secondary-foreground text-xs rounded-full">
                    {getSubjectName(exam.subjectId)}
                  </span>
                </div>

                <div className="space-y-1 text-sm text-muted-foreground">
                  <div className="flex items-center gap-2">
                    <Calendar className="w-4 h-4" />
                    {exam.scheduledDate ? formatDate(exam.scheduledDate) : 'Not scheduled'}
                  </div>
                  <div className="flex items-center gap-2">
                    <Award className="w-4 h-4" />
                    Total Marks: {exam.totalMarks}
                    {exam.weightage > 0 && <span className="text-xs">({exam.weightage}% weightage)</span>}
                  </div>
                </div>
              </div>

              <div className="px-4 py-3 bg-muted/30 border-t border-border flex items-center justify-between">
                <button
                  onClick={() => openMarksModal(exam)}
                  className="text-sm text-primary hover:underline flex items-center gap-1"
                >
                  <GraduationCap className="w-4 h-4" />
                  Marks Entry
                </button>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => handleOpenModal(exam)}
                    className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground transition-colors"
                    title="Edit"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => { setDeletingExam(exam); setIsDeleteOpen(true); }}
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

        {exams.length === 0 && (
          <div className="text-center py-12 text-muted-foreground">
            No exams found. Create your first exam!
          </div>
        )}

        {/* Create/Edit Exam Modal */}
        <Modal
          isOpen={showModal}
          onClose={() => setShowModal(false)}
          title={editingExam ? 'Edit Exam' : 'Create Exam'}
          size="md"
        >
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="form-label">Exam Title *</label>
              <input
                type="text"
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                className="form-input"
                placeholder="e.g., Unit Test 1 - Mathematics"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="form-label">Exam Type *</label>
                <select
                  value={formData.examType}
                  onChange={(e) => setFormData({ ...formData, examType: e.target.value as Exam['examType'] })}
                  className="form-select"
                  required
                >
                  <option value="Weekly">Weekly Test</option>
                  <option value="Unit">Unit Test</option>
                  <option value="Quarterly">Quarterly</option>
                  <option value="HalfYearly">Half Yearly</option>
                  <option value="Annual">Annual</option>
                  <option value="Custom">Custom</option>
                </select>
              </div>
              <div>
                <label className="form-label">Total Marks *</label>
                <input
                  type="number"
                  min="1"
                  value={formData.totalMarks}
                  onChange={(e) => setFormData({ ...formData, totalMarks: parseInt(e.target.value) })}
                  className="form-input"
                  required
                />
              </div>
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
            </div>

            <div className="grid grid-cols-2 gap-4">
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
                <label className="form-label">Scheduled Date</label>
                <input
                  type="date"
                  value={formData.scheduledDate}
                  onChange={(e) => setFormData({ ...formData, scheduledDate: e.target.value })}
                  className="form-input"
                />
              </div>
            </div>

            <div>
              <label className="form-label">Weightage (%)</label>
              <input
                type="number"
                min="0"
                max="100"
                value={formData.weightage}
                onChange={(e) => setFormData({ ...formData, weightage: parseInt(e.target.value) })}
                className="form-input"
                placeholder="Optional: exam weightage in final grade"
              />
            </div>

            <div>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.allowTeacherUpload}
                  onChange={(e) => setFormData({ ...formData, allowTeacherUpload: e.target.checked })}
                  className="rounded border-border"
                />
                <span className="text-sm">Allow teacher to upload answer sheets</span>
              </label>
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t border-border">
              <button type="button" onClick={() => setShowModal(false)} className="btn-outline">
                Cancel
              </button>
              <button type="submit" className="btn-primary" disabled={saving}>
                {saving ? 'Saving...' : editingExam ? 'Update' : 'Create'}
              </button>
            </div>
          </form>
        </Modal>

        {/* Marks Entry Modal */}
        <Modal
          isOpen={showMarksModal}
          onClose={() => setShowMarksModal(false)}
          title={`Marks Entry: ${selectedExam?.title}`}
          size="lg"
        >
          <div className="space-y-4 max-h-[70vh] overflow-y-auto">
            <div className="flex items-center justify-between text-sm text-muted-foreground mb-4">
              <span>Total Marks: {selectedExam?.totalMarks}</span>
              <span>{examStudents.length} students</span>
            </div>

            <div className="space-y-3">
              {examStudents.map((student) => (
                <div key={student.id} className="p-4 bg-muted/30 rounded-lg border border-border">
                  <div className="flex items-center justify-between mb-3">
                    <div>
                      <p className="font-medium text-foreground">{student.name}</p>
                      <p className="text-xs text-muted-foreground">Roll No: {student.rollNo}</p>
                    </div>
                    {submissions[student.id]?.fileUrl && (
                      <a
                        href={submissions[student.id].fileUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs text-primary hover:underline flex items-center gap-1"
                      >
                        <FileText className="w-4 h-4" />
                        View Answer Sheet
                      </a>
                    )}
                  </div>
                  
                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className="text-xs text-muted-foreground">Marks</label>
                      <input
                        type="number"
                        min="0"
                        max={selectedExam?.totalMarks}
                        value={marksData[student.id]?.marks || 0}
                        onChange={(e) => setMarksData({
                          ...marksData,
                          [student.id]: { ...marksData[student.id], marks: parseInt(e.target.value) || 0 }
                        })}
                        className="form-input text-sm"
                      />
                    </div>
                    <div className="col-span-2">
                      <label className="text-xs text-muted-foreground">Comments</label>
                      <input
                        type="text"
                        value={marksData[student.id]?.comments || ''}
                        onChange={(e) => setMarksData({
                          ...marksData,
                          [student.id]: { ...marksData[student.id], comments: e.target.value }
                        })}
                        className="form-input text-sm"
                        placeholder="Optional remarks"
                      />
                    </div>
                  </div>
                  
                  {selectedExam?.allowTeacherUpload && (
                    <div className="mt-3">
                      <label className="text-xs text-muted-foreground">Upload Answer Sheet</label>
                      <input
                        type="file"
                        accept=".pdf,.jpg,.jpeg,.png"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) handleUploadAnswerSheet(student.id, file);
                        }}
                        className="form-input text-sm"
                        disabled={uploading}
                      />
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t border-border sticky bottom-0 bg-card">
              <button onClick={() => setShowMarksModal(false)} className="btn-outline">
                Cancel
              </button>
              <button onClick={handleSaveMarks} className="btn-primary" disabled={saving}>
                {saving ? 'Saving...' : 'Save Marks'}
              </button>
              <button onClick={handlePublishMarks} className="btn-primary bg-green-600 hover:bg-green-700">
                <Send className="w-4 h-4" />
                Publish to Students
              </button>
            </div>
          </div>
        </Modal>

        <ConfirmDialog
          isOpen={isDeleteOpen}
          onClose={() => setIsDeleteOpen(false)}
          onConfirm={handleDelete}
          title="Delete Exam"
          message={`Are you sure you want to delete "${deletingExam?.title}"?`}
          confirmText="Delete"
          type="danger"
        />
      </div>
    </AdminLayout>
  );
};

export default ExamManagement;
