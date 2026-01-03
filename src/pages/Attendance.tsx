import React, { useEffect, useState } from 'react';
import { Save, Check, X, AlertCircle, Download } from 'lucide-react';
import AdminLayout from '@/layouts/AdminLayout';
import Loader from '@/components/Loader';
import ExportButtons from '@/components/ExportButtons';
import { dbOnValue, dbPush, dbUpdate } from '@/services/firebase';
import { objectToArray, formatDate } from '@/utils/helpers';
import { useAuth } from '@/contexts/AuthContext';
import { useTeacherPermissions } from '@/hooks/usePermissions';
import toast from 'react-hot-toast';

interface Student { 
  id: string; 
  name: string; 
  classId: string; 
  sectionId: string; 
  rollNo: string;
  status: string;
}

interface ClassItem { id: string; name: string; }
interface Section { id: string; name: string; classId: string; }

interface AttendanceRecord { 
  id: string; 
  studentId: string; 
  date: string; 
  status: 'present' | 'absent' | 'leave'; 
  markedBy: string;
  markedAt: string;
  classId: string;
  sectionId: string;
}

interface ClassTeacherAssignment {
  id: string;
  classId: string;
  sectionId: string;
  teacherId: string;
  isActive: boolean;
}

const Attendance: React.FC = () => {
  const { user, isAdmin, isTeacher } = useAuth();
  const { assignedClassSections, loading: permissionsLoading } = useTeacherPermissions();
  
  const [students, setStudents] = useState<Student[]>([]);
  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [sections, setSections] = useState<Section[]>([]);
  const [selectedClass, setSelectedClass] = useState('');
  const [selectedSection, setSelectedSection] = useState('');
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [attendance, setAttendance] = useState<Record<string, 'present' | 'absent' | 'leave'>>({});
  const [existingRecords, setExistingRecords] = useState<AttendanceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [hasPermission, setHasPermission] = useState(true);

  useEffect(() => {
    const unsub1 = dbOnValue('students', (data) => { 
      const allStudents = objectToArray(data) as Student[];
      setStudents(allStudents.filter(s => s.status === 'active'));
      setLoading(false); 
    });
    const unsub2 = dbOnValue('classes', (data) => setClasses(objectToArray(data)));
    const unsub3 = dbOnValue('sections', (data) => setSections(objectToArray(data)));
    
    return () => { unsub1(); unsub2(); unsub3(); };
  }, []);

  // Set default class-section for teachers
  useEffect(() => {
    if (isTeacher && assignedClassSections.length > 0 && !selectedClass) {
      setSelectedClass(assignedClassSections[0].classId);
      setSelectedSection(assignedClassSections[0].sectionId);
    }
  }, [isTeacher, assignedClassSections, selectedClass]);

  // Check permission when class-section changes
  useEffect(() => {
    if (isAdmin) {
      setHasPermission(true);
      return;
    }
    
    if (isTeacher && selectedClass && selectedSection) {
      const permitted = assignedClassSections.some(
        a => a.classId === selectedClass && a.sectionId === selectedSection
      );
      setHasPermission(permitted);
    }
  }, [isAdmin, isTeacher, selectedClass, selectedSection, assignedClassSections]);

  // Fetch existing attendance records
  useEffect(() => {
    if (selectedDate && selectedClass && selectedSection) {
      dbOnValue(`attendance/${selectedDate}`, (data) => {
        const records = objectToArray(data) as AttendanceRecord[];
        const filtered = records.filter(
          r => r.classId === selectedClass && r.sectionId === selectedSection
        );
        setExistingRecords(filtered);
        
        // Populate attendance state
        const attendanceMap: Record<string, 'present' | 'absent' | 'leave'> = {};
        filtered.forEach(r => {
          attendanceMap[r.studentId] = r.status;
        });
        setAttendance(attendanceMap);
      });
    }
  }, [selectedDate, selectedClass, selectedSection]);

  const filteredStudents = students.filter(s => 
    s.classId === selectedClass && s.sectionId === selectedSection
  ).sort((a, b) => (parseInt(a.rollNo) || 0) - (parseInt(b.rollNo) || 0));

  const filteredSections = isTeacher 
    ? sections.filter(s => assignedClassSections.some(a => a.classId === s.classId && a.sectionId === s.id))
    : sections.filter(s => s.classId === selectedClass);

  const availableClasses = isTeacher
    ? classes.filter(c => assignedClassSections.some(a => a.classId === c.id))
    : classes;

  const handleStatusChange = (studentId: string, status: 'present' | 'absent' | 'leave') => {
    if (!hasPermission) {
      toast.error('You do not have permission to mark attendance for this class');
      return;
    }
    setAttendance(prev => ({ ...prev, [studentId]: status }));
  };

  const handleSave = async () => {
    if (!hasPermission) {
      toast.error('You do not have permission to mark attendance for this class');
      return;
    }

    if (!selectedClass || !selectedSection) {
      toast.error('Please select class and section');
      return;
    }

    setSaving(true);
    try {
      for (const [studentId, status] of Object.entries(attendance)) {
        const existingRecord = existingRecords.find(r => r.studentId === studentId);
        
        const attendanceData = {
          studentId,
          date: selectedDate,
          status,
          classId: selectedClass,
          sectionId: selectedSection,
          markedBy: user?.id || '',
          markedAt: new Date().toISOString(),
        };

        if (existingRecord) {
          await dbUpdate(`attendance/${selectedDate}/${existingRecord.id}`, attendanceData);
        } else {
          await dbPush(`attendance/${selectedDate}`, attendanceData);
        }
      }
      toast.success('Attendance saved successfully');
    } catch (error) { 
      toast.error('Failed to save attendance'); 
    } finally { 
      setSaving(false); 
    }
  };

  const markAllPresent = () => {
    if (!hasPermission) return;
    const newAttendance: Record<string, 'present'> = {};
    filteredStudents.forEach(s => { newAttendance[s.id] = 'present'; });
    setAttendance(newAttendance);
  };

  const getClassName = (classId: string) => classes.find(c => c.id === classId)?.name || '';
  const getSectionName = (sectionId: string) => sections.find(s => s.id === sectionId)?.name || '';

  if (loading || permissionsLoading) {
    return (
      <AdminLayout>
        <Loader text="Loading attendance..." />
      </AdminLayout>
    );
  }

  // Export data
  const exportData = filteredStudents.map(s => ({
    rollNo: s.rollNo || '-',
    name: s.name,
    status: attendance[s.id] || 'Not Marked',
    date: selectedDate,
    class: getClassName(selectedClass),
    section: getSectionName(selectedSection),
  }));

  const exportColumns = [
    { header: 'Roll No', dataKey: 'rollNo' },
    { header: 'Student Name', dataKey: 'name' },
    { header: 'Status', dataKey: 'status' },
    { header: 'Date', dataKey: 'date' },
    { header: 'Class', dataKey: 'class' },
    { header: 'Section', dataKey: 'section' },
  ];

  return (
    <AdminLayout>
      <div className="space-y-6 animate-fade-in">
        <div className="page-header">
          <div>
            <h1 className="page-title">Attendance</h1>
            <p className="page-subtitle">Mark daily attendance for your assigned classes</p>
          </div>
          {selectedClass && selectedSection && (
            <ExportButtons 
              data={exportData} 
              filename={`attendance-${selectedDate}`} 
              title={`Attendance Report - ${formatDate(selectedDate)}`} 
              columns={exportColumns}
            />
          )}
        </div>

        <div className="content-card">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
            <div className="form-group">
              <label className="form-label">Date</label>
              <input 
                type="date" 
                value={selectedDate} 
                onChange={(e) => setSelectedDate(e.target.value)} 
                className="form-input" 
              />
            </div>
            <div className="form-group">
              <label className="form-label">Class</label>
              <select 
                value={selectedClass} 
                onChange={(e) => { 
                  setSelectedClass(e.target.value); 
                  setSelectedSection(''); 
                  setAttendance({});
                }} 
                className="form-select"
              >
                <option value="">Select Class</option>
                {availableClasses.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Section</label>
              <select 
                value={selectedSection} 
                onChange={(e) => {
                  setSelectedSection(e.target.value);
                  setAttendance({});
                }} 
                className="form-select" 
                disabled={!selectedClass}
              >
                <option value="">Select Section</option>
                {filteredSections.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
            <div className="form-group flex items-end gap-2">
              <button 
                onClick={markAllPresent} 
                className="btn-outline flex-1"
                disabled={!hasPermission || !selectedClass || !selectedSection}
              >
                Mark All Present
              </button>
              <button 
                onClick={handleSave} 
                className="btn-primary flex-1" 
                disabled={saving || !hasPermission || !selectedClass || !selectedSection}
              >
                <Save className="w-4 h-4" />
                {saving ? 'Saving...' : 'Save'}
              </button>
            </div>
          </div>

          {!hasPermission && selectedClass && selectedSection && (
            <div className="mb-4 p-4 bg-destructive/10 border border-destructive/20 rounded-lg flex items-center gap-3">
              <AlertCircle className="w-5 h-5 text-destructive" />
              <p className="text-sm text-destructive">
                You are not the class teacher for {getClassName(selectedClass)} - {getSectionName(selectedSection)}. 
                Only the assigned class teacher can mark attendance.
              </p>
            </div>
          )}

          {selectedClass && selectedSection && hasPermission && (
            <div className="data-table">
              <table className="w-full">
                <thead>
                  <tr>
                    <th className="text-left">Roll No</th>
                    <th className="text-left">Student Name</th>
                    <th className="text-center">Present</th>
                    <th className="text-center">Absent</th>
                    <th className="text-center">Leave</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredStudents.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="text-center py-8 text-muted-foreground">
                        No students found in this class-section
                      </td>
                    </tr>
                  ) : (
                    filteredStudents.map(student => (
                      <tr key={student.id}>
                        <td className="font-medium">{student.rollNo || '-'}</td>
                        <td className="font-medium">{student.name}</td>
                        <td className="text-center">
                          <button 
                            onClick={() => handleStatusChange(student.id, 'present')} 
                            className={`p-2 rounded-lg transition-colors ${
                              attendance[student.id] === 'present' 
                                ? 'bg-emerald-500 text-white' 
                                : 'bg-secondary hover:bg-emerald-100'
                            }`}
                          >
                            <Check className="w-4 h-4" />
                          </button>
                        </td>
                        <td className="text-center">
                          <button 
                            onClick={() => handleStatusChange(student.id, 'absent')} 
                            className={`p-2 rounded-lg transition-colors ${
                              attendance[student.id] === 'absent' 
                                ? 'bg-red-500 text-white' 
                                : 'bg-secondary hover:bg-red-100'
                            }`}
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </td>
                        <td className="text-center">
                          <button 
                            onClick={() => handleStatusChange(student.id, 'leave')} 
                            className={`p-2 rounded-lg transition-colors ${
                              attendance[student.id] === 'leave' 
                                ? 'bg-amber-500 text-white' 
                                : 'bg-secondary hover:bg-amber-100'
                            }`}
                          >
                            L
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          {(!selectedClass || !selectedSection) && (
            <div className="text-center py-12 text-muted-foreground">
              Please select a class and section to mark attendance
            </div>
          )}
        </div>
      </div>
    </AdminLayout>
  );
};

export default Attendance;
