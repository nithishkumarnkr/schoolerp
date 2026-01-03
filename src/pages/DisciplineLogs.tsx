import React, { useEffect, useState } from 'react';
import { Plus, AlertTriangle, User, Calendar, Shield } from 'lucide-react';
import AdminLayout from '@/layouts/AdminLayout';
import Modal from '@/components/Modal';
import DataTable from '@/components/DataTable';
import Loader from '@/components/Loader';
import { dbOnValue, dbPush, dbUpdate } from '@/services/firebase';
import { objectToArray, formatDate } from '@/utils/helpers';
import { useAuth } from '@/contexts/AuthContext';
import { useTeacherPermissions } from '@/hooks/usePermissions';
import { validateTeacherAction } from '@/services/permissions';
import { auditLog } from '@/services/auditLog';
import toast from 'react-hot-toast';

interface DisciplineLog {
  id: string;
  studentId: string;
  studentName: string;
  classId: string;
  sectionId: string;
  incidentType: string;
  description: string;
  actionTaken: string;
  warningLevel: 1 | 2 | 3;
  reportedBy: string;
  reportedByName: string;
  parentAcknowledged: boolean;
  status: 'Open' | 'Closed' | 'Resolved';
  createdAt: string;
}

const INCIDENT_TYPES = [
  'Misbehavior',
  'Bullying',
  'Academic Dishonesty',
  'Property Damage',
  'Absenteeism',
  'Dress Code Violation',
  'Late Coming',
  'Other'
];

const initialForm = {
  studentId: '',
  incidentType: '',
  description: '',
  actionTaken: '',
  warningLevel: 1 as 1 | 2 | 3,
};

