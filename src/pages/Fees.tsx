import React, { useEffect, useState } from 'react';
import { Plus, Edit2, Trash2 } from 'lucide-react';
import AdminLayout from '@/layouts/AdminLayout';
import DataTable from '@/components/DataTable';
import Modal from '@/components/Modal';
import ConfirmDialog from '@/components/ConfirmDialog';
import { dbOnValue, dbPush, dbUpdate, dbRemove } from '@/services/firebase';
import { objectToArray, formatCurrency } from '@/utils/helpers';
import toast from 'react-hot-toast';

interface FeeStructure { id: string; classId: string; name: string; amount: number; dueDate: string; type: 'monthly' | 'yearly' | 'one-time'; }

const Fees: React.FC = () => {
  const [fees, setFees] = useState<FeeStructure[]>([]);
  const [classes, setClasses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [editingFee, setEditingFee] = useState<FeeStructure | null>(null);
  const [deletingFee, setDeletingFee] = useState<FeeStructure | null>(null);
  const [formData, setFormData] = useState<{ classId: string; name: string; amount: number; dueDate: string; type: 'monthly' | 'yearly' | 'one-time' }>({ classId: '', name: '', amount: 0, dueDate: '', type: 'monthly' });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    dbOnValue('feeStructure', (data) => { setFees(objectToArray(data)); setLoading(false); });
    dbOnValue('classes', (data) => setClasses(objectToArray(data)));
  }, []);

  const getClassName = (id: string) => classes.find(c => c.id === id)?.name || 'All Classes';

  const handleOpenModal = (fee?: FeeStructure) => {
    if (fee) { setEditingFee(fee); setFormData({ classId: fee.classId, name: fee.name, amount: fee.amount, dueDate: fee.dueDate, type: fee.type }); }
    else { setEditingFee(null); setFormData({ classId: '', name: '', amount: 0, dueDate: '', type: 'monthly' }); }
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim()) { toast.error('Enter fee name'); return; }
    setSaving(true);
    try {
      if (editingFee) { await dbUpdate(`feeStructure/${editingFee.id}`, formData); toast.success('Updated'); }
      else { await dbPush('feeStructure', { ...formData, createdAt: new Date().toISOString() }); toast.success('Added'); }
      setIsModalOpen(false);
    } catch { toast.error('Failed'); }
    finally { setSaving(false); }
  };

  const handleDelete = async () => {
    if (!deletingFee) return;
    try { await dbRemove(`feeStructure/${deletingFee.id}`); toast.success('Deleted'); } catch { toast.error('Failed'); }
    finally { setIsDeleteDialogOpen(false); }
  };

  const columns = [
    { key: 'name', label: 'Fee Name', sortable: true },
    { key: 'classId', label: 'Class', render: (f: FeeStructure) => getClassName(f.classId) },
    { key: 'amount', label: 'Amount', render: (f: FeeStructure) => formatCurrency(f.amount) },
    { key: 'type', label: 'Type', render: (f: FeeStructure) => <span className="badge-primary capitalize">{f.type}</span> },
  ];

  return (
    <AdminLayout>
      <div className="space-y-6 animate-fade-in">
        <div className="page-header"><div><h1 className="page-title">Fee Structure</h1><p className="page-subtitle">Manage fee types and amounts</p></div>
          <button onClick={() => handleOpenModal()} className="btn-primary"><Plus className="w-4 h-4" />Add Fee</button></div>
        <DataTable data={fees} columns={columns} loading={loading} actions={(fee) => (<div className="flex gap-2"><button onClick={() => handleOpenModal(fee)} className="p-2 hover:bg-secondary rounded-lg"><Edit2 className="w-4 h-4 text-primary" /></button><button onClick={() => { setDeletingFee(fee); setIsDeleteDialogOpen(true); }} className="p-2 hover:bg-secondary rounded-lg"><Trash2 className="w-4 h-4 text-destructive" /></button></div>)} />
        <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title={editingFee ? 'Edit Fee' : 'Add Fee'} size="md">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="form-group"><label className="form-label">Fee Name *</label><input type="text" value={formData.name} onChange={(e) => setFormData({...formData, name: e.target.value})} className="form-input" required /></div>
            <div className="grid grid-cols-2 gap-4">
              <div className="form-group"><label className="form-label">Class</label><select value={formData.classId} onChange={(e) => setFormData({...formData, classId: e.target.value})} className="form-select"><option value="">All Classes</option>{classes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
              <div className="form-group"><label className="form-label">Type</label><select value={formData.type} onChange={(e) => setFormData({...formData, type: e.target.value as any})} className="form-select"><option value="monthly">Monthly</option><option value="yearly">Yearly</option><option value="one-time">One-time</option></select></div>
              <div className="form-group"><label className="form-label">Amount</label><input type="number" value={formData.amount} onChange={(e) => setFormData({...formData, amount: Number(e.target.value)})} className="form-input" min={0} /></div>
              <div className="form-group"><label className="form-label">Due Date</label><input type="date" value={formData.dueDate} onChange={(e) => setFormData({...formData, dueDate: e.target.value})} className="form-input" /></div>
            </div>
            <div className="flex justify-end gap-3 pt-4 border-t"><button type="button" onClick={() => setIsModalOpen(false)} className="btn-outline">Cancel</button><button type="submit" className="btn-primary" disabled={saving}>{saving ? 'Saving...' : 'Save'}</button></div>
          </form>
        </Modal>
        <ConfirmDialog isOpen={isDeleteDialogOpen} onClose={() => setIsDeleteDialogOpen(false)} onConfirm={handleDelete} title="Delete Fee" message={`Delete "${deletingFee?.name}"?`} confirmText="Delete" type="danger" />
      </div>
    </AdminLayout>
  );
};

export default Fees;
