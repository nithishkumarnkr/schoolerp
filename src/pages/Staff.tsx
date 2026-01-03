import React, { useEffect, useState } from 'react';
import { Plus, Edit2, Trash2, Download } from 'lucide-react';
import AdminLayout from '@/layouts/AdminLayout';
import DataTable from '@/components/DataTable';
import Modal from '@/components/Modal';
import ConfirmDialog from '@/components/ConfirmDialog';
import ImageUpload from '@/components/ImageUpload';
import { dbOnValue, dbPush, dbUpdate, dbRemove } from '@/services/firebase';
import { objectToArray, generateStaffId, formatDate, formatCurrency, downloadCSV } from '@/utils/helpers';
import toast from 'react-hot-toast';

interface Staff {
  id: string;
  staffId: string;
  name: string;
  gender: string;
  role: string;
  department: string;
  phone: string;
  email: string;
  salary: number;
  joiningDate: string;
  photo: string;
  address: string;
  type: 'teaching' | 'non-teaching';
  createdAt: string;
}

const initialFormData: {
  staffId: string;
  name: string;
  gender: string;
  role: string;
  department: string;
  phone: string;
  email: string;
  salary: number;
  joiningDate: string;
  photo: string;
  address: string;
  type: 'teaching' | 'non-teaching';
} = {
  staffId: '',
  name: '',
  gender: '',
  role: '',
  department: '',
  phone: '',
  email: '',
  salary: 0,
  joiningDate: '',
  photo: '',
  address: '',
  type: 'non-teaching',
};

