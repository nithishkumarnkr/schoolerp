// Teacher Leave Approvals - Class teacher can approve/reject student leaves
import React, { useEffect, useState } from 'react';
import { Check, X, Calendar, Clock, User, MessageSquare } from 'lucide-react';
import AdminLayout from '@/layouts/AdminLayout';
import Loader from '@/components/Loader';
import Modal from '@/components/Modal';
import { useAuth } from '@/contexts/AuthContext';
import { dbOnValue, dbUpdate } from '@/services/firebase';
import { objectToArray, formatDate } from '@/utils/helpers';
import { getTeacherAssignments } from '@/services/permissions';
import toast from 'react-hot-toast';

interface LeaveRequest {
  id: string;
  studentId: string;
  studentName: string;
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

interface ClassData {
  id: string;
  name: string;
}

interface SectionData {
  id: string;
  name: string;
  classId: string;
}

const LEAVE_TYPES: Record<string, string> = {
  sick: 'Sick Leave',
  family: 'Family Emergency',
  personal: 'Personal',
  vacation: 'Vacation',
  other: 'Other',
};

const TeacherLeaveApprovals: React.FC = () => {
  const { user } = useAuth();
  const [leaves, setLeaves] = useState<LeaveRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [classes, setClasses] = useState<ClassData[]>([]);
  const [sections, setSections] = useState<SectionData[]>([]);
  const [assignments, setAssignments] = useState<{ classId: string; sectionId: string }[]>([]);
  const [rejectModal, setRejectModal] = useState<LeaveRequest | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [filter, setFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('pending');

  useEffect(() => {
    if (!user?.id) return;

    // Fetch teacher's assignments
    getTeacherAssignments(user.id).then(setAssignments);

    const unsubs = [
      dbOnValue('leaveRequests', (data) => {
        setLeaves(objectToArray(data) as LeaveRequest[]);
        setLoading(false);
      }),
      dbOnValue('classes', (data) => setClasses(objectToArray(data) as ClassData[])),
      dbOnValue('sections', (data) => setSections(objectToArray(data) as SectionData[])),
    ];

    return () => unsubs.forEach(u => u());
  }, [user?.id]);

  const getClassName = (classId: string) => classes.find(c => c.id === classId)?.name || '';
  const getSectionName = (sectionId: string) => sections.find(s => s.id === sectionId)?.name || '';

  // Filter leaves for assigned class-sections only
  const myLeaves = leaves.filter(l => 
    assignments.some(a => a.classId === l.classId && a.sectionId === l.sectionId)
  );

  const filteredLeaves = myLeaves
    .filter(l => filter === 'all' || l.status === filter)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const pendingCount = myLeaves.filter(l => l.status === 'pending').length;

  const handleApprove = async (leave: LeaveRequest) => {
    try {
      await dbUpdate(`leaveRequests/${leave.id}`, {
        status: 'approved',
        reviewedBy: user?.name || user?.id,
        reviewedAt: new Date().toISOString(),
      });
      toast.success('Leave approved');
    } catch (error) {
      toast.error('Failed to approve');
    }
  };

  const handleReject = async () => {
    if (!rejectModal) return;
    try {
      await dbUpdate(`leaveRequests/${rejectModal.id}`, {
        status: 'rejected',
        reviewedBy: user?.name || user?.id,
        reviewedAt: new Date().toISOString(),
        rejectionReason: rejectionReason.trim() || 'Not approved by class teacher',
      });
      toast.success('Leave rejected');
      setRejectModal(null);
      setRejectionReason('');
    } catch (error) {
      toast.error('Failed to reject');
    }
  };

  const calculateDays = (from: string, to: string) => {
    const start = new Date(from);
    const end = new Date(to);
    return Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1;
  };

  if (loading) {
    return <AdminLayout><Loader text="Loading leave requests..." /></AdminLayout>;
  }

  if (assignments.length === 0) {
    return (
      <AdminLayout>
        <div className="flex flex-col items-center justify-center h-[60vh] text-center">
          <User className="w-16 h-16 text-muted-foreground mb-4" />
          <h2 className="text-xl font-semibold text-foreground mb-2">No Class Assigned</h2>
          <p className="text-muted-foreground">You are not assigned as a class teacher. Contact admin.</p>
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <div className="space-y-6 animate-fade-in">
        <div className="page-header">
          <div>
            <h1 className="page-title">Leave Approvals</h1>
            <p className="page-subtitle">
              Manage leave requests from your students
              {pendingCount > 0 && (
                <span className="ml-2 px-2 py-0.5 bg-warning/10 text-warning rounded-full text-xs font-medium">
                  {pendingCount} pending
                </span>
              )}
            </p>
          </div>
        </div>

        {/* Assigned Classes Info */}
        <div className="bg-primary/5 border border-primary/20 rounded-xl p-4">
          <p className="text-sm text-muted-foreground">
            Managing leave requests for:{' '}
            {assignments.map((a, i) => (
              <span key={i} className="inline-flex items-center gap-1 px-2 py-0.5 bg-primary/10 text-primary rounded-full text-xs font-medium ml-1">
                {getClassName(a.classId)} - {getSectionName(a.sectionId)}
              </span>
            ))}
          </p>
        </div>

        {/* Filter Tabs */}
        <div className="flex gap-2">
          {(['all', 'pending', 'approved', 'rejected'] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                filter === f
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-secondary hover:bg-secondary/80 text-foreground'
              }`}
            >
              {f.charAt(0).toUpperCase() + f.slice(1)}
              {f === 'pending' && pendingCount > 0 && (
                <span className="ml-1.5 px-1.5 py-0.5 bg-warning text-warning-foreground rounded-full text-xs">
                  {pendingCount}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Leave Requests List */}
        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <div className="divide-y divide-border">
            {filteredLeaves.length === 0 ? (
              <div className="p-8 text-center text-muted-foreground">
                <Calendar className="w-12 h-12 mx-auto mb-3 opacity-50" />
                <p>No {filter === 'all' ? '' : filter} leave requests</p>
              </div>
            ) : (
              filteredLeaves.map((leave) => (
                <div key={leave.id} className="p-4">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-medium text-foreground">{leave.studentName}</span>
                        <span className="text-xs text-muted-foreground">
                          {getClassName(leave.classId)} - {getSectionName(leave.sectionId)}
                        </span>
                        <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                          leave.status === 'approved' ? 'bg-success/10 text-success' :
                          leave.status === 'rejected' ? 'bg-destructive/10 text-destructive' :
                          'bg-warning/10 text-warning'
                        }`}>
                          {leave.status}
                        </span>
                      </div>
                      
                      <p className="text-sm text-foreground mb-2">
                        <span className="text-muted-foreground">Type:</span>{' '}
                        {LEAVE_TYPES[leave.leaveType] || leave.leaveType}
                      </p>
                      
                      <p className="text-sm text-muted-foreground mb-2">{leave.reason}</p>
                      
                      <div className="flex items-center gap-4 text-xs text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          {formatDate(leave.fromDate)}
                          {leave.toDate !== leave.fromDate && ` - ${formatDate(leave.toDate)}`}
                        </span>
                        <span>{calculateDays(leave.fromDate, leave.toDate)} day(s)</span>
                        <span className="flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          Applied: {formatDate(leave.createdAt)}
                        </span>
                      </div>
                    </div>

                    {leave.status === 'pending' && (
                      <div className="flex items-center gap-2 ml-4">
                        <button
                          onClick={() => handleApprove(leave)}
                          className="p-2 bg-success/10 hover:bg-success/20 text-success rounded-lg transition-colors"
                          title="Approve"
                        >
                          <Check className="w-5 h-5" />
                        </button>
                        <button
                          onClick={() => setRejectModal(leave)}
                          className="p-2 bg-destructive/10 hover:bg-destructive/20 text-destructive rounded-lg transition-colors"
                          title="Reject"
                        >
                          <X className="w-5 h-5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Rejection Modal */}
        <Modal
          isOpen={!!rejectModal}
          onClose={() => { setRejectModal(null); setRejectionReason(''); }}
          title="Reject Leave Request"
          size="sm"
        >
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Are you sure you want to reject the leave request from{' '}
              <strong>{rejectModal?.studentName}</strong>?
            </p>
            
            <div className="form-group">
              <label className="form-label flex items-center gap-1">
                <MessageSquare className="w-4 h-4" />
                Reason (optional)
              </label>
              <textarea
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                className="form-input min-h-[80px]"
                placeholder="Provide a reason for rejection..."
              />
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t border-border">
              <button
                onClick={() => { setRejectModal(null); setRejectionReason(''); }}
                className="btn-outline"
              >
                Cancel
              </button>
              <button onClick={handleReject} className="btn-destructive">
                <X className="w-4 h-4" />
                Reject Leave
              </button>
            </div>
          </div>
        </Modal>
      </div>
    </AdminLayout>
  );
};

export default TeacherLeaveApprovals;
