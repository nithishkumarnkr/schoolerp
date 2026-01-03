import React, { useEffect, useState } from 'react';
import { Plus, Edit2, Trash2, Bell } from 'lucide-react';
import AdminLayout from '@/layouts/AdminLayout';
import DataTable from '@/components/DataTable';
import Modal from '@/components/Modal';
import { dbOnValue, dbPush, dbRemove } from '@/services/firebase';
import { objectToArray, formatDate } from '@/utils/helpers';
import toast from 'react-hot-toast';

interface Notice { id: string; title: string; content: string; type: 'announcement' | 'circular' | 'event'; date: string; createdAt: string; }

const Notices: React.FC = () => {
  const [notices, setNotices] = useState<Notice[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formData, setFormData] = useState({ title: '', content: '', type: 'announcement' as const, date: new Date().toISOString().split('T')[0] });
  const [saving, setSaving] = useState(false);

  useEffect(() => { dbOnValue('notices', (data) => { setNotices(objectToArray(data)); setLoading(false); }); }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try { await dbPush('notices', { ...formData, createdAt: new Date().toISOString() }); toast.success('Published'); setIsModalOpen(false); setFormData({ title: '', content: '', type: 'announcement', date: new Date().toISOString().split('T')[0] }); }
    catch { toast.error('Failed'); }
    finally { setSaving(false); }
  };

  const columns = [
    { key: 'title', label: 'Title', sortable: true },
    { key: 'type', label: 'Type', render: (n: Notice) => <span className={`badge ${n.type === 'announcement' ? 'badge-primary' : n.type === 'event' ? 'badge-success' : 'badge-warning'}`}>{n.type}</span> },
    { key: 'date', label: 'Date', render: (n: Notice) => formatDate(n.date) },
  ];

  return (
    <AdminLayout>
      <div className="space-y-6 animate-fade-in">
        <div className="page-header"><div><h1 className="page-title">Notices</h1><p className="page-subtitle">Publish announcements and circulars</p></div>
          <button onClick={() => setIsModalOpen(true)} className="btn-primary"><Plus className="w-4 h-4" />Add Notice</button></div>
        <DataTable data={notices} columns={columns} loading={loading} actions={(n) => <button onClick={async () => { await dbRemove(`notices/${n.id}`); toast.success('Deleted'); }} className="p-2 hover:bg-secondary rounded-lg"><Trash2 className="w-4 h-4 text-destructive" /></button>} />
        <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title="Publish Notice" size="md">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="form-group"><label className="form-label">Title *</label><input type="text" value={formData.title} onChange={(e) => setFormData({...formData, title: e.target.value})} className="form-input" required /></div>
            <div className="grid grid-cols-2 gap-4">
              <div className="form-group"><label className="form-label">Type</label><select value={formData.type} onChange={(e) => setFormData({...formData, type: e.target.value as any})} className="form-select"><option value="announcement">Announcement</option><option value="circular">Circular</option><option value="event">Event</option></select></div>
              <div className="form-group"><label className="form-label">Date</label><input type="date" value={formData.date} onChange={(e) => setFormData({...formData, date: e.target.value})} className="form-input" /></div>
            </div>
            <div className="form-group"><label className="form-label">Content</label><textarea value={formData.content} onChange={(e) => setFormData({...formData, content: e.target.value})} className="form-input min-h-[120px]" /></div>
            <div className="flex justify-end gap-3 pt-4 border-t"><button type="button" onClick={() => setIsModalOpen(false)} className="btn-outline">Cancel</button><button type="submit" className="btn-primary" disabled={saving}>{saving ? 'Publishing...' : 'Publish'}</button></div>
          </form>
        </Modal>
      </div>
    </AdminLayout>
  );
};

export default Notices;