const Staff: React.FC = () => {
  const [staffList, setStaffList] = useState<Staff[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [editingStaff, setEditingStaff] = useState<Staff | null>(null);
  const [deletingStaff, setDeletingStaff] = useState<Staff | null>(null);
  const [formData, setFormData] = useState(initialFormData);
  const [saving, setSaving] = useState(false);
  const [filter, setFilter] = useState<'all' | 'teaching' | 'non-teaching'>('all');

  useEffect(() => {
    const unsub = dbOnValue('staff', (data) => {
    const list = objectToArray(data).map((s: any) => ({
    ...s,
    id: s.id || s.key || '',   // ✅ normalize ID
    })) as Staff[];

    setStaffList(list);
    setLoading(false);
  });

    return () => unsub();
  }, []);

  const filteredStaff = staffList.filter((s) => filter === 'all' || s.type === filter);

  const handleOpenModal = (staff?: Staff) => {
    if (staff) {
      setEditingStaff(staff);
      setFormData({
        staffId: staff.staffId,
        name: staff.name,
        gender: staff.gender,
        role: staff.role,
        department: staff.department,
        phone: staff.phone,
        email: staff.email,
        salary: staff.salary,
        joiningDate: staff.joiningDate,
        photo: staff.photo,
        address: staff.address,
        type: staff.type,
      });
    } else {
      setEditingStaff(null);
      setFormData({
        ...initialFormData,
        staffId: generateStaffId(),
      });
    }
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setEditingStaff(null);
    setFormData(initialFormData);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.name.trim()) {
      toast.error('Please enter staff name');
      return;
    }

    setSaving(true);

    try {
      if (editingStaff) {
        await dbUpdate(`staff/${editingStaff.id}`, formData);
        toast.success('Staff updated successfully');
      } else {
        const ref = await dbPush('staff', {
        ...formData,
        createdAt: new Date().toISOString(),
      });
        toast.success('Staff added successfully');
      }
      handleCloseModal();
    } catch (error) {
      toast.error('Failed to save staff');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deletingStaff) return;

    try {
      await dbRemove(`staff/${deletingStaff.id}`);
      toast.success('Staff deleted successfully');
    } catch (error) {
      toast.error('Failed to delete staff');
    } finally {
      setIsDeleteDialogOpen(false);
      setDeletingStaff(null);
    }
  };

  const handleExport = () => {
    const exportData = filteredStaff.map((s) => ({
      'Staff ID': s.staffId,
      Name: s.name,
      Gender: s.gender,
      Role: s.role,
      Department: s.department,
      Type: s.type,
      Phone: s.phone,
      Email: s.email,
      Salary: s.salary,
      'Joining Date': s.joiningDate,
    }));
    downloadCSV(exportData, 'staff');
    toast.success('Staff exported successfully');
  };

  const columns = [
    {
      key: 'photo',
      label: 'Photo',
      render: (staff: Staff) => (
        <div className="w-10 h-10 rounded-full bg-secondary overflow-hidden">
          {staff.photo ? (
            <img src={staff.photo} alt={staff.name} className="w-full h-full object-cover" />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-sm font-medium text-muted-foreground">
              {staff.name.charAt(0).toUpperCase()}
            </div>
          )}
        </div>
      ),
    },
    { key: 'staffId', label: 'Staff ID', sortable: true },
    { key: 'name', label: 'Name', sortable: true },
    { key: 'role', label: 'Role' },
    { key: 'department', label: 'Department' },
    {
      key: 'type',
      label: 'Type',
      render: (staff: Staff) => (
        <span className={staff.type === 'teaching' ? 'badge-primary' : 'badge-secondary'}>
          {staff.type === 'teaching' ? 'Teaching' : 'Non-Teaching'}
        </span>
      ),
    },
    { key: 'phone', label: 'Phone' },
    {
      key: 'salary',
      label: 'Salary',
      render: (staff: Staff) => formatCurrency(staff.salary || 0),
    },
  ];

  return (
    <AdminLayout>
      <div className="space-y-6 animate-fade-in">
        <div className="page-header">
          <div>
            <h1 className="page-title">Staff</h1>
            <p className="page-subtitle">Manage teaching and non-teaching staff</p>
          </div>
          <div className="flex gap-3">
            <button onClick={handleExport} className="btn-outline">
              <Download className="w-4 h-4" />
              Export
            </button>
            <button onClick={() => handleOpenModal()} className="btn-primary">
              <Plus className="w-4 h-4" />
              Add Staff
            </button>
          </div>
        </div>

        {/* Filter Tabs */}
        <div className="flex gap-2">
          {(['all', 'teaching', 'non-teaching'] as const).map((type) => (
            <button
              key={type}
              onClick={() => setFilter(type)}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                filter === type ? 'bg-primary text-primary-foreground' : 'bg-secondary hover:bg-secondary/80'
              }`}
            >
              {type === 'all' ? 'All Staff' : type === 'teaching' ? 'Teaching' : 'Non-Teaching'}
            </button>
          ))}
        </div>

        <DataTable
          data={filteredStaff}
          columns={columns}
          loading={loading}
          searchPlaceholder="Search staff..."
          actions={(staff) => (
            <div className="flex items-center gap-2">
              <button
                onClick={() => handleOpenModal(staff)}
                className="p-2 hover:bg-secondary rounded-lg transition-colors"
              >
                <Edit2 className="w-4 h-4 text-primary" />
              </button>
              <button
                onClick={() => {
                  setDeletingStaff(staff);
                  setIsDeleteDialogOpen(true);
                }}
                className="p-2 hover:bg-secondary rounded-lg transition-colors"
              >
                <Trash2 className="w-4 h-4 text-destructive" />
              </button>
            </div>
          )}
        />

        <Modal
          isOpen={isModalOpen}
          onClose={handleCloseModal}
          title={editingStaff ? 'Edit Staff' : 'Add New Staff'}
          size="lg"
        >
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="flex justify-center mb-4">
              <ImageUpload
                value={formData.photo}
                onChange={(url) => setFormData({ ...formData, photo: url })}
                placeholder="Upload Photo"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="form-group">
                <label className="form-label">Staff ID</label>
                <input type="text" value={formData.staffId} className="form-input bg-secondary" readOnly />
              </div>

              <div className="form-group">
                <label className="form-label">Full Name *</label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="form-input"
                  placeholder="Enter full name"
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Gender</label>
                <select
                  value={formData.gender}
                  onChange={(e) => setFormData({ ...formData, gender: e.target.value })}
                  className="form-select"
                >
                  <option value="">Select Gender</option>
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Staff Type</label>
                <select
                  value={formData.type}
                  onChange={(e) => setFormData({ ...formData, type: e.target.value as 'teaching' | 'non-teaching' })}
                  className="form-select"
                >
                  <option value="non-teaching">Non-Teaching</option>
                  <option value="teaching">Teaching</option>
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Role</label>
                <input
                  type="text"
                  value={formData.role}
                  onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                  className="form-input"
                  placeholder="e.g., Accountant, Security"
                />
              </div>

              <div className="form-group">
                <label className="form-label">Department</label>
                <input
                  type="text"
                  value={formData.department}
                  onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                  className="form-input"
                  placeholder="e.g., Administration"
                />
              </div>

              <div className="form-group">
                <label className="form-label">Joining Date</label>
                <input
                  type="date"
                  value={formData.joiningDate}
                  onChange={(e) => setFormData({ ...formData, joiningDate: e.target.value })}
                  className="form-input"
                />
              </div>

              <div className="form-group">
                <label className="form-label">Phone</label>
                <input
                  type="tel"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  className="form-input"
                  placeholder="Enter phone number"
                />
              </div>

              <div className="form-group">
                <label className="form-label">Email</label>
                <input
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="form-input"
                  placeholder="Enter email address"
                />
              </div>

              <div className="form-group">
                <label className="form-label">Salary</label>
                <input
                  type="number"
                  value={formData.salary}
                  onChange={(e) => setFormData({ ...formData, salary: Number(e.target.value) })}
                  className="form-input"
                  placeholder="Enter monthly salary"
                />
              </div>

              <div className="form-group md:col-span-2">
                <label className="form-label">Address</label>
                <textarea
                  value={formData.address}
                  onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                  className="form-input min-h-[80px]"
                  placeholder="Enter address"
                />
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t border-border">
              <button type="button" onClick={handleCloseModal} className="btn-outline">
                Cancel
              </button>
              <button type="submit" className="btn-primary" disabled={saving}>
                {saving ? 'Saving...' : editingStaff ? 'Update' : 'Add Staff'}
              </button>
            </div>
          </form>
        </Modal>

        <ConfirmDialog
          isOpen={isDeleteDialogOpen}
          onClose={() => setIsDeleteDialogOpen(false)}
          onConfirm={handleDelete}
          title="Delete Staff"
          message={`Are you sure you want to delete "${deletingStaff?.name}"? This action cannot be undone.`}
          confirmText="Delete"
          type="danger"
        />
      </div>
    </AdminLayout>
  );
};

export default Staff;
