import React, { useEffect, useState } from 'react';
import { Plus, Edit2, Trash2 } from 'lucide-react';
import AdminLayout from '@/layouts/AdminLayout';
import DataTable from '@/components/DataTable';
import Modal from '@/components/Modal';
import { dbOnValue, dbPush, dbUpdate, dbRemove } from '@/services/firebase';
import { objectToArray, formatCurrency } from '@/utils/helpers';
import toast from 'react-hot-toast';

interface Room { id: string; roomNo: string; type: string; capacity: number; occupied: number; monthlyFee: number; }

const Hostel: React.FC = () => {
  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRoom, setEditingRoom] = useState<Room | null>(null);
  const [formData, setFormData] = useState({ roomNo: '', type: 'Single', capacity: 1, occupied: 0, monthlyFee: 5000 });
  const [saving, setSaving] = useState(false);

  useEffect(() => { dbOnValue('hostelRooms', (data) => { setRooms(objectToArray(data)); setLoading(false); }); }, []);

  const handleOpenModal = (room?: Room) => {
    if (room) { setEditingRoom(room); setFormData(room); }
    else { setEditingRoom(null); setFormData({ roomNo: '', type: 'Single', capacity: 1, occupied: 0, monthlyFee: 5000 }); }
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingRoom) { await dbUpdate(`hostelRooms/${editingRoom.id}`, formData); }
      else { await dbPush('hostelRooms', { ...formData, createdAt: new Date().toISOString() }); }
      toast.success(editingRoom ? 'Updated' : 'Added');
      setIsModalOpen(false);
    } catch { toast.error('Failed'); }
    finally { setSaving(false); }
  };

  const columns = [
    { key: 'roomNo', label: 'Room No', sortable: true },
    { key: 'type', label: 'Type' },
    { key: 'capacity', label: 'Capacity' },
    { key: 'occupied', label: 'Occupied' },
    { key: 'available', label: 'Available', render: (r: Room) => <span className={r.capacity - r.occupied > 0 ? 'text-success' : 'text-destructive'}>{r.capacity - r.occupied}</span> },
    { key: 'monthlyFee', label: 'Monthly Fee', render: (r: Room) => formatCurrency(r.monthlyFee) },
  ];

  return (
    <AdminLayout>
      <div className="space-y-6 animate-fade-in">
        <div className="page-header"><div><h1 className="page-title">Hostel</h1><p className="page-subtitle">Manage rooms and allocations</p></div>
          <button onClick={() => handleOpenModal()} className="btn-primary"><Plus className="w-4 h-4" />Add Room</button></div>
        <DataTable data={rooms} columns={columns} loading={loading} actions={(r) => <div className="flex gap-2"><button onClick={() => handleOpenModal(r)} className="p-2 hover:bg-secondary rounded-lg"><Edit2 className="w-4 h-4 text-primary" /></button><button onClick={async () => { await dbRemove(`hostelRooms/${r.id}`); toast.success('Deleted'); }} className="p-2 hover:bg-secondary rounded-lg"><Trash2 className="w-4 h-4 text-destructive" /></button></div>} />
        <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title={editingRoom ? 'Edit Room' : 'Add Room'} size="md">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="form-group"><label className="form-label">Room No *</label><input type="text" value={formData.roomNo} onChange={(e) => setFormData({...formData, roomNo: e.target.value})} className="form-input" required /></div>
              <div className="form-group"><label className="form-label">Type</label><select value={formData.type} onChange={(e) => setFormData({...formData, type: e.target.value})} className="form-select"><option>Single</option><option>Double</option><option>Triple</option><option>Dormitory</option></select></div>
              <div className="form-group"><label className="form-label">Capacity</label><input type="number" value={formData.capacity} onChange={(e) => setFormData({...formData, capacity: Number(e.target.value)})} className="form-input" min={1} /></div>
              <div className="form-group"><label className="form-label">Monthly Fee</label><input type="number" value={formData.monthlyFee} onChange={(e) => setFormData({...formData, monthlyFee: Number(e.target.value)})} className="form-input" /></div>
            </div>
            <div className="flex justify-end gap-3 pt-4 border-t"><button type="button" onClick={() => setIsModalOpen(false)} className="btn-outline">Cancel</button><button type="submit" className="btn-primary" disabled={saving}>{saving ? 'Saving...' : 'Save'}</button></div>
          </form>
        </Modal>
      </div>
    </AdminLayout>
  );
};

export default Hostel;
