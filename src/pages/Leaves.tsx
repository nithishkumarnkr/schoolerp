import React, { useEffect, useState } from 'react';
import { Plus, Edit2, Trash2, Check, X, Calendar } from 'lucide-react';
import AdminLayout from '@/layouts/AdminLayout';
import DataTable from '@/components/DataTable';
import Modal from '@/components/Modal';
import ConfirmDialog from '@/components/ConfirmDialog';
import { dbOnValue, dbPush, dbUpdate, dbRemove } from '@/services/firebase';
import { objectToArray, formatDate } from '@/utils/helpers';
import { LEAVE_TYPES } from '@/hooks/useMasterData';
import toast from 'react-hot-toast';

interface LeaveRequest {
  id: string;
  entityType: 'student' | 'teacher' | 'staff';
  entityId: string;
  entityName: string;
  leaveType: string;
  startDate: string;
  endDate: string;
  isHalfDay: boolean;
  halfDayType?: 'first' | 'second';
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
  approvedBy?: string;
  approvedAt?: string;
  rejectionReason?: string;
  createdAt: string;
}

const initialFormData: {
  entityType: 'student' | 'teacher' | 'staff';
  entityId: string;
  entityName: string;
  leaveType: string;
  startDate: string;
  endDate: string;
  isHalfDay: boolean;
  halfDayType: 'first' | 'second';
  reason: string;
} = {
  entityType: 'student',
  entityId: '',
  entityName: '',
  leaveType: 'casual',
  startDate: '',
  endDate: '',
  isHalfDay: false,
  halfDayType: 'first',
  reason: '',
};

