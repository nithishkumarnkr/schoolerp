import React, { useEffect, useState } from 'react';
import { Plus, Edit2, Trash2 } from 'lucide-react';
import AdminLayout from '@/layouts/AdminLayout';
import DataTable from '@/components/DataTable';
import Modal from '@/components/Modal';
import ConfirmDialog from '@/components/ConfirmDialog';
import { dbOnValue, dbPush, dbUpdate, dbRemove } from '@/services/firebase';
import { objectToArray } from '@/utils/helpers';
import toast from 'react-hot-toast';

interface Subject {
  id: string;
  name: string;
  code: string;
  classId: string;
  className?: string;
  teacherId: string;
  teacherName?: string;
  description: string;
  createdAt: string;
}

interface ClassItem {
  id: string;
  name: string;
}

interface Teacher {
  id: string;
  name: string;
}

const initialFormData = {
  name: '',
  code: '',
  classId: '',
  teacherId: '',
  description: '',
};

const Subjects: React.FC = () => {
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [editingSubject, setEditingSubject] = useState<Subject | null>(null);
  const [deletingSubject, setDeletingSubject] = useState<Subject | null>(null);
  const [formData, setFormData] = useState(initialFormData);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const unsubSubjects = dbOnValue('subjects', (data) => {
      setSubjects(objectToArray(data) as Subject[]);
      setLoading(false);
    });

    const unsubClasses = dbOnValue('classes', (data) => {
      setClasses(objectToArray(data) as ClassItem[]);
    });

    const unsubTeachers = dbOnValue('teachers', (data) => {
      setTeachers(objectToArray(data) as Teacher[]);
    });

    return () => {
      unsubSubjects();
      unsubClasses();
      unsubTeachers();
    };
  }, []);

  const getClassName = (classId: string) => classes.find((c) => c.id === classId)?.name || '-';
  const getTeacherName = (teacherId: string) => teachers.find((t) => t.id === teacherId)?.name || '-';

  const handleOpenModal = (subject?: Subject) => {
    if (subject) {
      setEditingSubject(subject);
      setFormData({
        name: subject.name,
        code: subject.code,
        classId: subject.classId,
        teacherId: subject.teacherId,
        description: subject.description,
      });
    } else {
      setEditingSubject(null);
      setFormData(initialFormData);
    }
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setEditingSubject(null);
    setFormData(initialFormData);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.name.trim()) {
      toast.error('Please enter subject name');
      return;
    }

    setSaving(true);

    try {
      const subjectData = {
        ...formData,
        className: getClassName(formData.classId),
        teacherName: getTeacherName(formData.teacherId),
      };

      if (editingSubject) {
        await dbUpdate(`subjects/${editingSubject.id}`, subjectData);
        toast.success('Subject updated successfully');
      } else {
        await dbPush('subjects', {
          ...subjectData,
          createdAt: new Date().toISOString(),
        });
        toast.success('Subject added successfully');
      }
      handleCloseModal();
    } catch (error) {
      toast.error('Failed to save subject');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deletingSubject) return;

    try {
      await dbRemove(`subjects/${deletingSubject.id}`);
      toast.success('Subject deleted successfully');
    } catch (error) {
      toast.error('Failed to delete subject');
    } finally {
      setIsDeleteDialogOpen(false);
      setDeletingSubject(null);
    }
  };

  const columns = [
    { key: 'code', label: 'Code', sortable: true },
    { key: 'name', label: 'Subject Name', sortable: true },
    {
      key: 'classId',
      label: 'Class',
      render: (subject: Subject) => getClassName(subject.classId),
    },
    {
      key: 'teacherId',
      label: 'Teacher',
      render: (subject: Subject) => getTeacherName(subject.teacherId),
    },
  ];

  return (
    <AdminLayout>
      <div className="space-y-6 animate-fade-in">
        <div className="page-header">
          <div>
            <h1 className="page-title">Subjects</h1>
            <p className="page-subtitle">Manage subjects and assign teachers</p>
          </div>
          <button onClick={() => handleOpenModal()} className="btn-primary">
            <Plus className="w-4 h-4" />
            Add Subject
          </button>
        </div>

        <DataTable
          data={subjects}
          columns={columns}
          loading={loading}
          searchPlaceholder="Search subjects..."
          actions={(subject) => (
            <div className="flex items-center gap-2">
              <button
                onClick={() => handleOpenModal(subject)}
                className="p-2 hover:bg-secondary rounded-lg transition-colors"
              >
                <Edit2 className="w-4 h-4 text-primary" />
              </button>
              <button
                onClick={() => {
                  setDeletingSubject(subject);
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
          title={editingSubject ? 'Edit Subject' : 'Add New Subject'}
          size="md"
        >
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="form-group">
                <label className="form-label">Subject Code</label>
                <input
                  type="text"
                  value={formData.code}
                  onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                  className="form-input"
                  placeholder="e.g., MATH101"
                />
              </div>

              <div className="form-group">
                <label className="form-label">Subject Name *</label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="form-input"
                  placeholder="e.g., Mathematics"
                  required
                />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Class</label>
              <select
                value={formData.classId}
                onChange={(e) => setFormData({ ...formData, classId: e.target.value })}
                className="form-select"
              >
                <option value="">Select Class (Optional)</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Assigned Teacher</label>
              <select
                value={formData.teacherId}
                onChange={(e) => setFormData({ ...formData, teacherId: e.target.value })}
                className="form-select"
              >
                <option value="">Select Teacher (Optional)</option>
                {teachers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Description</label>
              <textarea
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                className="form-input min-h-[80px]"
                placeholder="Enter subject description"
              />
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t border-border">
              <button type="button" onClick={handleCloseModal} className="btn-outline">
                Cancel
              </button>
              <button type="submit" className="btn-primary" disabled={saving}>
                {saving ? 'Saving...' : editingSubject ? 'Update' : 'Add Subject'}
              </button>
            </div>
          </form>
        </Modal>

        <ConfirmDialog
          isOpen={isDeleteDialogOpen}
          onClose={() => setIsDeleteDialogOpen(false)}
          onConfirm={handleDelete}
          title="Delete Subject"
          message={`Are you sure you want to delete "${deletingSubject?.name}"?`}
          confirmText="Delete"
          type="danger"
        />
      </div>
    </AdminLayout>
  );
};

export default Subjects;
