// Student Leave Request Page - Student can apply for leave, track status
import React, { useEffect, useState } from 'react';
import { Plus, Calendar, Clock, CheckCircle, XCircle, Send } from 'lucide-react';
import AdminLayout from '@/layouts/AdminLayout';
import Modal from '@/components/Modal';
import Loader from '@/components/Loader';
import { useAuth } from '@/contexts/AuthContext';
import { dbOnValue, dbPush } from '@/services/firebase';
import { objectToArray, formatDate } from '@/utils/helpers';
import toast from 'react-hot-toast';

interface LeaveRequest {
  id: string;
  studentId: string;
  classId: string;
  sectionId: string;
  fromDate: string;
  toDate: string;
  leaveType: string;
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
  reviewedBy?: string;
  reviewedAt?: string;
  rejectionReason?: string;
  createdAt: string;
}

const LEAVE_TYPES = [
  { value: 'sick', label: 'Sick Leave' },
  { value: 'family', label: 'Family Emergency' },
  { value: 'personal', label: 'Personal' },
  { value: 'vacation', label: 'Vacation' },
  { value: 'other', label: 'Other' },
];

const StudentLeaves: React.FC = () => {
  const { user } = useAuth();
  const [leaves, setLeaves] = useState<LeaveRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState({
    fromDate: '',
    toDate: '',
    leaveType: 'sick',
    reason: '',
  });

  useEffect(() => {
    if (!user?.id) {
      setLoading(false);
      return;
    }

    const unsub = dbOnValue('leaveRequests', (data) => {
      const all = objectToArray(data) as LeaveRequest[];
      const myLeaves = all
        .filter(l => l.studentId === user.id)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      setLeaves(myLeaves);
      setLoading(false);
    });

    return () => unsub();
  }, [user?.id]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.fromDate || !formData.reason.trim()) {
      toast.error('Please fill all required fields');
      return;
    }

    if (!user?.classId || !user?.sectionId) {
      toast.error('Class/Section not assigned. Contact admin.');
      return;
    }

    setSaving(true);
    try {
      await dbPush('leaveRequests', {
        studentId: user.id,
        studentName: user.name,
        classId: user.classId,
        sectionId: user.sectionId,
        fromDate: formData.fromDate,
        toDate: formData.toDate || formData.fromDate,
        leaveType: formData.leaveType,
        reason: formData.reason.trim(),
        status: 'pending',
        createdAt: new Date().toISOString(),
      });
      toast.success('Leave request submitted');
      setIsModalOpen(false);
      setFormData({ fromDate: '', toDate: '', leaveType: 'sick', reason: '' });
    } catch (error) {
      toast.error('Failed to submit request');
    } finally {
      setSaving(false);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'approved':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium bg-success/10 text-success">
            <CheckCircle className="w-3 h-3" />
            Approved
          </span>
        );
      case 'rejected':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium bg-destructive/10 text-destructive">
            <XCircle className="w-3 h-3" />
            Rejected
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium bg-warning/10 text-warning">
            <Clock className="w-3 h-3" />
            Pending
          </span>
        );
    }
  };

  const calculateDays = (from: string, to: string) => {
    const start = new Date(from);
    const end = new Date(to);
    const diff = Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1;
    return diff;
  };

  if (loading) {
    return <AdminLayout><Loader text="Loading leave requests..." /></AdminLayout>;
  }

  // Stats
  const pending = leaves.filter(l => l.status === 'pending').length;
  const approved = leaves.filter(l => l.status === 'approved').length;
  const rejected = leaves.filter(l => l.status === 'rejected').length;

  return (
    <AdminLayout>
      <div className="space-y-6 animate-fade-in">
        <div className="page-header">
          <div>
            <h1 className="page-title">Leave Requests</h1>
            <p className="page-subtitle">Apply for leave and track approval status</p>
          </div>
          <button onClick={() => setIsModalOpen(true)} className="btn-primary">
            <Plus className="w-4 h-4" />
            Apply Leave
          </button>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-3 gap-4">
          <div className="bg-warning/10 border border-warning/20 rounded-xl p-4">
            <div className="flex items-center gap-3">
              <Clock className="w-6 h-6 text-warning" />
              <div>
                <p className="text-sm text-muted-foreground">Pending</p>
                <p className="text-2xl font-bold text-warning">{pending}</p>
              </div>
            </div>
          </div>
          <div className="bg-success/10 border border-success/20 rounded-xl p-4">
            <div className="flex items-center gap-3">
              <CheckCircle className="w-6 h-6 text-success" />
              <div>
                <p className="text-sm text-muted-foreground">Approved</p>
                <p className="text-2xl font-bold text-success">{approved}</p>
              </div>
            </div>
          </div>
          <div className="bg-destructive/10 border border-destructive/20 rounded-xl p-4">
            <div className="flex items-center gap-3">
              <XCircle className="w-6 h-6 text-destructive" />
              <div>
                <p className="text-sm text-muted-foreground">Rejected</p>
                <p className="text-2xl font-bold text-destructive">{rejected}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Leave List */}
        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <div className="p-4 border-b border-border">
            <h2 className="font-semibold text-foreground">My Leave Requests</h2>
          </div>
          <div className="divide-y divide-border">
            {leaves.length === 0 ? (
              <div className="p-8 text-center text-muted-foreground">
                <Calendar className="w-12 h-12 mx-auto mb-3 opacity-50" />
                <p>No leave requests yet</p>
                <button onClick={() => setIsModalOpen(true)} className="btn-primary mt-4">
                  Apply for Leave
                </button>
              </div>
            ) : (
              leaves.map((leave) => (
                <div key={leave.id} className="p-4">
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-medium text-foreground capitalize">
                          {LEAVE_TYPES.find(t => t.value === leave.leaveType)?.label || leave.leaveType}
                        </span>
                        {getStatusBadge(leave.status)}
                      </div>
                      <p className="text-sm text-muted-foreground mb-2">{leave.reason}</p>
                      <div className="flex items-center gap-4 text-xs text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          {formatDate(leave.fromDate)}
                          {leave.toDate !== leave.fromDate && ` - ${formatDate(leave.toDate)}`}
                        </span>
                        <span>
                          {calculateDays(leave.fromDate, leave.toDate)} day(s)
                        </span>
                      </div>
                      {leave.status === 'rejected' && leave.rejectionReason && (
                        <p className="mt-2 text-xs text-destructive">
                          Reason: {leave.rejectionReason}
                        </p>
                      )}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      Applied: {formatDate(leave.createdAt)}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Apply Leave Modal */}
        <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title="Apply for Leave" size="md">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="form-group">
                <label className="form-label">From Date *</label>
                <input
                  type="date"
                  value={formData.fromDate}
                  onChange={(e) => setFormData({ ...formData, fromDate: e.target.value })}
                  className="form-input"
                  min={new Date().toISOString().split('T')[0]}
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label">To Date</label>
                <input
                  type="date"
                  value={formData.toDate}
                  onChange={(e) => setFormData({ ...formData, toDate: e.target.value })}
                  className="form-input"
                  min={formData.fromDate || new Date().toISOString().split('T')[0]}
                />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Leave Type *</label>
              <select
                value={formData.leaveType}
                onChange={(e) => setFormData({ ...formData, leaveType: e.target.value })}
                className="form-select"
                required
              >
                {LEAVE_TYPES.map((type) => (
                  <option key={type.value} value={type.value}>
                    {type.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Reason *</label>
              <textarea
                value={formData.reason}
                onChange={(e) => setFormData({ ...formData, reason: e.target.value })}
                className="form-input min-h-[100px]"
                placeholder="Please provide a detailed reason for your leave request..."
                required
              />
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t border-border">
              <button type="button" onClick={() => setIsModalOpen(false)} className="btn-outline">
                Cancel
              </button>
              <button type="submit" className="btn-primary" disabled={saving}>
                <Send className="w-4 h-4" />
                {saving ? 'Submitting...' : 'Submit Request'}
              </button>
            </div>
          </form>
        </Modal>
      </div>
    </AdminLayout>
  );
};

export default StudentLeaves;