const Leaves: React.FC = () => {
  const [leaves, setLeaves] = useState<LeaveRequest[]>([]);
  const [students, setStudents] = useState<any[]>([]);
  const [teachers, setTeachers] = useState<any[]>([]);
  const [staff, setStaff] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [editingLeave, setEditingLeave] = useState<LeaveRequest | null>(null);
  const [deletingLeave, setDeletingLeave] = useState<LeaveRequest | null>(null);
  const [formData, setFormData] = useState(initialFormData);
  const [saving, setSaving] = useState(false);
  const [filter, setFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [entityFilter, setEntityFilter] = useState<'all' | 'student' | 'teacher' | 'staff'>('all');

  useEffect(() => {
    const unsubLeaves = dbOnValue('leaves', (data) => {
      const list = objectToArray(data).filter((l: any) => !l.isDeleted) as LeaveRequest[];
      setLeaves(list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()));
      setLoading(false);
    });

    dbOnValue('students', (data) => {
      const list = objectToArray(data).filter((s: any) => !s.isDeleted && s.status === 'active');
      setStudents(list);
    });

    dbOnValue('teachers', (data) => {
      const list = objectToArray(data).filter((t: any) => !t.isDeleted);
      setTeachers(list);
    });

    dbOnValue('staff', (data) => {
      const list = objectToArray(data).filter((s: any) => !s.isDeleted);
      setStaff(list);
    });

    return () => unsubLeaves();
  }, []);

  const getEntityOptions = () => {
    switch (formData.entityType) {
      case 'student':
        return students.map(s => ({ id: s.id, name: s.name }));
      case 'teacher':
        return teachers.map(t => ({ id: t.id, name: t.name }));
      case 'staff':
        return staff.map(s => ({ id: s.id, name: s.name }));
      default:
        return [];
    }
  };

  const handleOpenModal = (leave?: LeaveRequest) => {
    if (leave) {
      setEditingLeave(leave);
      setFormData({
        entityType: leave.entityType,
        entityId: leave.entityId,
        entityName: leave.entityName,
        leaveType: leave.leaveType,
        startDate: leave.startDate,
        endDate: leave.endDate,
        isHalfDay: leave.isHalfDay,
        halfDayType: leave.halfDayType || 'first',
        reason: leave.reason,
      });
    } else {
      setEditingLeave(null);
      setFormData(initialFormData);
    }
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.entityId || !formData.startDate || !formData.reason.trim()) {
      toast.error('Please fill all required fields');
      return;
    }

    setSaving(true);
    try {
      const entity = getEntityOptions().find(e => e.id === formData.entityId);
      const data = {
        ...formData,
        entityName: entity?.name || '',
        endDate: formData.isHalfDay ? formData.startDate : formData.endDate,
        status: 'pending' as const,
      };

      if (editingLeave) {
        await dbUpdate(`leaves/${editingLeave.id}`, data);
        toast.success('Leave request updated');
      } else {
        await dbPush('leaves', data);
        toast.success('Leave request submitted');
      }
      setIsModalOpen(false);
    } catch {
      toast.error('Failed to save');
    } finally {
      setSaving(false);
    }
  };

  const handleApprove = async (leave: LeaveRequest) => {
    try {
      const user = JSON.parse(localStorage.getItem('user') || '{}');
      await dbUpdate(`leaves/${leave.id}`, {
        status: 'approved',
        approvedBy: user.username,
        approvedAt: new Date().toISOString(),
      });
      toast.success('Leave approved');
    } catch {
      toast.error('Failed to approve');
    }
  };

  const handleReject = async (leave: LeaveRequest, reason: string) => {
    try {
      await dbUpdate(`leaves/${leave.id}`, {
        status: 'rejected',
        rejectionReason: reason,
      });
      toast.success('Leave rejected');
    } catch {
      toast.error('Failed to reject');
    }
  };

  const handleDelete = async () => {
    if (!deletingLeave) return;
    try {
      await dbRemove(`leaves/${deletingLeave.id}`);
      toast.success('Deleted');
    } catch {
      toast.error('Failed');
    } finally {
      setIsDeleteDialogOpen(false);
    }
  };

  const calculateDays = (start: string, end: string, isHalfDay: boolean) => {
    if (isHalfDay) return 0.5;
    const startDate = new Date(start);
    const endDate = new Date(end);
    const diff = Math.ceil((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24)) + 1;
    return diff;
  };

  const filteredLeaves = leaves.filter(l => {
    if (filter !== 'all' && l.status !== filter) return false;
    if (entityFilter !== 'all' && l.entityType !== entityFilter) return false;
    return true;
  });

  const columns = [
    { key: 'entityName', label: 'Name', sortable: true },
    { 
      key: 'entityType', 
      label: 'Type',
      render: (l: LeaveRequest) => (
        <span className="capitalize badge-primary">{l.entityType}</span>
      )
    },
    { 
      key: 'leaveType', 
      label: 'Leave Type',
      render: (l: LeaveRequest) => LEAVE_TYPES.find(t => t.value === l.leaveType)?.label || l.leaveType
    },
    { 
      key: 'startDate', 
      label: 'Duration',
      render: (l: LeaveRequest) => (
        <div>
          <div>{formatDate(l.startDate)}</div>
          {!l.isHalfDay && l.endDate && l.endDate !== l.startDate && (
            <div className="text-xs text-muted-foreground">to {formatDate(l.endDate)}</div>
          )}
          {l.isHalfDay && <span className="text-xs text-muted-foreground">(Half Day)</span>}
        </div>
      )
    },
    {
      key: 'days',
      label: 'Days',
      render: (l: LeaveRequest) => calculateDays(l.startDate, l.endDate || l.startDate, l.isHalfDay)
    },
    {
      key: 'status',
      label: 'Status',
      render: (l: LeaveRequest) => (
        <span className={`px-2 py-1 rounded-full text-xs font-medium ${
          l.status === 'approved' ? 'bg-green-100 text-green-800' :
          l.status === 'rejected' ? 'bg-red-100 text-red-800' :
          'bg-yellow-100 text-yellow-800'
        }`}>
          {l.status.charAt(0).toUpperCase() + l.status.slice(1)}
        </span>
      )
    },
  ];

  return (
    <AdminLayout>
      <div className="space-y-6 animate-fade-in">
        <div className="page-header">
          <div>
            <h1 className="page-title">Leave Management</h1>
            <p className="page-subtitle">Manage leave requests for students, teachers & staff</p>
          </div>
          <button onClick={() => handleOpenModal()} className="btn-primary">
            <Plus className="w-4 h-4" />
            New Leave Request
          </button>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap gap-4 p-4 bg-card rounded-lg border border-border">
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium">Status:</span>
            <div className="flex gap-1">
              {['all', 'pending', 'approved', 'rejected'].map((s) => (
                <button
                  key={s}
                  onClick={() => setFilter(s as any)}
                  className={`px-3 py-1 rounded-lg text-sm ${
                    filter === s ? 'bg-primary text-primary-foreground' : 'bg-secondary hover:bg-secondary/80'
                  }`}
                >
                  {s.charAt(0).toUpperCase() + s.slice(1)}
                </button>
              ))}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium">Type:</span>
            <div className="flex gap-1">
              {['all', 'student', 'teacher', 'staff'].map((s) => (
                <button
                  key={s}
                  onClick={() => setEntityFilter(s as any)}
                  className={`px-3 py-1 rounded-lg text-sm ${
                    entityFilter === s ? 'bg-primary text-primary-foreground' : 'bg-secondary hover:bg-secondary/80'
                  }`}
                >
                  {s.charAt(0).toUpperCase() + s.slice(1)}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-yellow-50 p-4 rounded-lg border border-yellow-200">
            <div className="text-2xl font-bold text-yellow-700">
              {leaves.filter(l => l.status === 'pending').length}
            </div>
            <div className="text-sm text-yellow-600">Pending</div>
          </div>
          <div className="bg-green-50 p-4 rounded-lg border border-green-200">
            <div className="text-2xl font-bold text-green-700">
              {leaves.filter(l => l.status === 'approved').length}
            </div>
            <div className="text-sm text-green-600">Approved</div>
          </div>
          <div className="bg-red-50 p-4 rounded-lg border border-red-200">
            <div className="text-2xl font-bold text-red-700">
              {leaves.filter(l => l.status === 'rejected').length}
            </div>
            <div className="text-sm text-red-600">Rejected</div>
          </div>
          <div className="bg-blue-50 p-4 rounded-lg border border-blue-200">
            <div className="text-2xl font-bold text-blue-700">
              {leaves.filter(l => l.status === 'approved')
                .reduce((acc, l) => acc + calculateDays(l.startDate, l.endDate || l.startDate, l.isHalfDay), 0)}
            </div>
            <div className="text-sm text-blue-600">Total Days (Approved)</div>
          </div>
        </div>

        <DataTable
          data={filteredLeaves}
          columns={columns}
          loading={loading}
          searchPlaceholder="Search leaves..."
          actions={(leave) => (
            <div className="flex items-center gap-1">
              {leave.status === 'pending' && (
                <>
                  <button
                    onClick={() => handleApprove(leave)}
                    className="p-2 hover:bg-green-100 rounded-lg transition-colors"
                    title="Approve"
                  >
                    <Check className="w-4 h-4 text-green-600" />
                  </button>
                  <button
                    onClick={() => {
                      const reason = prompt('Rejection reason:');
                      if (reason) handleReject(leave, reason);
                    }}
                    className="p-2 hover:bg-red-100 rounded-lg transition-colors"
                    title="Reject"
                  >
                    <X className="w-4 h-4 text-red-600" />
                  </button>
                </>
              )}
              <button
                onClick={() => handleOpenModal(leave)}
                className="p-2 hover:bg-secondary rounded-lg transition-colors"
              >
                <Edit2 className="w-4 h-4 text-primary" />
              </button>
              <button
                onClick={() => { setDeletingLeave(leave); setIsDeleteDialogOpen(true); }}
                className="p-2 hover:bg-secondary rounded-lg transition-colors"
              >
                <Trash2 className="w-4 h-4 text-destructive" />
              </button>
            </div>
          )}
        />

        <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title={editingLeave ? 'Edit Leave' : 'New Leave Request'} size="md">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="form-group">
                <label className="form-label">Request For *</label>
                <select
                  value={formData.entityType}
                  onChange={(e) => setFormData({ ...formData, entityType: e.target.value as any, entityId: '' })}
                  className="form-select"
                >
                  <option value="student">Student</option>
                  <option value="teacher">Teacher</option>
                  <option value="staff">Staff</option>
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Select Person *</label>
                <select
                  value={formData.entityId}
                  onChange={(e) => setFormData({ ...formData, entityId: e.target.value })}
                  className="form-select"
                  required
                >
                  <option value="">Select...</option>
                  {getEntityOptions().map((e) => (
                    <option key={e.id} value={e.id}>{e.name}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="form-group">
                <label className="form-label">Leave Type</label>
                <select
                  value={formData.leaveType}
                  onChange={(e) => setFormData({ ...formData, leaveType: e.target.value })}
                  className="form-select"
                >
                  {LEAVE_TYPES.map((t) => (
                    <option key={t.value} value={t.value}>{t.label}</option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={formData.isHalfDay}
                    onChange={(e) => setFormData({ ...formData, isHalfDay: e.target.checked })}
                    className="rounded"
                  />
                  Half Day
                </label>
                {formData.isHalfDay && (
                  <select
                    value={formData.halfDayType}
                    onChange={(e) => setFormData({ ...formData, halfDayType: e.target.value as any })}
                    className="form-select mt-2"
                  >
                    <option value="first">First Half</option>
                    <option value="second">Second Half</option>
                  </select>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="form-group">
                <label className="form-label">Start Date *</label>
                <input
                  type="date"
                  value={formData.startDate}
                  onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                  className="form-input"
                  required
                />
              </div>
              {!formData.isHalfDay && (
                <div className="form-group">
                  <label className="form-label">End Date</label>
                  <input
                    type="date"
                    value={formData.endDate}
                    onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
                    className="form-input"
                    min={formData.startDate}
                  />
                </div>
              )}
            </div>

            <div className="form-group">
              <label className="form-label">Reason *</label>
              <textarea
                value={formData.reason}
                onChange={(e) => setFormData({ ...formData, reason: e.target.value })}
                className="form-input min-h-[80px]"
                placeholder="Enter reason for leave"
                required
              />
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t">
              <button type="button" onClick={() => setIsModalOpen(false)} className="btn-outline">Cancel</button>
              <button type="submit" className="btn-primary" disabled={saving}>
                {saving ? 'Saving...' : 'Submit Request'}
              </button>
            </div>
          </form>
        </Modal>

        <ConfirmDialog
          isOpen={isDeleteDialogOpen}
          onClose={() => setIsDeleteDialogOpen(false)}
          onConfirm={handleDelete}
          title="Delete Leave Request"
          message="Are you sure you want to delete this leave request?"
          confirmText="Delete"
          type="danger"
        />
      </div>
    </AdminLayout>
  );
};

export default Leaves;
