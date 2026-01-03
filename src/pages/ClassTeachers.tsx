import React, { useEffect, useState } from 'react';
import { Plus, Edit2, Trash2, Users, RefreshCw } from 'lucide-react';
import AdminLayout from '@/layouts/AdminLayout';
import DataTable from '@/components/DataTable';
import Modal from '@/components/Modal';
import ConfirmDialog from '@/components/ConfirmDialog';
import { dbOnValue, dbPush, dbUpdate, dbRemove, logActivity } from '@/services/firebase';
import { objectToArray } from '@/utils/helpers';
import { getAcademicYear } from '@/hooks/usePermissions';
import toast from 'react-hot-toast';

interface ClassTeacherAssignment {
  id: string;
  classId: string;
  sectionId: string;
  teacherId: string;
  academicYear: string;
  isActive: boolean;
  assignedAt: string;
}

interface ClassItem {
  id: string;
  name: string;
}

interface Section {
  id: string;
  name: string;
  classId: string;
}

interface Teacher {
  id: string;
  name: string;
  teacherId: string;
  status: string;
  isDeleted?: boolean;
}

const initialFormData = {
  classId: '',
  sectionId: '',
  teacherId: '',
  academicYear: getAcademicYear(),
  isActive: true,
};

const ClassTeachers: React.FC = () => {
  const [assignments, setAssignments] = useState<ClassTeacherAssignment[]>([]);
  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [sections, setSections] = useState<Section[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [editingAssignment, setEditingAssignment] = useState<ClassTeacherAssignment | null>(null);
  const [deletingAssignment, setDeletingAssignment] = useState<ClassTeacherAssignment | null>(null);
  const [formData, setFormData] = useState(initialFormData);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const unsubAssignments = dbOnValue('classTeachers', (data) => {
      setAssignments(objectToArray(data) as ClassTeacherAssignment[]);
      setLoading(false);
    });

    const unsubClasses = dbOnValue('classes', (data) => {
      setClasses(objectToArray(data) as ClassItem[]);
    });

    const unsubSections = dbOnValue('sections', (data) => {
      setSections(objectToArray(data) as Section[]);
    });

    const unsubTeachers = dbOnValue('teachers', (data) => {
      const allTeachers = objectToArray(data) as Teacher[];
      setTeachers(allTeachers.filter(t => !t.isDeleted && t.status === 'Active'));
    });

    return () => {
      unsubAssignments();
      unsubClasses();
      unsubSections();
      unsubTeachers();
    };
  }, []);

  const getClassName = (classId: string) => classes.find(c => c.id === classId)?.name || '-';
  const getSectionName = (sectionId: string) => sections.find(s => s.id === sectionId)?.name || '-';
  const getTeacherName = (teacherId: string) => {
    const teacher = teachers.find(t => t.id === teacherId);
    return teacher ? `${teacher.name} (${teacher.teacherId})` : '-';
  };

  const filteredSections = sections.filter(s => s.classId === formData.classId);

  const checkExistingAssignment = (): boolean => {
    const existing = assignments.find(
      a => a.classId === formData.classId && 
           a.sectionId === formData.sectionId && 
           a.academicYear === formData.academicYear &&
           a.isActive &&
           a.id !== editingAssignment?.id
    );
    return !!existing;
  };

  const handleOpenModal = (assignment?: ClassTeacherAssignment) => {
    if (assignment) {
      setEditingAssignment(assignment);
      setFormData({
        classId: assignment.classId,
        sectionId: assignment.sectionId,
        teacherId: assignment.teacherId,
        academicYear: assignment.academicYear,
        isActive: assignment.isActive,
      });
    } else {
      setEditingAssignment(null);
      setFormData(initialFormData);
    }
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setEditingAssignment(null);
    setFormData(initialFormData);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.classId || !formData.sectionId || !formData.teacherId) {
      toast.error('Please fill all required fields');
      return;
    }

    if (checkExistingAssignment()) {
      toast.error('This class-section already has a class teacher for this academic year');
      return;
    }

    setSaving(true);

    try {
      if (editingAssignment) {
        await dbUpdate(`classTeachers/${editingAssignment.id}`, formData);
        await logActivity('update', 'classTeachers', editingAssignment.id, 
          `Updated class teacher: ${getClassName(formData.classId)} - ${getSectionName(formData.sectionId)}`);
        toast.success('Assignment updated successfully');
      } else {
        await dbPush('classTeachers', {
          ...formData,
          assignedAt: new Date().toISOString(),
        });
        toast.success('Class teacher assigned successfully');
      }
      handleCloseModal();
    } catch (error) {
      toast.error('Failed to save assignment');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deletingAssignment) return;

    try {
      await dbRemove(`classTeachers/${deletingAssignment.id}`);
      await logActivity('delete', 'classTeachers', deletingAssignment.id, 
        `Removed class teacher: ${getClassName(deletingAssignment.classId)}`);
      toast.success('Assignment removed successfully');
    } catch (error) {
      toast.error('Failed to remove assignment');
    } finally {
      setIsDeleteDialogOpen(false);
      setDeletingAssignment(null);
    }
  };

  const handleToggleStatus = async (assignment: ClassTeacherAssignment) => {
    try {
      await dbUpdate(`classTeachers/${assignment.id}`, { isActive: !assignment.isActive });
      toast.success(`Assignment ${assignment.isActive ? 'deactivated' : 'activated'}`);
    } catch (error) {
      toast.error('Failed to update status');
    }
  };

  const columns = [
    {
      key: 'classId',
      label: 'Class',
      sortable: true,
      render: (a: ClassTeacherAssignment) => getClassName(a.classId),
    },
    {
      key: 'sectionId',
      label: 'Section',
      render: (a: ClassTeacherAssignment) => getSectionName(a.sectionId),
    },
    {
      key: 'teacherId',
      label: 'Class Teacher',
      render: (a: ClassTeacherAssignment) => getTeacherName(a.teacherId),
    },
    { key: 'academicYear', label: 'Academic Year' },
    {
      key: 'isActive',
      label: 'Status',
      render: (a: ClassTeacherAssignment) => (
        <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium ${
          a.isActive 
            ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' 
            : 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-400'
        }`}>
          {a.isActive ? 'Active' : 'Inactive'}
        </span>
      ),
    },
  ];

  return (
    <AdminLayout>
      <div className="space-y-6 animate-fade-in">
        <div className="page-header">
          <div>
            <h1 className="page-title">Class Teacher Assignment</h1>
            <p className="page-subtitle">Assign class teachers to class-section combinations</p>
          </div>
          <button onClick={() => handleOpenModal()} className="btn-primary">
            <Plus className="w-4 h-4" />
            Assign Class Teacher
          </button>
        </div>

        <DataTable
          data={assignments}
          columns={columns}
          loading={loading}
          searchPlaceholder="Search assignments..."
          actions={(assignment) => (
            <div className="flex items-center gap-1">
              <button
                onClick={() => handleOpenModal(assignment)}
                className="p-2 hover:bg-secondary rounded-lg transition-colors"
                title="Edit"
              >
                <Edit2 className="w-4 h-4 text-primary" />
              </button>
              <button
                onClick={() => handleToggleStatus(assignment)}
                className="p-2 hover:bg-secondary rounded-lg transition-colors"
                title={assignment.isActive ? 'Deactivate' : 'Activate'}
              >
                <RefreshCw className="w-4 h-4 text-amber-500" />
              </button>
              <button
                onClick={() => {
                  setDeletingAssignment(assignment);
                  setIsDeleteDialogOpen(true);
                }}
                className="p-2 hover:bg-secondary rounded-lg transition-colors"
                title="Delete"
              >
                <Trash2 className="w-4 h-4 text-destructive" />
              </button>
            </div>
          )}
        />

        <Modal
          isOpen={isModalOpen}
          onClose={handleCloseModal}
          title={editingAssignment ? 'Edit Assignment' : 'Assign Class Teacher'}
          size="md"
        >
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="form-group">
              <label className="form-label">Class *</label>
              <select
                value={formData.classId}
                onChange={(e) => setFormData({ ...formData, classId: e.target.value, sectionId: '' })}
                className="form-select"
                required
              >
                <option value="">Select Class</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Section *</label>
              <select
                value={formData.sectionId}
                onChange={(e) => setFormData({ ...formData, sectionId: e.target.value })}
                className="form-select"
                required
                disabled={!formData.classId}
              >
                <option value="">Select Section</option>
                {filteredSections.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Class Teacher *</label>
              <select
                value={formData.teacherId}
                onChange={(e) => setFormData({ ...formData, teacherId: e.target.value })}
                className="form-select"
                required
              >
                <option value="">Select Teacher</option>
                {teachers.map((t) => (
                  <option key={t.id} value={t.id}>{t.name} ({t.teacherId})</option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Academic Year</label>
              <input
                type="text"
                value={formData.academicYear}
                onChange={(e) => setFormData({ ...formData, academicYear: e.target.value })}
                className="form-input"
                placeholder="e.g., 2024-2025"
              />
            </div>

            <div className="form-group">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.isActive}
                  onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
                  className="rounded border-border"
                />
                <span className="text-sm text-foreground">Active Assignment</span>
              </label>
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t border-border">
              <button type="button" onClick={handleCloseModal} className="btn-outline">
                Cancel
              </button>
              <button type="submit" className="btn-primary" disabled={saving}>
                {saving ? 'Saving...' : editingAssignment ? 'Update' : 'Assign'}
              </button>
            </div>
          </form>
        </Modal>

        <ConfirmDialog
          isOpen={isDeleteDialogOpen}
          onClose={() => setIsDeleteDialogOpen(false)}
          onConfirm={handleDelete}
          title="Remove Assignment"
          message={`Are you sure you want to remove this class teacher assignment?`}
          confirmText="Remove"
          type="danger"
        />
      </div>
    </AdminLayout>
  );
};

export default ClassTeachers;