const DisciplineLogs: React.FC = () => {
  const { user, isAdmin } = useAuth();
  const { assignedClassSections, loading: permLoading } = useTeacherPermissions();

  const [logs, setLogs] = useState<DisciplineLog[]>([]);
  const [students, setStudents] = useState<any[]>([]);
  const [classes, setClasses] = useState<any[]>([]);
  const [sections, setSections] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [showModal, setShowModal] = useState(false);
  const [formData, setFormData] = useState(initialForm);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const unsubs = [
      dbOnValue('disciplineLogs', (data) => {
        let list = objectToArray(data) as DisciplineLog[];
        // Filter for teacher's assigned classes only
        if (!isAdmin) {
          list = list.filter(log =>
            assignedClassSections.some(a => a.classId === log.classId && a.sectionId === log.sectionId)
          );
        }
        setLogs(list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()));
        setLoading(false);
      }),
      dbOnValue('students', (data) => {
        let list = objectToArray(data).filter((s: any) => s.status === 'active');
        if (!isAdmin) {
          list = list.filter((s: any) =>
            assignedClassSections.some(a => a.classId === s.classId && a.sectionId === s.sectionId)
          );
        }
        setStudents(list);
      }),
      dbOnValue('classes', (data) => setClasses(objectToArray(data))),
      dbOnValue('sections', (data) => setSections(objectToArray(data))),
    ];

    return () => unsubs.forEach(u => u());
  }, [isAdmin, assignedClassSections]);

  const getClassName = (id: string) => classes.find(c => c.id === id)?.name || '-';
  const getSectionName = (id: string) => sections.find(s => s.id === id)?.name || '-';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const student = students.find(s => s.id === formData.studentId);
    if (!student) {
      toast.error('Please select a student');
      return;
    }

    // Validate teacher permission
    if (!isAdmin) {
      const validation = await validateTeacherAction(
        user?.id || '',
        user?.role || '',
        student.classId,
        student.sectionId,
        'add discipline records'
      );
      if (!validation.allowed) {
        toast.error(validation.error);
        return;
      }
    }

    setSaving(true);
    try {
      await dbPush('disciplineLogs', {
        ...formData,
        studentName: student.name,
        classId: student.classId,
        sectionId: student.sectionId,
        reportedBy: user?.id,
        reportedByName: user?.name,
        parentAcknowledged: false,
        status: 'Open',
        createdAt: new Date().toISOString(),
      });

      await auditLog.examCreate(formData.studentId, 'discipline', formData.incidentType, student.sectionId);
      toast.success('Incident logged successfully');
      setShowModal(false);
      setFormData(initialForm);
    } catch (error) {
      toast.error('Failed to log incident');
    } finally {
      setSaving(false);
    }
  };

  const updateStatus = async (log: DisciplineLog, status: 'Closed' | 'Resolved') => {
    try {
      await dbUpdate(`disciplineLogs/${log.id}`, { status });
      toast.success(`Incident marked as ${status}`);
    } catch (error) {
      toast.error('Failed to update');
    }
  };

  const getWarningBadge = (level: number) => {
    const colors = {
      1: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400',
      2: 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400',
      3: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400',
    };
    return colors[level as keyof typeof colors] || colors[1];
  };

  if (loading || permLoading) {
    return <AdminLayout><Loader text="Loading discipline records..." /></AdminLayout>;
  }

  return (
    <AdminLayout>
      <div className="space-y-6 animate-fade-in">
        <div className="page-header">
          <div>
            <h1 className="page-title">Discipline & Incident Log</h1>
            <p className="page-subtitle">Record and manage student discipline incidents</p>
          </div>
          <button onClick={() => setShowModal(true)} className="btn-primary">
            <Plus className="w-4 h-4" />
            Log Incident
          </button>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-card border border-border rounded-xl p-4">
            <p className="text-2xl font-bold text-foreground">{logs.length}</p>
            <p className="text-sm text-muted-foreground">Total Incidents</p>
          </div>
          <div className="bg-card border border-border rounded-xl p-4">
            <p className="text-2xl font-bold text-amber-600">{logs.filter(l => l.status === 'Open').length}</p>
            <p className="text-sm text-muted-foreground">Open Cases</p>
          </div>
          <div className="bg-card border border-border rounded-xl p-4">
            <p className="text-2xl font-bold text-red-600">{logs.filter(l => l.warningLevel === 3).length}</p>
            <p className="text-sm text-muted-foreground">Severe (Level 3)</p>
          </div>
          <div className="bg-card border border-border rounded-xl p-4">
            <p className="text-2xl font-bold text-green-600">{logs.filter(l => l.status === 'Resolved').length}</p>
            <p className="text-sm text-muted-foreground">Resolved</p>
          </div>
        </div>

        {/* Incident List */}
        <div className="space-y-4">
          {logs.map((log) => (
            <div key={log.id} className="bg-card border border-border rounded-xl p-4">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-2">
                    <h3 className="font-semibold text-foreground">{log.studentName}</h3>
                    <span className="px-2 py-0.5 text-xs rounded-full bg-secondary text-secondary-foreground">
                      {getClassName(log.classId)} - {getSectionName(log.sectionId)}
                    </span>
                    <span className={`px-2 py-0.5 text-xs rounded-full ${getWarningBadge(log.warningLevel)}`}>
                      Level {log.warningLevel}
                    </span>
                    <span className={`px-2 py-0.5 text-xs rounded-full ${
                      log.status === 'Open' ? 'bg-amber-100 text-amber-700' :
                      log.status === 'Resolved' ? 'bg-green-100 text-green-700' :
                      'bg-gray-100 text-gray-700'
                    }`}>
                      {log.status}
                    </span>
                  </div>

                  <div className="space-y-1 text-sm">
                    <p className="text-muted-foreground">
                      <span className="font-medium">Type:</span> {log.incidentType}
                    </p>
                    <p className="text-muted-foreground">
                      <span className="font-medium">Description:</span> {log.description}
                    </p>
                    {log.actionTaken && (
                      <p className="text-muted-foreground">
                        <span className="font-medium">Action:</span> {log.actionTaken}
                      </p>
                    )}
                    <p className="text-xs text-muted-foreground flex items-center gap-1 mt-2">
                      <Calendar className="w-3 h-3" />
                      {formatDate(log.createdAt)} • Reported by {log.reportedByName}
                    </p>
                  </div>
                </div>

                {log.status === 'Open' && (
                  <div className="flex gap-2">
                    <button
                      onClick={() => updateStatus(log, 'Resolved')}
                      className="btn-outline text-xs py-1 px-2"
                    >
                      Resolve
                    </button>
                    {isAdmin && (
                      <button
                        onClick={() => updateStatus(log, 'Closed')}
                        className="btn-outline text-xs py-1 px-2"
                      >
                        Close
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))}

          {logs.length === 0 && (
            <div className="text-center py-12 text-muted-foreground">
              <Shield className="w-12 h-12 mx-auto mb-4 opacity-30" />
              No discipline incidents recorded.
            </div>
          )}
        </div>

        {/* Add Modal */}
        <Modal isOpen={showModal} onClose={() => setShowModal(false)} title="Log Incident" size="md">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="form-label">Student *</label>
              <select
                value={formData.studentId}
                onChange={(e) => setFormData({ ...formData, studentId: e.target.value })}
                className="form-select"
                required
              >
                <option value="">Select Student</option>
                {students.map(s => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({getClassName(s.classId)} - {getSectionName(s.sectionId)})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="form-label">Incident Type *</label>
                <select
                  value={formData.incidentType}
                  onChange={(e) => setFormData({ ...formData, incidentType: e.target.value })}
                  className="form-select"
                  required
                >
                  <option value="">Select Type</option>
                  {INCIDENT_TYPES.map(type => (
                    <option key={type} value={type}>{type}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="form-label">Warning Level *</label>
                <select
                  value={formData.warningLevel}
                  onChange={(e) => setFormData({ ...formData, warningLevel: Number(e.target.value) as 1 | 2 | 3 })}
                  className="form-select"
                  required
                >
                  <option value={1}>Level 1 - Minor</option>
                  <option value={2}>Level 2 - Moderate</option>
                  <option value={3}>Level 3 - Severe</option>
                </select>
              </div>
            </div>

            <div>
              <label className="form-label">Description *</label>
              <textarea
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                className="form-input min-h-[80px]"
                required
              />
            </div>

            <div>
              <label className="form-label">Action Taken</label>
              <textarea
                value={formData.actionTaken}
                onChange={(e) => setFormData({ ...formData, actionTaken: e.target.value })}
                className="form-input"
                placeholder="Describe any action taken..."
              />
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t">
              <button type="button" onClick={() => setShowModal(false)} className="btn-outline">Cancel</button>
              <button type="submit" className="btn-primary" disabled={saving}>
                {saving ? 'Saving...' : 'Log Incident'}
              </button>
            </div>
          </form>
        </Modal>
      </div>
    </AdminLayout>
  );
};

export default DisciplineLogs;
