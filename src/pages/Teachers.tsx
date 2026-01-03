import React, { useEffect, useState } from 'react';
import { Plus, Edit2, Trash2, Eye, Key, Shield, ShieldOff } from 'lucide-react';
import AdminLayout from '@/layouts/AdminLayout';
import DataTable from '@/components/DataTable';
import Modal from '@/components/Modal';
import ConfirmDialog from '@/components/ConfirmDialog';
import ImageUpload from '@/components/ImageUpload';
import ExportButtons from '@/components/ExportButtons';
import { dbOnValue, dbPush, dbUpdate, dbSoftDelete, logActivity } from '@/services/firebase';
import { objectToArray, generateTeacherId, formatDate, formatCurrency } from '@/utils/helpers';
import { useMasterClasses } from '@/hooks/useMasterData';
import toast from 'react-hot-toast';

interface Teacher {
  id: string;
  teacherId: string;
  name: string;
  username: string;
  password: string;
  status: 'Active' | 'Inactive';
  gender: string;
  qualification: string;
  experience: string;
  subjects: string[];
  assignedClasses: string[];
  phone: string;
  email: string;
  salary: number;
  joiningDate: string;
  photo: string;
  address: string;
  createdAt: string;
  isDeleted?: boolean;
}

interface Subject {
  id: string;
  name: string;
}

const initialFormData = {
  teacherId: '',
  name: '',
  username: '',
  password: '',
  status: 'Active' as 'Active' | 'Inactive',
  gender: '',
  qualification: '',
  experience: '',
  subjects: [] as string[],
  assignedClasses: [] as string[],
  phone: '',
  email: '',
  salary: 0,
  joiningDate: '',
  photo: '',
  address: '',
};

