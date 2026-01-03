import React, { useEffect, useState } from 'react';
import { Plus, Edit2, Trash2 } from 'lucide-react';
import AdminLayout from '@/layouts/AdminLayout';
import DataTable from '@/components/DataTable';
import Modal from '@/components/Modal';
import ConfirmDialog from '@/components/ConfirmDialog';
import { dbOnValue, dbPush, dbUpdate, dbRemove } from '@/services/firebase';
import { objectToArray, formatDate } from '@/utils/helpers';
import toast from 'react-hot-toast';

interface Exam { id: string; name: string; classId: string; startDate: string; endDate: string; description: string; }

const Exams: React.FC = () => {
  const [exams, setExams] = useState<Exam[]>([]);
  const [classes, setClasses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [editingExam, setEditingExam] = useState<Exam | null>(null);
  const [deletingExam, setDeletingExam] = useState<Exam | null>(null);
  const [formData, setFormData] = useState({ name: '', classId: '', startDate: '', endDate: '', description: '' });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    dbOnValue('exams', (data) => { setExams(objectToArray(data)); setLoading(false); });
    dbOnValue('classes', (data) => setClasses(objectToArray(data)));
  }, []);

  const getClassName = (id: string) => classes.find(c => c.id === id)?.name || '-';

  const handleOpenModal = (exam?: Exam) => {
    if (exam) { setEditingExam(exam); setFormData({ name: exam.name, classId: exam.classId, startDate: exam.startDate, endDate: exam.endDate, description: exam.description }); }
    else { setEditingExam(null); setFormData({ name: '', classId: '', startDate: '', endDate: '', description: '' }); }
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim()) { toast.error('Enter exam name'); return; }
    setSaving(true);
    try {
      if (editingExam) { await dbUpdate(`exams/${editingExam.id}`, { ...formData, className: getClassName(formData.classId) }); toast.success('Updated'); }
      else { await dbPush('exams', { ...formData, className: getClassName(formData.classId), createdAt: new Date().toISOString() }); toast.success('Added'); }
      setIsModalOpen(false);
    } catch { toast.error('Failed'); }
    finally { setSaving(false); }
  };

  const handleDelete = async () => {
    if (!deletingExam) return;
    try { await dbRemove(`exams/${deletingExam.id}`); toast.success('Deleted'); }
    catch { toast.error('Failed'); }
    finally { setIsDeleteDialogOpen(false); setDeletingExam(null); }
  };

  const columns = [
    { key: 'name', label: 'Exam Name', sortable: true },
    { key: 'classId', label: 'Class', render: (e: Exam) => getClassName(e.classId) },
    { key: 'startDate', label: 'Start Date', render: (e: Exam) => e.startDate ? formatDate(e.startDate) : '-' },
    { key: 'endDate', label: 'End Date', render: (e: Exam) => e.endDate ? formatDate(e.endDate) : '-' },
  ];

  return (
    <AdminLayout>
      <div className="space-y-6 animate-fade-in">
        <div className="page-header"><div><h1 className="page-title">Exams</h1><p className="page-subtitle">Manage examinations</p></div>
          <button onClick={() => handleOpenModal()} className="btn-primary"><Plus className="w-4 h-4" />Add Exam</button></div>
        <DataTable data={exams} columns={columns} loading={loading} searchPlaceholder="Search exams..."
          actions={(exam) => (<div className="flex gap-2"><button onClick={() => handleOpenModal(exam)} className="p-2 hover:bg-secondary rounded-lg"><Edit2 className="w-4 h-4 text-primary" /></button>
            <button onClick={() => { setDeletingExam(exam); setIsDeleteDialogOpen(true); }} className="p-2 hover:bg-secondary rounded-lg"><Trash2 className="w-4 h-4 text-destructive" /></button></div>)} />
        <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title={editingExam ? 'Edit Exam' : 'Add Exam'} size="md">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="form-group"><label className="form-label">Exam Name *</label><input type="text" value={formData.name} onChange={(e) => setFormData({...formData, name: e.target.value})} className="form-input" required /></div>
            <div className="form-group"><label className="form-label">Class</label><select value={formData.classId} onChange={(e) => setFormData({...formData, classId: e.target.value})} className="form-select"><option value="">All Classes</option>{classes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
            <div className="grid grid-cols-2 gap-4">
              <div className="form-group"><label className="form-label">Start Date</label><input type="date" value={formData.startDate} onChange={(e) => setFormData({...formData, startDate: e.target.value})} className="form-input" /></div>
              <div className="form-group"><label className="form-label">End Date</label><input type="date" value={formData.endDate} onChange={(e) => setFormData({...formData, endDate: e.target.value})} className="form-input" /></div>
            </div>
            <div className="form-group"><label className="form-label">Description</label><textarea value={formData.description} onChange={(e) => setFormData({...formData, description: e.target.value})} className="form-input min-h-[80px]" /></div>
            <div className="flex justify-end gap-3 pt-4 border-t"><button type="button" onClick={() => setIsModalOpen(false)} className="btn-outline">Cancel</button><button type="submit" className="btn-primary" disabled={saving}>{saving ? 'Saving...' : editingExam ? 'Update' : 'Add'}</button></div>
          </form>
        </Modal>
        <ConfirmDialog isOpen={isDeleteDialogOpen} onClose={() => setIsDeleteDialogOpen(false)} onConfirm={handleDelete} title="Delete Exam" message={`Delete "${deletingExam?.name}"?`} confirmText="Delete" type="danger" />
      </div>
    </AdminLayout>
  );
};

export default Exams;
