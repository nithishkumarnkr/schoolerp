import React, { useEffect, useState } from 'react';
import { Plus, Edit2, Trash2, Eye } from 'lucide-react';
import AdminLayout from '@/layouts/AdminLayout';
import DataTable from '@/components/DataTable';
import Modal from '@/components/Modal';
import ConfirmDialog from '@/components/ConfirmDialog';
import ImageUpload from '@/components/ImageUpload';
import ExportButtons from '@/components/ExportButtons';
import { ClassSelect, SectionSelect } from '@/components/ClassSectionSelect';
import { ref, onValue, push, update, remove } from 'firebase/database';
import { database as db } from '@/services/firebase';
import { objectToArray, generateStudentId, generateAdmissionNo, formatDate } from '@/utils/helpers';
import { STUDENT_STATUSES, classRequiresGroup } from '@/hooks/useMasterData';
import toast from 'react-hot-toast';

interface Student {
  id: string;
  studentId: string;
  admissionNo: string;
  name: string;
  gender: string;
  dob: string;
  classId: string;
  className?: string;
  sectionId: string;
  sectionName?: string;
  groupId?: string;
  groupName?: string;
  rollNo: string;
  phone: string;
  email: string;
  address: string;
  parentName: string;
  parentPhone: string;
  bloodGroup: string;
  profilePhoto: string;
  status: string;
  username?: string;
  password?: string;
  createdAt: string;
  isDeleted?: boolean;
}

interface Class {
  id: string;
  name: string;
  capacity: number;
  description: string;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
  updatedBy: string;
  isDeleted: boolean;
}

interface Section {
  id: string;
  name: string;
  classId: string;
  className: string;
  capacity: number;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
  updatedBy: string;
  isDeleted: boolean;
}

const initialFormData = {
  studentId: '',
  admissionNo: '',
  name: '',
  gender: '',
  dob: '',
  classId: '',
  sectionId: '',
  groupId: '',
  rollNo: '',
  phone: '',
  email: '',
  address: '',
  parentName: '',
  parentPhone: '',
  bloodGroup: '',
  profilePhoto: '',
  status: 'active',
  username: '',
  password: '',
};