const Teachers: React.FC = () => {
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const { classes } = useMasterClasses();
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isViewModalOpen, setIsViewModalOpen] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [isResetPasswordModalOpen, setIsResetPasswordModalOpen] = useState(false);
  const [editingTeacher, setEditingTeacher] = useState<Teacher | null>(null);
  const [viewingTeacher, setViewingTeacher] = useState<Teacher | null>(null);
  const [deletingTeacher, setDeletingTeacher] = useState<Teacher | null>(null);
  const [resetPasswordTeacher, setResetPasswordTeacher] = useState<Teacher | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [formData, setFormData] = useState(initialFormData);
  const [saving, setSaving] = useState(false);
  const [usernameError, setUsernameError] = useState('');

  useEffect(() => {
    const unsubTeachers = dbOnValue('teachers', (data) => {
      const allTeachers = objectToArray(data) as Teacher[];
      setTeachers(allTeachers.filter(t => !t.isDeleted));
      setLoading(false);
    });

    const unsubSubjects = dbOnValue('subjects', (data) => {
      setSubjects(objectToArray(data) as Subject[]);
    });

    return () => {
      unsubTeachers();
      unsubSubjects();
    };
  }, []);

  const getSubjectNames = (subjectIds: string[]) => {
    if (!subjectIds || subjectIds.length === 0) return '-';
    return subjectIds
      .map((id) => subjects.find((s) => s.id === id)?.name || id)
      .join(', ');
  };

  const getClassNames = (classIds: string[]) => {
    if (!classIds || classIds.length === 0) return '-';
    return classIds
      .map((id) => classes.find((c) => c.id === id)?.name || id)
      .join(', ');
  };

  const validateUsername = async (username: string): Promise<boolean> => {
    if (!username.trim()) {
      setUsernameError('Username is required');
      return false;
    }

    if (username.length < 4) {
      setUsernameError('Username must be at least 4 characters');
      return false;
    }

    // Check for uniqueness
    const existingTeacher = teachers.find(
      t => t.username?.toLowerCase() === username.toLowerCase() && t.id !== editingTeacher?.id
    );

    if (existingTeacher) {
      setUsernameError('Username already exists');
      return false;
    }

    setUsernameError('');
    return true;
  };

  const handleOpenModal = (teacher?: Teacher) => {
    if (teacher) {
      setEditingTeacher(teacher);
      setFormData({
        teacherId: teacher.teacherId,
        name: teacher.name,
        username: teacher.username || '',
        password: teacher.password || '',
        status: teacher.status || 'Active',
        gender: teacher.gender,
        qualification: teacher.qualification,
        experience: teacher.experience,
        subjects: teacher.subjects || [],
        assignedClasses: teacher.assignedClasses || [],
        phone: teacher.phone,
        email: teacher.email,
        salary: teacher.salary,
        joiningDate: teacher.joiningDate,
        photo: teacher.photo,
        address: teacher.address,
      });
    } else {
      setEditingTeacher(null);
      setFormData({
        ...initialFormData,
        teacherId: generateTeacherId(),
      });
    }
    setUsernameError('');
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setEditingTeacher(null);
    setFormData(initialFormData);
    setUsernameError('');
  };

  const handleSubjectToggle = (subjectId: string) => {
    setFormData((prev) => ({
      ...prev,
      subjects: prev.subjects.includes(subjectId)
        ? prev.subjects.filter((id) => id !== subjectId)
        : [...prev.subjects, subjectId],
    }));
  };

  const handleClassToggle = (classId: string) => {
    setFormData((prev) => ({
      ...prev,
      assignedClasses: prev.assignedClasses.includes(classId)
        ? prev.assignedClasses.filter((id) => id !== classId)
        : [...prev.assignedClasses, classId],
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.name.trim()) {
      toast.error('Please enter teacher name');
      return;
    }

    if (!formData.username.trim()) {
      toast.error('Please enter username for login');
      return;
    }

    if (!formData.password.trim() && !editingTeacher) {
      toast.error('Please enter password for login');
      return;
    }

    const isUsernameValid = await validateUsername(formData.username);
    if (!isUsernameValid) {
      return;
    }

    setSaving(true);

    try {
      if (editingTeacher) {
        const updateData = { ...formData };
        // Don't update password if empty (keep existing)
        if (!updateData.password) {
          delete (updateData as any).password;
        }
        await dbUpdate(`teachers/${editingTeacher.id}`, updateData);
        await logActivity('update', 'teachers', editingTeacher.id, `Updated teacher: ${formData.name}`);
        toast.success('Teacher updated successfully');
      } else {
        await dbPush('teachers', {
          ...formData,
          createdAt: new Date().toISOString(),
        });
        toast.success('Teacher added successfully');
      }
      handleCloseModal();
    } catch (error) {
      toast.error('Failed to save teacher');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deletingTeacher) return;

    try {
      await dbSoftDelete(`teachers/${deletingTeacher.id}`);
      await logActivity('soft_delete', 'teachers', deletingTeacher.id, `Soft deleted teacher: ${deletingTeacher.name}`);
      toast.success('Teacher deactivated successfully');
    } catch (error) {
      toast.error('Failed to delete teacher');
    } finally {
      setIsDeleteDialogOpen(false);
      setDeletingTeacher(null);
    }
  };

  const handleToggleStatus = async (teacher: Teacher) => {
    const newStatus = teacher.status === 'Active' ? 'Inactive' : 'Active';
    try {
      await dbUpdate(`teachers/${teacher.id}`, { status: newStatus });
      await logActivity('status_change', 'teachers', teacher.id, `Changed status to ${newStatus}: ${teacher.name}`);
      toast.success(`Teacher ${newStatus === 'Active' ? 'activated' : 'deactivated'}`);
    } catch (error) {
      toast.error('Failed to update status');
    }
  };

  const handleResetPassword = async () => {
    if (!resetPasswordTeacher || !newPassword.trim()) {
      toast.error('Please enter new password');
      return;
    }

    if (newPassword.length < 6) {
      toast.error('Password must be at least 6 characters');
      return;
    }

    try {
      await dbUpdate(`teachers/${resetPasswordTeacher.id}`, { password: newPassword });
      await logActivity('password_reset', 'teachers', resetPasswordTeacher.id, `Reset password for: ${resetPasswordTeacher.name}`);
      toast.success('Password reset successfully');
      setIsResetPasswordModalOpen(false);
      setResetPasswordTeacher(null);
      setNewPassword('');
    } catch (error) {
      toast.error('Failed to reset password');
    }
  };

  const exportColumns = [
    { header: 'Teacher ID', dataKey: 'teacherId' },
    { header: 'Name', dataKey: 'name' },
    { header: 'Username', dataKey: 'username' },
    { header: 'Status', dataKey: 'status' },
    { header: 'Gender', dataKey: 'gender' },
    { header: 'Qualification', dataKey: 'qualification' },
    { header: 'Experience', dataKey: 'experience' },
    { header: 'Phone', dataKey: 'phone' },
    { header: 'Email', dataKey: 'email' },
    { header: 'Salary', dataKey: 'salary' },
    { header: 'Joining Date', dataKey: 'joiningDate' },
  ];

  const exportData = teachers.map((t) => ({
    ...t,
    subjects: getSubjectNames(t.subjects),
    assignedClasses: getClassNames(t.assignedClasses),
  }));

  const columns = [
    {
      key: 'photo',
      label: 'Photo',
      render: (teacher: Teacher) => (
        <div className="w-10 h-10 rounded-full bg-secondary overflow-hidden">
          {teacher.photo ? (
            <img src={teacher.photo} alt={teacher.name} className="w-full h-full object-cover" />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-sm font-medium text-muted-foreground">
              {teacher.name.charAt(0).toUpperCase()}
            </div>
          )}
        </div>
      ),
    },
    { key: 'teacherId', label: 'ID', sortable: true },
    { key: 'name', label: 'Name', sortable: true },
    { key: 'username', label: 'Username' },
    {
      key: 'status',
      label: 'Login Status',
      render: (teacher: Teacher) => (
        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${
          teacher.status === 'Active' 
            ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' 
            : 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'
        }`}>
          {teacher.status === 'Active' ? <Shield className="w-3 h-3" /> : <ShieldOff className="w-3 h-3" />}
          {teacher.status || 'Active'}
        </span>
      ),
    },
    {
      key: 'subjects',
      label: 'Subjects',
      render: (teacher: Teacher) => (
        <span className="max-w-[150px] truncate block text-sm">{getSubjectNames(teacher.subjects)}</span>
      ),
    },
    {
      key: 'assignedClasses',
      label: 'Classes',
      render: (teacher: Teacher) => (
        <span className="max-w-[150px] truncate block text-sm">{getClassNames(teacher.assignedClasses)}</span>
      ),
    },
    { key: 'phone', label: 'Phone' },
  ];

  return (
    <AdminLayout>
      <div className="space-y-6 animate-fade-in">
        <div className="page-header">
          <div>
            <h1 className="page-title">Teachers</h1>
            <p className="page-subtitle">Manage teacher records and login credentials</p>
          </div>
          <div className="flex gap-3">
            <ExportButtons 
              data={exportData} 
              filename="teachers" 
              title="Teacher List" 
              columns={exportColumns} 
            />
            <button onClick={() => handleOpenModal()} className="btn-primary">
              <Plus className="w-4 h-4" />
              Add Teacher
            </button>
          </div>
        </div>

        <DataTable
          data={teachers}
          columns={columns}
          loading={loading}
          searchPlaceholder="Search teachers..."
          actions={(teacher) => (
            <div className="flex items-center gap-1">
              <button
                onClick={() => {
                  setViewingTeacher(teacher);
                  setIsViewModalOpen(true);
                }}
                className="p-2 hover:bg-secondary rounded-lg transition-colors"
                title="View Details"
              >
                <Eye className="w-4 h-4 text-muted-foreground" />
              </button>
              <button
                onClick={() => handleOpenModal(teacher)}
                className="p-2 hover:bg-secondary rounded-lg transition-colors"
                title="Edit Teacher"
              >
                <Edit2 className="w-4 h-4 text-primary" />
              </button>
              <button
                onClick={() => {
                  setResetPasswordTeacher(teacher);
                  setNewPassword('');
                  setIsResetPasswordModalOpen(true);
                }}
                className="p-2 hover:bg-secondary rounded-lg transition-colors"
                title="Reset Password"
              >
                <Key className="w-4 h-4 text-amber-500" />
              </button>
              <button
                onClick={() => handleToggleStatus(teacher)}
                className="p-2 hover:bg-secondary rounded-lg transition-colors"
                title={teacher.status === 'Active' ? 'Deactivate Login' : 'Activate Login'}
              >
                {teacher.status === 'Active' ? (
                  <ShieldOff className="w-4 h-4 text-orange-500" />
                ) : (
                  <Shield className="w-4 h-4 text-green-500" />
                )}
              </button>
              <button
                onClick={() => {
                  setDeletingTeacher(teacher);
                  setIsDeleteDialogOpen(true);
                }}
                className="p-2 hover:bg-secondary rounded-lg transition-colors"
                title="Delete Teacher"
              >
                <Trash2 className="w-4 h-4 text-destructive" />
              </button>
            </div>
          )}
        />

        {/* Add/Edit Modal */}
        <Modal
          isOpen={isModalOpen}
          onClose={handleCloseModal}
          title={editingTeacher ? 'Edit Teacher' : 'Add New Teacher'}
          size="lg"
        >
          <form onSubmit={handleSubmit} className="space-y-4 max-h-[70vh] overflow-y-auto pr-2">
            <div className="flex justify-center mb-4">
              <ImageUpload
                value={formData.photo}
                onChange={(url) => setFormData({ ...formData, photo: url })}
                placeholder="Upload Photo"
              />
            </div>

            {/* Login Credentials Section */}
            <div className="bg-primary/5 border border-primary/20 rounded-xl p-4 space-y-4">
              <h3 className="text-sm font-semibold text-primary flex items-center gap-2">
                <Key className="w-4 h-4" />
                Login Credentials
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="form-group">
                  <label className="form-label">Username *</label>
                  <input
                    type="text"
                    value={formData.username}
                    onChange={(e) => {
                      setFormData({ ...formData, username: e.target.value });
                      setUsernameError('');
                    }}
                    onBlur={() => validateUsername(formData.username)}
                    className={`form-input ${usernameError ? 'border-destructive' : ''}`}
                    placeholder="Unique login username"
                    required
                  />
                  {usernameError && (
                    <p className="text-xs text-destructive mt-1">{usernameError}</p>
                  )}
                </div>

                <div className="form-group">
                  <label className="form-label">
                    Password {!editingTeacher && '*'}
                  </label>
                  <input
                    type="password"
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                    className="form-input"
                    placeholder={editingTeacher ? 'Leave blank to keep existing' : 'Login password'}
                    required={!editingTeacher}
                    minLength={6}
                  />
                  {!editingTeacher && (
                    <p className="text-xs text-muted-foreground mt-1">Min 6 characters</p>
                  )}
                </div>

                <div className="form-group">
                  <label className="form-label">Login Status</label>
                  <select
                    value={formData.status}
                    onChange={(e) => setFormData({ ...formData, status: e.target.value as 'Active' | 'Inactive' })}
                    className="form-select"
                  >
                    <option value="Active">Active (Can Login)</option>
                    <option value="Inactive">Inactive (Login Blocked)</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="form-group">
                <label className="form-label">Teacher ID</label>
                <input type="text" value={formData.teacherId} className="form-input bg-secondary" readOnly />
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
                <label className="form-label">Qualification</label>
                <input
                  type="text"
                  value={formData.qualification}
                  onChange={(e) => setFormData({ ...formData, qualification: e.target.value })}
                  className="form-input"
                  placeholder="e.g., M.Sc., B.Ed."
                />
              </div>

              <div className="form-group">
                <label className="form-label">Experience</label>
                <input
                  type="text"
                  value={formData.experience}
                  onChange={(e) => setFormData({ ...formData, experience: e.target.value })}
                  className="form-input"
                  placeholder="e.g., 5 years"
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

              {/* Assigned Classes */}
              <div className="form-group md:col-span-2">
                <label className="form-label">Assigned Classes</label>
                <div className="flex flex-wrap gap-2 p-3 border border-border rounded-lg bg-secondary/50">
                  {classes.length === 0 ? (
                    <p className="text-sm text-muted-foreground">No classes available.</p>
                  ) : (
                    classes.map((cls) => (
                      <label
                        key={cls.id}
                        className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full cursor-pointer transition-colors ${
                          formData.assignedClasses.includes(cls.id)
                            ? 'bg-blue-500 text-white'
                            : 'bg-secondary hover:bg-secondary/80'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={formData.assignedClasses.includes(cls.id)}
                          onChange={() => handleClassToggle(cls.id)}
                          className="hidden"
                        />
                        <span className="text-sm">{cls.name}</span>
                      </label>
                    ))
                  )}
                </div>
              </div>

              {/* Subjects */}
              <div className="form-group md:col-span-2">
                <label className="form-label">Teaching Subjects</label>
                <div className="flex flex-wrap gap-2 p-3 border border-border rounded-lg bg-secondary/50">
                  {subjects.length === 0 ? (
                    <p className="text-sm text-muted-foreground">No subjects available. Add subjects first.</p>
                  ) : (
                    subjects.map((subject) => (
                      <label
                        key={subject.id}
                        className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full cursor-pointer transition-colors ${
                          formData.subjects.includes(subject.id)
                            ? 'bg-primary text-primary-foreground'
                            : 'bg-secondary hover:bg-secondary/80'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={formData.subjects.includes(subject.id)}
                          onChange={() => handleSubjectToggle(subject.id)}
                          className="hidden"
                        />
                        <span className="text-sm">{subject.name}</span>
                      </label>
                    ))
                  )}
                </div>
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

            <div className="flex justify-end gap-3 pt-4 border-t border-border sticky bottom-0 bg-card">
              <button type="button" onClick={handleCloseModal} className="btn-outline">
                Cancel
              </button>
              <button type="submit" className="btn-primary" disabled={saving}>
                {saving ? 'Saving...' : editingTeacher ? 'Update Teacher' : 'Add Teacher'}
              </button>
            </div>
          </form>
        </Modal>

        {/* View Modal */}
        <Modal
          isOpen={isViewModalOpen}
          onClose={() => setIsViewModalOpen(false)}
          title="Teacher Details"
          size="lg"
        >
          {viewingTeacher && (
            <div className="space-y-6">
              <div className="flex items-center gap-4">
                <div className="w-20 h-20 rounded-full bg-secondary overflow-hidden">
                  {viewingTeacher.photo ? (
                    <img src={viewingTeacher.photo} alt={viewingTeacher.name} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-2xl font-bold text-muted-foreground">
                      {viewingTeacher.name.charAt(0).toUpperCase()}
                    </div>
                  )}
                </div>
                <div>
                  <h3 className="text-xl font-semibold text-foreground">{viewingTeacher.name}</h3>
                  <p className="text-muted-foreground">{viewingTeacher.teacherId}</p>
                  <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium mt-2 ${
                    viewingTeacher.status === 'Active' 
                      ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' 
                      : 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'
                  }`}>
                    {viewingTeacher.status === 'Active' ? <Shield className="w-3 h-3" /> : <ShieldOff className="w-3 h-3" />}
                    Login {viewingTeacher.status || 'Active'}
                  </span>
                </div>
              </div>

              {/* Login Info */}
              <div className="bg-primary/5 border border-primary/20 rounded-xl p-4">
                <h4 className="text-sm font-semibold text-primary mb-3 flex items-center gap-2">
                  <Key className="w-4 h-4" />
                  Login Credentials
                </h4>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-sm text-muted-foreground">Username</p>
                    <p className="font-medium font-mono">{viewingTeacher.username || '-'}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Password</p>
                    <p className="font-medium font-mono">••••••••</p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-muted-foreground">Gender</p>
                  <p className="font-medium">{viewingTeacher.gender || '-'}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Qualification</p>
                  <p className="font-medium">{viewingTeacher.qualification || '-'}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Experience</p>
                  <p className="font-medium">{viewingTeacher.experience || '-'}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Joining Date</p>
                  <p className="font-medium">{viewingTeacher.joiningDate ? formatDate(viewingTeacher.joiningDate) : '-'}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Phone</p>
                  <p className="font-medium">{viewingTeacher.phone || '-'}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Email</p>
                  <p className="font-medium">{viewingTeacher.email || '-'}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Salary</p>
                  <p className="font-medium">{formatCurrency(viewingTeacher.salary || 0)}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Subjects</p>
                  <p className="font-medium">{getSubjectNames(viewingTeacher.subjects)}</p>
                </div>
                <div className="col-span-2">
                  <p className="text-sm text-muted-foreground">Assigned Classes</p>
                  <p className="font-medium">{getClassNames(viewingTeacher.assignedClasses)}</p>
                </div>
                <div className="col-span-2">
                  <p className="text-sm text-muted-foreground">Address</p>
                  <p className="font-medium">{viewingTeacher.address || '-'}</p>
                </div>
              </div>
            </div>
          )}
        </Modal>

        {/* Reset Password Modal */}
        <Modal
          isOpen={isResetPasswordModalOpen}
          onClose={() => {
            setIsResetPasswordModalOpen(false);
            setResetPasswordTeacher(null);
            setNewPassword('');
          }}
          title="Reset Teacher Password"
        >
          <div className="space-y-4">
            <div className="flex items-center gap-3 p-3 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg">
              <Key className="w-5 h-5 text-amber-600" />
              <div>
                <p className="font-medium text-amber-800 dark:text-amber-200">
                  Reset password for: {resetPasswordTeacher?.name}
                </p>
                <p className="text-sm text-amber-600 dark:text-amber-400">
                  Username: {resetPasswordTeacher?.username}
                </p>
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">New Password *</label>
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="form-input"
                placeholder="Enter new password"
                minLength={6}
                required
              />
              <p className="text-xs text-muted-foreground mt-1">Minimum 6 characters</p>
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t border-border">
              <button
                type="button"
                onClick={() => {
                  setIsResetPasswordModalOpen(false);
                  setResetPasswordTeacher(null);
                  setNewPassword('');
                }}
                className="btn-outline"
              >
                Cancel
              </button>
              <button onClick={handleResetPassword} className="btn-primary flex items-center gap-2">
                <Key className="w-4 h-4" />
                Reset Password
              </button>
            </div>
          </div>
        </Modal>

        <ConfirmDialog
          isOpen={isDeleteDialogOpen}
          onClose={() => setIsDeleteDialogOpen(false)}
          onConfirm={handleDelete}
          title="Deactivate Teacher"
          message={`Are you sure you want to deactivate "${deletingTeacher?.name}"? Their login will be disabled and they won't appear in active lists.`}
          confirmText="Deactivate"
          type="danger"
        />
      </div>
    </AdminLayout>
  );
};

export default Teachers;
