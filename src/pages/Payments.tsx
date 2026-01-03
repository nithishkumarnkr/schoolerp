import React, { useEffect, useState } from 'react';
import { Plus, Download, FileText } from 'lucide-react';
import AdminLayout from '@/layouts/AdminLayout';
import DataTable from '@/components/DataTable';
import Modal from '@/components/Modal';
import { dbOnValue, dbPush } from '@/services/firebase';
import { objectToArray, formatCurrency, formatDate, downloadCSV } from '@/utils/helpers';
import toast from 'react-hot-toast';

interface Payment { id: string; studentId: string; studentName: string; amount: number; date: string; method: string; receiptNo: string; status: 'paid' | 'pending'; feeType: string; }

const Payments: React.FC = () => {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [students, setStudents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formData, setFormData] = useState({ studentId: '', amount: 0, method: 'cash', feeType: 'Tuition Fee' });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    dbOnValue('payments', (data) => { setPayments(objectToArray(data)); setLoading(false); });
    dbOnValue('students', (data) => setStudents(objectToArray(data)));
  }, []);

  const getStudentName = (id: string) => students.find(s => s.id === id)?.name || '-';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.studentId || !formData.amount) { toast.error('Fill required fields'); return; }
    setSaving(true);
    try {
      const receiptNo = `RCP${Date.now()}`;
      await dbPush('payments', { ...formData, studentName: getStudentName(formData.studentId), receiptNo, date: new Date().toISOString(), status: 'paid', createdAt: new Date().toISOString() });
      toast.success('Payment recorded');
      setIsModalOpen(false);
      setFormData({ studentId: '', amount: 0, method: 'cash', feeType: 'Tuition Fee' });
    } catch { toast.error('Failed'); }
    finally { setSaving(false); }
  };

  const handleExport = () => {
    downloadCSV(payments.map(p => ({ 'Receipt No': p.receiptNo, Student: p.studentName, Amount: p.amount, Date: formatDate(p.date), Method: p.method, 'Fee Type': p.feeType, Status: p.status })), 'payments');
    toast.success('Exported');
  };

  const columns = [
    { key: 'receiptNo', label: 'Receipt #', sortable: true },
    { key: 'studentName', label: 'Student', sortable: true },
    { key: 'feeType', label: 'Fee Type' },
    { key: 'amount', label: 'Amount', render: (p: Payment) => formatCurrency(p.amount) },
    { key: 'date', label: 'Date', render: (p: Payment) => formatDate(p.date) },
    { key: 'method', label: 'Method', render: (p: Payment) => <span className="capitalize">{p.method}</span> },
    { key: 'status', label: 'Status', render: (p: Payment) => <span className={p.status === 'paid' ? 'badge-success' : 'badge-warning'}>{p.status}</span> },
  ];

  return (
    <AdminLayout>
      <div className="space-y-6 animate-fade-in">
        <div className="page-header"><div><h1 className="page-title">Payments</h1><p className="page-subtitle">Track fee payments</p></div>
          <div className="flex gap-3"><button onClick={handleExport} className="btn-outline"><Download className="w-4 h-4" />Export</button><button onClick={() => setIsModalOpen(true)} className="btn-primary"><Plus className="w-4 h-4" />Record Payment</button></div></div>
        <DataTable data={payments} columns={columns} loading={loading} searchPlaceholder="Search payments..." />
        <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title="Record Payment" size="md">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="form-group"><label className="form-label">Student *</label><select value={formData.studentId} onChange={(e) => setFormData({...formData, studentId: e.target.value})} className="form-select" required><option value="">Select Student</option>{students.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></div>
            <div className="grid grid-cols-2 gap-4">
              <div className="form-group"><label className="form-label">Amount *</label><input type="number" value={formData.amount} onChange={(e) => setFormData({...formData, amount: Number(e.target.value)})} className="form-input" min={0} required /></div>
              <div className="form-group"><label className="form-label">Method</label><select value={formData.method} onChange={(e) => setFormData({...formData, method: e.target.value})} className="form-select"><option value="cash">Cash</option><option value="card">Card</option><option value="online">Online</option><option value="cheque">Cheque</option></select></div>
            </div>
            <div className="form-group"><label className="form-label">Fee Type</label><input type="text" value={formData.feeType} onChange={(e) => setFormData({...formData, feeType: e.target.value})} className="form-input" /></div>
            <div className="flex justify-end gap-3 pt-4 border-t"><button type="button" onClick={() => setIsModalOpen(false)} className="btn-outline">Cancel</button><button type="submit" className="btn-primary" disabled={saving}>{saving ? 'Recording...' : 'Record Payment'}</button></div>
          </form>
        </Modal>
      </div>
    </AdminLayout>
  );
};

export default Payments;