const Students: React.FC = () => {
  const [students, setStudents] = useState<Student[]>([]);
  const [classes, setClasses] = useState<Class[]>([]);
  const [sections, setSections] = useState<Section[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isViewModalOpen, setIsViewModalOpen] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [viewingStudent, setViewingStudent] = useState<Student | null>(null);
  const [deletingStudent, setDeletingStudent] = useState<Student | null>(null);
  const [formData, setFormData] = useState(initialFormData);
  const [saving, setSaving] = useState(false);
  const [filterClassId, setFilterClassId] = useState('');
  const [filterSectionId, setFilterSectionId] = useState('');

  useEffect(() => {
    // Fetch students
    const studentsRef = ref(db, 'students');
    const unsubStudents = onValue(studentsRef, (snapshot) => {
      const data = snapshot.val();
      if (!data) {
        setStudents([]);
        setLoading(false);
        return;
      }
      
      const studentList = objectToArray(data).map((s: any) => ({
        ...s,
        // ✅ normalize OLD + NEW data
        classId: s.classId || s.class || '',
        sectionId: s.sectionId || s.section || '',
        isDeleted: !!s.isDeleted,
      })) as Student[];
      
      console.log('Loaded students:', studentList);
      setStudents(studentList.filter(s => !s.isDeleted));
      setLoading(false);
    }, (error) => {
      console.error('Error loading students:', error);
      setLoading(false);
    });

    // Fetch classes
    const classesRef = ref(db, 'classes');
    const unsubClasses = onValue(classesRef, (snapshot) => {
      const data = snapshot.val();
      if (!data) {
        setClasses([]);
        return;
      }
      const classList = objectToArray(data) as Class[];
      console.log('Loaded classes:', classList);
      setClasses(classList.filter(c => !c.isDeleted));
    });

    // ✅ FIXED: Fetch sections from nested structure
    const sectionsRef = ref(db, 'classes');
    const unsubSections = onValue(sectionsRef, (snapshot) => {
      const data = snapshot.val();
      if (!data) {
        setSections([]);
        return;
      }
      
      // ✅ FLATTEN sections from nested structure classes/{classId}/sections
      const flatSections: Section[] = [];
      
      Object.entries(data).forEach(([classId, classData]: [string, any]) => {
        if (classData.sections) {
          Object.entries(classData.sections).forEach(([sectionId, sectionData]: [string, any]) => {
            flatSections.push({
              id: sectionId,
              name: sectionData.name || '',
              classId: classId, // Use the parent class ID
              className: classData.name || '',
              capacity: sectionData.capacity || 0,
              createdAt: sectionData.createdAt || '',
              updatedAt: sectionData.updatedAt || '',
              createdBy: sectionData.createdBy || '',
              updatedBy: sectionData.updatedBy || '',
              isDeleted: !!sectionData.isDeleted,
            });
          });
        }
      });
      
      console.log('Loaded sections:', flatSections);
      setSections(flatSections.filter(s => !s.isDeleted));
    });

    return () => {
      unsubStudents();
      unsubClasses();
      unsubSections();
    };
  }, []);

  const getClassName = (classId: string) => {
    return classes.find((c) => c.id === classId)?.name || '-';
  };

  const getSectionName = (sectionId: string) => {
    return sections.find((s) => s.id === sectionId)?.name || '-';
  };

  // ✅ FIXED: Filter sections by classId
  const getFilteredSections = () => {
    if (!formData.classId) {
      console.log('No class selected');
      return [];
    }
    
    const filtered = sections.filter((s) => s.classId === formData.classId);
    console.log(`Sections for class ${formData.classId}:`, filtered);
    return filtered;
  };

  const normalizeStudentData = (data: typeof formData) => ({
    studentId: data.studentId || '',
    admissionNo: data.admissionNo || '',
    name: data.name || '',
    gender: data.gender || '',
    dob: data.dob || '',
    classId: data.classId || '',
    className: getClassName(data.classId),
    sectionId: data.sectionId || '',
    sectionName: getSectionName(data.sectionId),
    groupId: data.groupId || '',
    rollNo: data.rollNo || '',
    phone: data.phone || '',
    email: data.email || '',
    address: data.address || '',
    parentName: data.parentName || '',
    parentPhone: data.parentPhone || '',
    bloodGroup: data.bloodGroup || '',
    profilePhoto: data.profilePhoto || '',
    status: data.status || 'active',
    username: data.username || '',
    password: data.password || '',
    isDeleted: false,
  });

  const handleOpenModal = (student?: Student) => {
    if (student) {
      setEditingStudent(student);
      setFormData({
        studentId: student.studentId,
        admissionNo: student.admissionNo,
        name: student.name,
        gender: student.gender,
        dob: student.dob,
        classId: student.classId,
        sectionId: student.sectionId,
        groupId: student.groupId || '',
        rollNo: student.rollNo,
        phone: student.phone,
        email: student.email,
        address: student.address,
        parentName: student.parentName,
        parentPhone: student.parentPhone,
        bloodGroup: student.bloodGroup,
        profilePhoto: student.profilePhoto,
        status: student.status || 'active',
        username: student.username || '',
        password: student.password || '',
      });
    } else {
      setEditingStudent(null);
      const newStudentId = generateStudentId();
      setFormData({
        ...initialFormData,
        studentId: newStudentId,
        admissionNo: generateAdmissionNo(),
        username: newStudentId.toLowerCase(),
        password: 'student123',
      });
    }
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setEditingStudent(null);
    setFormData(initialFormData);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.name.trim()) {
      toast.error('Please enter student name');
      return;
    }
    
    if (!formData.classId) {
      toast.error('Please select a class');
      return;
    }
    
    if (!formData.sectionId) {
      toast.error('Please select a section');
      return;
    }
    
    setSaving(true);
    
    try {
      const studentData = normalizeStudentData(formData);

      // =========================
      // EDIT STUDENT
      // =========================
      if (editingStudent) {
        const studentRef = ref(db, `students/${editingStudent.id}`);
        await update(studentRef, {
          ...studentData,
          updatedAt: new Date().toISOString(),
        });

        // update login user
        if (formData.username && formData.password) {
          const userRef = ref(db, `users/${formData.username}`);
          await update(userRef, {
            password: formData.password,
            status: formData.status,
            updatedAt: new Date().toISOString(),
          });
        }

        toast.success('Student updated successfully');
      }

      // =========================
      // ADD NEW STUDENT
      // =========================
      else {
        const studentsRef = ref(db, 'students');
        const newRef = push(studentsRef);

        // save student
        await update(newRef, {
          id: newRef.key,
          ...studentData,
          createdAt: new Date().toISOString(),
        });

        // save login user
        const userRef = ref(db, `users/${formData.username}`);
        await update(userRef, {
          username: formData.username,
          password: formData.password,
          role: 'student',
          studentId: newRef.key,
          status: 'active',
          createdAt: new Date().toISOString(),
        });

        toast.success('Student added successfully');
      }
      
      handleCloseModal();
    } catch (error) {
      console.error('Save error:', error);
      toast.error('Failed to save student');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deletingStudent) return;
    try {
      const studentRef = ref(db, `students/${deletingStudent.id}`);
      await update(studentRef, { isDeleted: true });
      toast.success('Student deleted successfully');
    } catch (error) {
      toast.error('Failed to delete student');
    } finally {
      setIsDeleteDialogOpen(false);
      setDeletingStudent(null);
    }
  };

  // Filtered students based on class/section
  const filteredStudents = students.filter(s => {
    if (filterClassId && s.classId !== filterClassId) return false;
    if (filterSectionId && s.sectionId !== filterSectionId) return false;
    return true;
  });

  const exportColumns = [
    { header: 'Student ID', dataKey: 'studentId' },
    { header: 'Admission No', dataKey: 'admissionNo' },
    { header: 'Name', dataKey: 'name' },
    { header: 'Gender', dataKey: 'gender' },
    { header: 'DOB', dataKey: 'dob' },
    { header: 'Class', dataKey: 'className' },
    { header: 'Section', dataKey: 'sectionName' },
    { header: 'Roll No', dataKey: 'rollNo' },
    { header: 'Phone', dataKey: 'phone' },
    { header: 'Parent Name', dataKey: 'parentName' },
    { header: 'Parent Phone', dataKey: 'parentPhone' },
  ];

  const exportData = filteredStudents.map(s => ({
    ...s,
    className: getClassName(s.classId),
    sectionName: getSectionName(s.sectionId),
  }));

  const columns = [
    {
      key: 'profilePhoto',
      label: 'Photo',
      render: (student: Student) => (
        <div className="w-10 h-10 rounded-full bg-secondary overflow-hidden">
          {student.profilePhoto ? (
            <img src={student.profilePhoto} alt={student.name} className="w-full h-full object-cover" />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-sm font-medium text-muted-foreground">
              {student.name.charAt(0).toUpperCase()}
            </div>
          )}
        </div>
      ),
    },
    { key: 'studentId', label: 'Student ID', sortable: true },
    { key: 'name', label: 'Name', sortable: true },
    { key: 'gender', label: 'Gender' },
    {
      key: 'classId',
      label: 'Class',
      render: (student: Student) => getClassName(student.classId),
    },
    {
      key: 'sectionId',
      label: 'Section',
      render: (student: Student) => getSectionName(student.sectionId),
    },
    { key: 'rollNo', label: 'Roll No' },
    { key: 'phone', label: 'Phone' },
  ];

  return (
    <AdminLayout>
      <div className="space-y-6 animate-fade-in">
        <div className="page-header">
          <div>
            <h1 className="page-title">Students</h1>
            <p className="page-subtitle">Manage student records and information</p>
          </div>
          <div className="flex gap-3">
            <ExportButtons 
              data={exportData} 
              filename="students" 
              title="Student List" 
              columns={exportColumns} 
            />
            <button onClick={() => handleOpenModal()} className="btn-primary">
              <Plus className="w-4 h-4" />
              Add Student
            </button>
          </div>
        </div>

        {/* Filters */}
        <div className="bg-card border border-border rounded-xl p-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="form-group">
              <label className="form-label">Filter by Class</label>
              <ClassSelect
                value={filterClassId}
                onChange={(v) => { setFilterClassId(v); setFilterSectionId(''); }}
                showAll
              />
            </div>
            <div className="form-group">
              <label className="form-label">Filter by Section</label>
              <SectionSelect
                classId={filterClassId}
                value={filterSectionId}
                onChange={setFilterSectionId}
                showAll
              />
            </div>
            <div className="form-group flex items-end">
              <button
                onClick={() => { setFilterClassId(''); setFilterSectionId(''); }}
                className="btn-outline w-full"
              >
                Clear Filters
              </button>
            </div>
          </div>
        </div>

        <DataTable
          data={filteredStudents}
          columns={columns}
          loading={loading}
          searchPlaceholder="Search students..."
          actions={(student) => (
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  setViewingStudent(student);
                  setIsViewModalOpen(true);
                }}
                className="p-2 hover:bg-secondary rounded-lg transition-colors"
                title="View"
              >
                <Eye className="w-4 h-4 text-muted-foreground" />
              </button>
              <button
                onClick={() => handleOpenModal(student)}
                className="p-2 hover:bg-secondary rounded-lg transition-colors"
                title="Edit"
              >
                <Edit2 className="w-4 h-4 text-primary" />
              </button>
              <button
                onClick={() => {
                  setDeletingStudent(student);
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

        {/* Add/Edit Modal */}
        <Modal
          isOpen={isModalOpen}
          onClose={handleCloseModal}
          title={editingStudent ? 'Edit Student' : 'Add New Student'}
          size="lg"
        >
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="flex justify-center mb-4">
              <ImageUpload
                value={formData.profilePhoto}
                onChange={(url) => setFormData({ ...formData, profilePhoto: url })}
                placeholder="Upload Photo"
              />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="form-group">
                <label className="form-label">Student ID</label>
                <input
                  type="text"
                  value={formData.studentId}
                  className="form-input bg-secondary"
                  readOnly
                />
              </div>
              <div className="form-group">
                <label className="form-label">Admission No</label>
                <input
                  type="text"
                  value={formData.admissionNo}
                  className="form-input bg-secondary"
                  readOnly
                />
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
                <label className="form-label">Date of Birth</label>
                <input
                  type="date"
                  value={formData.dob}
                  onChange={(e) => setFormData({ ...formData, dob: e.target.value })}
                  className="form-input"
                />
              </div>
              <div className="form-group">
                <label className="form-label">Blood Group</label>
                <select
                  value={formData.bloodGroup}
                  onChange={(e) => setFormData({ ...formData, bloodGroup: e.target.value })}
                  className="form-select"
                >
                  <option value="">Select Blood Group</option>
                  <option value="A+">A+</option>
                  <option value="A-">A-</option>
                  <option value="B+">B+</option>
                  <option value="B-">B-</option>
                  <option value="AB+">AB+</option>
                  <option value="AB-">AB-</option>
                  <option value="O+">O+</option>
                  <option value="O-">O-</option>
                </select>
              </div>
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
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Section *</label>
                <select
                  value={formData.sectionId}
                  onChange={(e) => setFormData({ ...formData, sectionId: e.target.value })}
                  className="form-select"
                  disabled={!formData.classId}
                  required
                >
                  <option value="">
                    {formData.classId ? 'Select Section' : 'Select Class First'}
                  </option>
                  {getFilteredSections().map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
                <p className="text-xs text-muted-foreground mt-1">
                  {formData.classId 
                    ? `${getFilteredSections().length} sections available`
                    : 'Please select a class first'
                  }
                </p>
              </div>
              <div className="form-group">
                <label className="form-label">Roll No</label>
                <input
                  type="text"
                  value={formData.rollNo}
                  onChange={(e) => setFormData({ ...formData, rollNo: e.target.value })}
                  className="form-input"
                  placeholder="Enter roll number"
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
                <label className="form-label">Parent Name</label>
                <input
                  type="text"
                  value={formData.parentName}
                  onChange={(e) => setFormData({ ...formData, parentName: e.target.value })}
                  className="form-input"
                  placeholder="Enter parent name"
                />
              </div>
              <div className="form-group">
                <label className="form-label">Parent Phone</label>
                <input
                  type="tel"
                  value={formData.parentPhone}
                  onChange={(e) => setFormData({ ...formData, parentPhone: e.target.value })}
                  className="form-input"
                  placeholder="Enter parent phone"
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

              {/* Login Credentials Section */}
              <div className="md:col-span-2 pt-4 border-t border-border">
                <h3 className="text-sm font-semibold text-foreground mb-3">Login Credentials</h3>
              </div>
              <div className="form-group">
                <label className="form-label">Username *</label>
                <input
                  type="text"
                  value={formData.username}
                  onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                  className="form-input"
                  placeholder="Enter username"
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label">Password *</label>
                <input
                  type="text"
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  className="form-input"
                  placeholder="Enter password"
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label">Status</label>
                <select
                  value={formData.status}
                  onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                  className="form-select"
                >
                  {STUDENT_STATUSES.map((status) => (
                    <option key={status.value} value={status.value}>
                      {status.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-3 pt-4 border-t border-border">
              <button type="button" onClick={handleCloseModal} className="btn-outline">
                Cancel
              </button>
              <button type="submit" className="btn-primary" disabled={saving}>
                {saving ? 'Saving...' : editingStudent ? 'Update' : 'Add Student'}
              </button>
            </div>
          </form>
        </Modal>

        {/* View Modal */}
        <Modal
          isOpen={isViewModalOpen}
          onClose={() => setIsViewModalOpen(false)}
          title="Student Details"
          size="lg"
        >
          {viewingStudent && (
            <div className="space-y-6">
              <div className="flex items-center gap-4">
                <div className="w-20 h-20 rounded-full bg-secondary overflow-hidden">
                  {viewingStudent.profilePhoto ? (
                    <img
                      src={viewingStudent.profilePhoto}
                      alt={viewingStudent.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-2xl font-bold text-muted-foreground">
                      {viewingStudent.name.charAt(0).toUpperCase()}
                    </div>
                  )}
                </div>
                <div>
                  <h3 className="text-xl font-semibold text-foreground">{viewingStudent.name}</h3>
                  <p className="text-muted-foreground">{viewingStudent.studentId}</p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-muted-foreground">Admission No</p>
                  <p className="font-medium">{viewingStudent.admissionNo}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Gender</p>
                  <p className="font-medium">{viewingStudent.gender || '-'}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Date of Birth</p>
                  <p className="font-medium">{viewingStudent.dob ? formatDate(viewingStudent.dob) : '-'}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Blood Group</p>
                  <p className="font-medium">{viewingStudent.bloodGroup || '-'}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Class</p>
                  <p className="font-medium">{getClassName(viewingStudent.classId)}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Section</p>
                  <p className="font-medium">{getSectionName(viewingStudent.sectionId)}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Roll No</p>
                  <p className="font-medium">{viewingStudent.rollNo || '-'}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Phone</p>
                  <p className="font-medium">{viewingStudent.phone || '-'}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Email</p>
                  <p className="font-medium">{viewingStudent.email || '-'}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Parent Name</p>
                  <p className="font-medium">{viewingStudent.parentName || '-'}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Parent Phone</p>
                  <p className="font-medium">{viewingStudent.parentPhone || '-'}</p>
                </div>
                <div className="col-span-2">
                  <p className="text-sm text-muted-foreground">Address</p>
                  <p className="font-medium">{viewingStudent.address || '-'}</p>
                </div>
              </div>
            </div>
            )}
    </Modal>

    {/* Delete Confirmation */}
    <ConfirmDialog
      isOpen={isDeleteDialogOpen}
      onClose={() => setIsDeleteDialogOpen(false)}
      onConfirm={handleDelete}
      title="Delete Student"
      message={`Are you sure you want to delete "${deletingStudent?.name}"? This action cannot be undone.`}
      confirmText="Delete"
      type="danger"
    />
  </div>
</AdminLayout>
  );
};