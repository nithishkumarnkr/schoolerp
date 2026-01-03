import React, { useEffect, useState } from 'react';
import { Plus, Edit2, Trash2 } from 'lucide-react';
import AdminLayout from '@/layouts/AdminLayout';
import DataTable from '@/components/DataTable';
import Modal from '@/components/Modal';
import ConfirmDialog from '@/components/ConfirmDialog';
import { dbOnValue, dbPush, dbUpdate, dbRemove } from '@/services/firebase';
import { objectToArray } from '@/utils/helpers';
import toast from 'react-hot-toast';

interface Section {
  id: string;
  name: string;
  classId: string;
  className?: string;
  capacity: number;
  createdAt: string;
}

interface ClassItem {
  id: string;
  name: string;
}

const initialFormData = {
  name: '',
  classId: '',
  capacity: 40,
};

const Sections: React.FC = () => {
  const [sections, setSections] = useState<Section[]>([]);
  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [editingSection, setEditingSection] = useState<Section | null>(null);
  const [deletingSection, setDeletingSection] = useState<Section | null>(null);
  const [formData, setFormData] = useState(initialFormData);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const unsubSections = dbOnValue('sections', (data) => {
      setSections(objectToArray(data) as Section[]);
      setLoading(false);
    });

    const unsubClasses = dbOnValue('classes', (data) => {
      setClasses(objectToArray(data) as ClassItem[]);
    });

    return () => {
      unsubSections();
      unsubClasses();
    };
  }, []);

  const getClassName = (classId: string) => {
    return classes.find((c) => c.id === classId)?.name || '-';
  };

  const handleOpenModal = (section?: Section) => {
    if (section) {
      setEditingSection(section);
      setFormData({
        name: section.name,
        classId: section.classId,
        capacity: section.capacity,
      });
    } else {
      setEditingSection(null);
      setFormData(initialFormData);
    }
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setEditingSection(null);
    setFormData(initialFormData);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.name.trim() || !formData.classId) {
      toast.error('Please fill in all required fields');
      return;
    }

    setSaving(true);

    try {
      const sectionData = {
        ...formData,
        className: getClassName(formData.classId),
      };

      if (editingSection) {
        await dbUpdate(`sections/${editingSection.id}`, sectionData);
        toast.success('Section updated successfully');
      } else {
        await dbPush('sections', {
          ...sectionData,
          createdAt: new Date().toISOString(),
        });
        toast.success('Section added successfully');
      }
      handleCloseModal();
    } catch (error) {
      toast.error('Failed to save section');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deletingSection) return;

    try {
      await dbRemove(`sections/${deletingSection.id}`);
      toast.success('Section deleted successfully');
    } catch (error) {
      toast.error('Failed to delete section');
    } finally {
      setIsDeleteDialogOpen(false);
      setDeletingSection(null);
    }
  };

  const columns = [
    { key: 'name', label: 'Section Name', sortable: true },
    {
      key: 'classId',
      label: 'Class',
      sortable: true,
      render: (section: Section) => getClassName(section.classId),
    },
    { key: 'capacity', label: 'Capacity' },
  ];

  return (
    <AdminLayout>
      <div className="space-y-6 animate-fade-in">
        <div className="page-header">
          <div>
            <h1 className="page-title">Sections</h1>
            <p className="page-subtitle">Manage class sections</p>
          </div>
          <button onClick={() => handleOpenModal()} className="btn-primary">
            <Plus className="w-4 h-4" />
            Add Section
          </button>
        </div>

        <DataTable
          data={sections}
          columns={columns}
          loading={loading}
          searchPlaceholder="Search sections..."
          actions={(section) => (
            <div className="flex items-center gap-2">
              <button
                onClick={() => handleOpenModal(section)}
                className="p-2 hover:bg-secondary rounded-lg transition-colors"
              >
                <Edit2 className="w-4 h-4 text-primary" />
              </button>
              <button
                onClick={() => {
                  setDeletingSection(section);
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
          title={editingSection ? 'Edit Section' : 'Add New Section'}
          size="md"
        >
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="form-group">
              <label className="form-label">Class *</label>
              <select
                value={formData.classId}
                onChange={(e) => setFormData({ ...formData, classId: e.target.value })}
                className="form-select"
                required
              >
                <option value="">Select Class</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Section Name *</label>
              <input
                type="text"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="form-input"
                placeholder="e.g., Section A, Section B"
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Capacity</label>
              <input
                type="number"
                value={formData.capacity}
                onChange={(e) => setFormData({ ...formData, capacity: Number(e.target.value) })}
                className="form-input"
                placeholder="Maximum students"
                min={1}
              />
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t border-border">
              <button type="button" onClick={handleCloseModal} className="btn-outline">
                Cancel
              </button>
              <button type="submit" className="btn-primary" disabled={saving}>
                {saving ? 'Saving...' : editingSection ? 'Update' : 'Add Section'}
              </button>
            </div>
          </form>
        </Modal>

        <ConfirmDialog
          isOpen={isDeleteDialogOpen}
          onClose={() => setIsDeleteDialogOpen(false)}
          onConfirm={handleDelete}
          title="Delete Section"
          message={`Are you sure you want to delete "${deletingSection?.name}"?`}
          confirmText="Delete"
          type="danger"
        />
      </div>
    </AdminLayout>
  );
};

export default Sections;
