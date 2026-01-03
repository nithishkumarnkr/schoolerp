import React, { useEffect, useState } from 'react';
import { FileText, Download, Search, Eye } from 'lucide-react';
import AdminLayout from '@/layouts/AdminLayout';
import DataTable from '@/components/DataTable';
import Modal from '@/components/Modal';
import { dbOnValue, dbPush, dbUpdate } from '@/services/firebase';
import { objectToArray, formatDate, generateTCNumber } from '@/utils/helpers';
import { useMasterClasses } from '@/hooks/useMasterData';
import toast from 'react-hot-toast';

interface TCRecord {
  id: string;
  tcNumber: string;
  studentId: string;
  studentName: string;
  admissionNo: string;
  classId: string;
  className: string;
  fatherName: string;
  motherName: string;
  dob: string;
  dateOfAdmission: string;
  dateOfLeaving: string;
  reason: string;
  conduct: string;
  remarks: string;
  issuedBy: string;
  issuedAt: string;
  status: 'pending' | 'approved' | 'issued';
  approvedBy?: string;
  approvedAt?: string;
}

interface Student {
  id: string;
  studentId: string;
  admissionNo: string;
  name: string;
  classId: string;
  parentName: string;
  dob: string;
  status: string;
  createdAt: string;
}

const TCRecords: React.FC = () => {
  const [tcRecords, setTCRecords] = useState<TCRecord[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [isIssueModalOpen, setIsIssueModalOpen] = useState(false);
  const [isViewModalOpen, setIsViewModalOpen] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
  const [viewingTC, setViewingTC] = useState<TCRecord | null>(null);
  const [saving, setSaving] = useState(false);
  const { classes } = useMasterClasses();

  const [formData, setFormData] = useState({
    reason: '',
    conduct: 'Good',
    remarks: '',
    dateOfLeaving: new Date().toISOString().split('T')[0],
  });

  useEffect(() => {
    const unsubTC = dbOnValue('tcRecords', (data) => {
      const list = objectToArray(data) as TCRecord[];
      setTCRecords(list.sort((a, b) => new Date(b.issuedAt).getTime() - new Date(a.issuedAt).getTime()));
      setLoading(false);
    });

    dbOnValue('students', (data) => {
      const list = objectToArray(data).filter((s: any) => 
        !s.isDeleted && s.status === 'active'
      ) as Student[];
      setStudents(list);
    });

    return () => unsubTC();
  }, []);

  const getClassName = (classId: string) => {
    return classes.find(c => c.id === classId)?.name || '-';
  };

  const handleIssueTC = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudent) return;

    setSaving(true);
    try {
      const user = JSON.parse(localStorage.getItem('user') || '{}');
      const tcNumber = generateTCNumber();

      // Create TC Record
      await dbPush('tcRecords', {
        tcNumber,
        studentId: selectedStudent.id,
        studentName: selectedStudent.name,
        admissionNo: selectedStudent.admissionNo,
        classId: selectedStudent.classId,
        className: getClassName(selectedStudent.classId),
        fatherName: selectedStudent.parentName,
        motherName: '',
        dob: selectedStudent.dob,
        dateOfAdmission: selectedStudent.createdAt.split('T')[0],
        dateOfLeaving: formData.dateOfLeaving,
        reason: formData.reason,
        conduct: formData.conduct,
        remarks: formData.remarks,
        issuedBy: user.username,
        issuedAt: new Date().toISOString(),
        status: 'issued',
      });

      // Update student status
      await dbUpdate(`students/${selectedStudent.id}`, {
        status: 'tc_issued',
        tcIssuedAt: new Date().toISOString(),
        tcNumber,
      });

      toast.success('TC issued successfully');
      setIsIssueModalOpen(false);
      setSelectedStudent(null);
      setFormData({ reason: '', conduct: 'Good', remarks: '', dateOfLeaving: new Date().toISOString().split('T')[0] });
    } catch {
      toast.error('Failed to issue TC');
    } finally {
      setSaving(false);
    }
  };

  const handleApprove = async (tc: TCRecord) => {
    try {
      const user = JSON.parse(localStorage.getItem('user') || '{}');
      await dbUpdate(`tcRecords/${tc.id}`, {
        status: 'approved',
        approvedBy: user.username,
        approvedAt: new Date().toISOString(),
      });
      toast.success('TC approved');
    } catch {
      toast.error('Failed to approve');
    }
  };

  const handleDownloadTC = (tc: TCRecord) => {
    // Generate printable TC
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>Transfer Certificate - ${tc.tcNumber}</title>
        <style>
          body { font-family: 'Times New Roman', serif; padding: 40px; max-width: 800px; margin: 0 auto; }
          .header { text-align: center; margin-bottom: 30px; }
          .header h1 { margin: 0; font-size: 24px; }
          .header h2 { margin: 5px 0; font-size: 18px; font-weight: normal; }
          .tc-number { text-align: right; margin-bottom: 20px; }
          .content { line-height: 2; }
          .content p { margin: 10px 0; }
          .label { display: inline-block; width: 200px; font-weight: bold; }
          .value { border-bottom: 1px dotted #000; padding-bottom: 2px; }
          .footer { margin-top: 50px; display: flex; justify-content: space-between; }
          .watermark { position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%) rotate(-45deg); font-size: 100px; color: rgba(0,0,0,0.05); z-index: -1; }
          @media print { .no-print { display: none; } }
        </style>
      </head>
      <body>
        <div class="watermark">TRANSFER CERTIFICATE</div>
        <div class="header">
          <h1>SCHOOL NAME</h1>
          <h2>Address Line 1, City, State - PIN</h2>
          <h2>TRANSFER CERTIFICATE</h2>
        </div>
        <div class="tc-number">
          <strong>TC No:</strong> ${tc.tcNumber}<br>
          <strong>Date:</strong> ${formatDate(tc.issuedAt)}
        </div>
        <div class="content">
          <p><span class="label">Admission No:</span> <span class="value">${tc.admissionNo}</span></p>
          <p><span class="label">Name of Student:</span> <span class="value">${tc.studentName}</span></p>
          <p><span class="label">Father's Name:</span> <span class="value">${tc.fatherName || '-'}</span></p>
          <p><span class="label">Date of Birth:</span> <span class="value">${formatDate(tc.dob)}</span></p>
          <p><span class="label">Class at Time of Leaving:</span> <span class="value">${tc.className}</span></p>
          <p><span class="label">Date of Admission:</span> <span class="value">${formatDate(tc.dateOfAdmission)}</span></p>
          <p><span class="label">Date of Leaving:</span> <span class="value">${formatDate(tc.dateOfLeaving)}</span></p>
          <p><span class="label">Reason for Leaving:</span> <span class="value">${tc.reason}</span></p>
          <p><span class="label">Conduct & Character:</span> <span class="value">${tc.conduct}</span></p>
          <p><span class="label">Remarks:</span> <span class="value">${tc.remarks || 'None'}</span></p>
        </div>
        <div class="footer">
          <div>
            <p>Date: ${formatDate(tc.issuedAt)}</p>
          </div>
          <div style="text-align: center;">
            <p style="margin-top: 50px;">_____________________</p>
            <p>Principal</p>
          </div>
        </div>
        <button class="no-print" onclick="window.print()" style="margin-top: 20px; padding: 10px 20px; cursor: pointer;">Print TC</button>
      </body>
      </html>
    `);
    printWindow.document.close();
  };

  const columns = [
    { key: 'tcNumber', label: 'TC Number', sortable: true },
    { key: 'studentName', label: 'Student Name', sortable: true },
    { key: 'admissionNo', label: 'Admission No' },
    { key: 'className', label: 'Class' },
    { key: 'dateOfLeaving', label: 'Leaving Date', render: (tc: TCRecord) => formatDate(tc.dateOfLeaving) },
    { key: 'reason', label: 'Reason' },
    {
      key: 'status',
      label: 'Status',
      render: (tc: TCRecord) => (
        <span className={`px-2 py-1 rounded-full text-xs font-medium ${
          tc.status === 'issued' ? 'bg-green-100 text-green-800' :
          tc.status === 'approved' ? 'bg-blue-100 text-blue-800' :
          'bg-yellow-100 text-yellow-800'
        }`}>
          {tc.status.charAt(0).toUpperCase() + tc.status.slice(1)}
        </span>
      )
    },
  ];

  return (
    <AdminLayout>
      <div className="space-y-6 animate-fade-in">
        <div className="page-header">
          <div>
            <h1 className="page-title">TC Records</h1>
            <p className="page-subtitle">Transfer Certificate management and issuance</p>
          </div>
        </div>

        {/* Issue TC Section */}
        <div className="bg-card p-6 rounded-lg border border-border">
          <h2 className="text-lg font-semibold mb-4">Issue New TC</h2>
          <div className="flex gap-4">
            <div className="flex-1">
              <select
                value={selectedStudent?.id || ''}
                onChange={(e) => {
                  const student = students.find(s => s.id === e.target.value);
                  setSelectedStudent(student || null);
                }}
                className="form-select w-full"
              >
                <option value="">Select Student to Issue TC</option>
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} - {s.admissionNo} ({getClassName(s.classId)})
                  </option>
                ))}
              </select>
            </div>
            <button
              onClick={() => selectedStudent && setIsIssueModalOpen(true)}
              disabled={!selectedStudent}
              className="btn-primary"
            >
              <FileText className="w-4 h-4" />
              Issue TC
            </button>
          </div>
        </div>

        {/* Summary */}
        <div className="grid grid-cols-3 gap-4">
          <div className="bg-card p-4 rounded-lg border border-border">
            <div className="text-2xl font-bold text-primary">{tcRecords.length}</div>
            <div className="text-sm text-muted-foreground">Total TCs Issued</div>
          </div>
          <div className="bg-card p-4 rounded-lg border border-border">
            <div className="text-2xl font-bold text-green-600">
              {tcRecords.filter(tc => new Date(tc.issuedAt).getMonth() === new Date().getMonth()).length}
            </div>
            <div className="text-sm text-muted-foreground">This Month</div>
          </div>
          <div className="bg-card p-4 rounded-lg border border-border">
            <div className="text-2xl font-bold text-yellow-600">
              {tcRecords.filter(tc => tc.status === 'pending').length}
            </div>
            <div className="text-sm text-muted-foreground">Pending Approval</div>
          </div>
        </div>

        <DataTable
          data={tcRecords}
          columns={columns}
          loading={loading}
          searchPlaceholder="Search TC records..."
          actions={(tc) => (
            <div className="flex items-center gap-1">
              <button
                onClick={() => { setViewingTC(tc); setIsViewModalOpen(true); }}
                className="p-2 hover:bg-secondary rounded-lg transition-colors"
                title="View"
              >
                <Eye className="w-4 h-4 text-muted-foreground" />
              </button>
              <button
                onClick={() => handleDownloadTC(tc)}
                className="p-2 hover:bg-secondary rounded-lg transition-colors"
                title="Download/Print"
              >
                <Download className="w-4 h-4 text-primary" />
              </button>
            </div>
          )}
        />

        {/* Issue TC Modal */}
        <Modal isOpen={isIssueModalOpen} onClose={() => setIsIssueModalOpen(false)} title="Issue Transfer Certificate" size="md">
          <form onSubmit={handleIssueTC} className="space-y-4">
            {selectedStudent && (
              <div className="p-4 bg-secondary rounded-lg">
                <p><strong>Student:</strong> {selectedStudent.name}</p>
                <p><strong>Admission No:</strong> {selectedStudent.admissionNo}</p>
                <p><strong>Class:</strong> {getClassName(selectedStudent.classId)}</p>
              </div>
            )}

            <div className="form-group">
              <label className="form-label">Date of Leaving *</label>
              <input
                type="date"
                value={formData.dateOfLeaving}
                onChange={(e) => setFormData({ ...formData, dateOfLeaving: e.target.value })}
                className="form-input"
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Reason for Leaving *</label>
              <select
                value={formData.reason}
                onChange={(e) => setFormData({ ...formData, reason: e.target.value })}
                className="form-select"
                required
              >
                <option value="">Select Reason</option>
                <option value="Transfer to another school">Transfer to another school</option>
                <option value="Family relocation">Family relocation</option>
                <option value="Course completion">Course completion</option>
                <option value="Personal reasons">Personal reasons</option>
                <option value="Other">Other</option>
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Conduct & Character</label>
              <select
                value={formData.conduct}
                onChange={(e) => setFormData({ ...formData, conduct: e.target.value })}
                className="form-select"
              >
                <option value="Excellent">Excellent</option>
                <option value="Very Good">Very Good</option>
                <option value="Good">Good</option>
                <option value="Satisfactory">Satisfactory</option>
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Remarks</label>
              <textarea
                value={formData.remarks}
                onChange={(e) => setFormData({ ...formData, remarks: e.target.value })}
                className="form-input min-h-[80px]"
                placeholder="Any additional remarks..."
              />
            </div>

            <div className="p-3 bg-yellow-50 border border-yellow-200 rounded-lg text-sm text-yellow-800">
              <strong>Warning:</strong> Issuing TC will mark the student as "TC Issued" and they will be removed from active lists.
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t">
              <button type="button" onClick={() => setIsIssueModalOpen(false)} className="btn-outline">Cancel</button>
              <button type="submit" className="btn-primary" disabled={saving}>
                {saving ? 'Issuing...' : 'Issue TC'}
              </button>
            </div>
          </form>
        </Modal>

        {/* View TC Modal */}
        <Modal isOpen={isViewModalOpen} onClose={() => setIsViewModalOpen(false)} title="TC Details" size="md">
          {viewingTC && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div><span className="text-muted-foreground">TC Number:</span> <strong>{viewingTC.tcNumber}</strong></div>
                <div><span className="text-muted-foreground">Status:</span> <strong className="capitalize">{viewingTC.status}</strong></div>
                <div><span className="text-muted-foreground">Student:</span> <strong>{viewingTC.studentName}</strong></div>
                <div><span className="text-muted-foreground">Admission No:</span> <strong>{viewingTC.admissionNo}</strong></div>
                <div><span className="text-muted-foreground">Class:</span> <strong>{viewingTC.className}</strong></div>
                <div><span className="text-muted-foreground">Date of Birth:</span> <strong>{formatDate(viewingTC.dob)}</strong></div>
                <div><span className="text-muted-foreground">Leaving Date:</span> <strong>{formatDate(viewingTC.dateOfLeaving)}</strong></div>
                <div><span className="text-muted-foreground">Conduct:</span> <strong>{viewingTC.conduct}</strong></div>
              </div>
              <div>
                <span className="text-muted-foreground">Reason:</span>
                <p className="mt-1">{viewingTC.reason}</p>
              </div>
              {viewingTC.remarks && (
                <div>
                  <span className="text-muted-foreground">Remarks:</span>
                  <p className="mt-1">{viewingTC.remarks}</p>
                </div>
              )}
              <div className="flex justify-end gap-3 pt-4 border-t">
                <button onClick={() => handleDownloadTC(viewingTC)} className="btn-primary">
                  <Download className="w-4 h-4" />
                  Download / Print
                </button>
              </div>
            </div>
          )}
        </Modal>
      </div>
    </AdminLayout>
  );
};

export default TCRecords;
