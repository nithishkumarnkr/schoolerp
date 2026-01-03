import React, { useEffect, useState } from 'react';
import { Plus, Edit2, Trash2, Bus } from 'lucide-react';
import AdminLayout from '@/layouts/AdminLayout';
import DataTable from '@/components/DataTable';
import Modal from '@/components/Modal';
import { dbOnValue, dbPush, dbUpdate, dbRemove } from '@/services/firebase';
import { objectToArray } from '@/utils/helpers';
import toast from 'react-hot-toast';

interface Vehicle { id: string; vehicleNo: string; type: string; capacity: number; driverName: string; driverPhone: string; route: string; }

const Transport: React.FC = () => {
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState<Vehicle | null>(null);
  const [formData, setFormData] = useState({ vehicleNo: '', type: 'Bus', capacity: 40, driverName: '', driverPhone: '', route: '' });
  const [saving, setSaving] = useState(false);

  useEffect(() => { dbOnValue('vehicles', (data) => { setVehicles(objectToArray(data)); setLoading(false); }); }, []);

  const handleOpenModal = (vehicle?: Vehicle) => {
    if (vehicle) { setEditingVehicle(vehicle); setFormData(vehicle); }
    else { setEditingVehicle(null); setFormData({ vehicleNo: '', type: 'Bus', capacity: 40, driverName: '', driverPhone: '', route: '' }); }
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.vehicleNo.trim()) { toast.error('Enter vehicle number'); return; }
    setSaving(true);
    try {
      if (editingVehicle) { await dbUpdate(`vehicles/${editingVehicle.id}`, formData); toast.success('Updated'); }
      else { await dbPush('vehicles', { ...formData, createdAt: new Date().toISOString() }); toast.success('Added'); }
      setIsModalOpen(false);
    } catch { toast.error('Failed'); }
    finally { setSaving(false); }
  };

  const handleDelete = async (id: string) => { try { await dbRemove(`vehicles/${id}`); toast.success('Deleted'); } catch { toast.error('Failed'); } };

  const columns = [
    { key: 'vehicleNo', label: 'Vehicle No', sortable: true },
    { key: 'type', label: 'Type' },
    { key: 'capacity', label: 'Capacity' },
    { key: 'driverName', label: 'Driver' },
    { key: 'driverPhone', label: 'Phone' },
    { key: 'route', label: 'Route' },
  ];

  return (
    <AdminLayout>
      <div className="space-y-6 animate-fade-in">
        <div className="page-header"><div><h1 className="page-title">Transport</h1><p className="page-subtitle">Manage vehicles and routes</p></div>
          <button onClick={() => handleOpenModal()} className="btn-primary"><Plus className="w-4 h-4" />Add Vehicle</button></div>
        <DataTable data={vehicles} columns={columns} loading={loading} actions={(v) => <div className="flex gap-2"><button onClick={() => handleOpenModal(v)} className="p-2 hover:bg-secondary rounded-lg"><Edit2 className="w-4 h-4 text-primary" /></button><button onClick={() => handleDelete(v.id)} className="p-2 hover:bg-secondary rounded-lg"><Trash2 className="w-4 h-4 text-destructive" /></button></div>} />
        <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title={editingVehicle ? 'Edit Vehicle' : 'Add Vehicle'} size="md">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="form-group"><label className="form-label">Vehicle No *</label><input type="text" value={formData.vehicleNo} onChange={(e) => setFormData({...formData, vehicleNo: e.target.value})} className="form-input" required /></div>
              <div className="form-group"><label className="form-label">Type</label><select value={formData.type} onChange={(e) => setFormData({...formData, type: e.target.value})} className="form-select"><option>Bus</option><option>Van</option><option>Mini Bus</option></select></div>
              <div className="form-group"><label className="form-label">Capacity</label><input type="number" value={formData.capacity} onChange={(e) => setFormData({...formData, capacity: Number(e.target.value)})} className="form-input" /></div>
              <div className="form-group"><label className="form-label">Driver Name</label><input type="text" value={formData.driverName} onChange={(e) => setFormData({...formData, driverName: e.target.value})} className="form-input" /></div>
              <div className="form-group"><label className="form-label">Driver Phone</label><input type="tel" value={formData.driverPhone} onChange={(e) => setFormData({...formData, driverPhone: e.target.value})} className="form-input" /></div>
              <div className="form-group"><label className="form-label">Route</label><input type="text" value={formData.route} onChange={(e) => setFormData({...formData, route: e.target.value})} className="form-input" /></div>
            </div>
            <div className="flex justify-end gap-3 pt-4 border-t"><button type="button" onClick={() => setIsModalOpen(false)} className="btn-outline">Cancel</button><button type="submit" className="btn-primary" disabled={saving}>{saving ? 'Saving...' : 'Save'}</button></div>
          </form>
        </Modal>
      </div>
    </AdminLayout>
  );
};

export default Transport;
