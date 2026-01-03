import React, { useEffect, useState } from 'react';
import { Plus, Edit2, Trash2, AlertTriangle } from 'lucide-react';
import AdminLayout from '@/layouts/AdminLayout';
import DataTable from '@/components/DataTable';
import Modal from '@/components/Modal';
import { dbOnValue, dbPush, dbUpdate, dbRemove } from '@/services/firebase';
import { objectToArray } from '@/utils/helpers';
import toast from 'react-hot-toast';

interface Item { id: string; name: string; category: string; quantity: number; minStock: number; unit: string; }

const Inventory: React.FC = () => {
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Item | null>(null);
  const [formData, setFormData] = useState({ name: '', category: '', quantity: 0, minStock: 10, unit: 'pcs' });
  const [saving, setSaving] = useState(false);

  useEffect(() => { dbOnValue('inventory', (data) => { setItems(objectToArray(data)); setLoading(false); }); }, []);

  const handleOpenModal = (item?: Item) => {
    if (item) { setEditingItem(item); setFormData(item); }
    else { setEditingItem(null); setFormData({ name: '', category: '', quantity: 0, minStock: 10, unit: 'pcs' }); }
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingItem) { await dbUpdate(`inventory/${editingItem.id}`, formData); }
      else { await dbPush('inventory', { ...formData, createdAt: new Date().toISOString() }); }
      toast.success(editingItem ? 'Updated' : 'Added');
      setIsModalOpen(false);
    } catch { toast.error('Failed'); }
    finally { setSaving(false); }
  };

  const lowStockItems = items.filter(i => i.quantity <= i.minStock);

  const columns = [
    { key: 'name', label: 'Item Name', sortable: true },
    { key: 'category', label: 'Category' },
    { key: 'quantity', label: 'Quantity', render: (i: Item) => <span className={i.quantity <= i.minStock ? 'text-destructive font-medium' : ''}>{i.quantity} {i.unit}</span> },
    { key: 'minStock', label: 'Min Stock' },
    { key: 'status', label: 'Status', render: (i: Item) => i.quantity <= i.minStock ? <span className="badge-destructive flex items-center gap-1"><AlertTriangle className="w-3 h-3" />Low Stock</span> : <span className="badge-success">In Stock</span> },
  ];

  return (
    <AdminLayout>
      <div className="space-y-6 animate-fade-in">
        <div className="page-header"><div><h1 className="page-title">Inventory</h1><p className="page-subtitle">Manage stock and supplies</p></div>
          <button onClick={() => handleOpenModal()} className="btn-primary"><Plus className="w-4 h-4" />Add Item</button></div>
        {lowStockItems.length > 0 && <div className="bg-destructive/10 border border-destructive/20 rounded-lg p-4 flex items-center gap-3"><AlertTriangle className="w-5 h-5 text-destructive" /><p className="text-sm"><strong>{lowStockItems.length} items</strong> are running low on stock</p></div>}
        <DataTable data={items} columns={columns} loading={loading} actions={(item) => <div className="flex gap-2"><button onClick={() => handleOpenModal(item)} className="p-2 hover:bg-secondary rounded-lg"><Edit2 className="w-4 h-4 text-primary" /></button><button onClick={async () => { await dbRemove(`inventory/${item.id}`); toast.success('Deleted'); }} className="p-2 hover:bg-secondary rounded-lg"><Trash2 className="w-4 h-4 text-destructive" /></button></div>} />
        <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title={editingItem ? 'Edit Item' : 'Add Item'} size="md">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="form-group"><label className="form-label">Item Name *</label><input type="text" value={formData.name} onChange={(e) => setFormData({...formData, name: e.target.value})} className="form-input" required /></div>
              <div className="form-group"><label className="form-label">Category</label><input type="text" value={formData.category} onChange={(e) => setFormData({...formData, category: e.target.value})} className="form-input" /></div>
              <div className="form-group"><label className="form-label">Quantity</label><input type="number" value={formData.quantity} onChange={(e) => setFormData({...formData, quantity: Number(e.target.value)})} className="form-input" min={0} /></div>
              <div className="form-group"><label className="form-label">Unit</label><input type="text" value={formData.unit} onChange={(e) => setFormData({...formData, unit: e.target.value})} className="form-input" /></div>
              <div className="form-group"><label className="form-label">Min Stock Alert</label><input type="number" value={formData.minStock} onChange={(e) => setFormData({...formData, minStock: Number(e.target.value)})} className="form-input" min={0} /></div>
            </div>
            <div className="flex justify-end gap-3 pt-4 border-t"><button type="button" onClick={() => setIsModalOpen(false)} className="btn-outline">Cancel</button><button type="submit" className="btn-primary" disabled={saving}>{saving ? 'Saving...' : 'Save'}</button></div>
          </form>
        </Modal>
      </div>
    </AdminLayout>
  );
};

export default Inventory;
