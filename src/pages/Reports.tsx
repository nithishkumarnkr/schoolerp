import React, { useEffect, useState } from 'react';
import { Download, FileText, Users, ClipboardCheck, DollarSign, Award } from 'lucide-react';
import AdminLayout from '@/layouts/AdminLayout';
import { dbOnValue } from '@/services/firebase';
import { objectToArray, formatCurrency, downloadCSV } from '@/utils/helpers';
import toast from 'react-hot-toast';

const Reports: React.FC = () => {
  const [students, setStudents] = useState<any[]>([]);
  const [teachers, setTeachers] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [attendance, setAttendance] = useState<any>({});
  const [marks, setMarks] = useState<any[]>([]);
  const [classes, setClasses] = useState<any[]>([]);

  useEffect(() => {
    dbOnValue('students', (data) => setStudents(objectToArray(data)));
    dbOnValue('teachers', (data) => setTeachers(objectToArray(data)));
    dbOnValue('payments', (data) => setPayments(objectToArray(data)));
    dbOnValue('attendance', (data) => setAttendance(data || {}));
    dbOnValue('marks', (data) => setMarks(objectToArray(data)));
    dbOnValue('classes', (data) => setClasses(objectToArray(data)));
  }, []);

  const getClassName = (id: string) => classes.find(c => c.id === id)?.name || '-';

  const reports = [
    { id: 'students', title: 'Student Report', icon: Users, description: 'Complete list of all students', action: () => {
      downloadCSV(students.map(s => ({ Name: s.name, 'Admission No': s.admissionNo, Class: getClassName(s.classId), Phone: s.phone, 'Parent Name': s.parentName, 'Parent Phone': s.parentPhone })), 'student_report');
      toast.success('Downloaded');
    }},
    { id: 'teachers', title: 'Teacher Report', icon: Users, description: 'All teachers with subjects', action: () => {
      downloadCSV(teachers.map(t => ({ Name: t.name, 'Teacher ID': t.teacherId, Phone: t.phone, Email: t.email, Qualification: t.qualification, Salary: t.salary })), 'teacher_report');
      toast.success('Downloaded');
    }},
    { id: 'attendance', title: 'Attendance Report', icon: ClipboardCheck, description: 'Daily attendance summary', action: () => {
      const records: any[] = [];
      Object.entries(attendance).forEach(([date, data]: any) => {
        Object.values(data).forEach((r: any) => { records.push({ Date: date, 'Student ID': r.studentId, Status: r.status }); });
      });
      downloadCSV(records, 'attendance_report');
      toast.success('Downloaded');
    }},
    { id: 'fees', title: 'Fee Collection Report', icon: DollarSign, description: 'All fee payments', action: () => {
      downloadCSV(payments.map(p => ({ 'Receipt No': p.receiptNo, Student: p.studentName, Amount: p.amount, Date: p.date, Method: p.method, 'Fee Type': p.feeType, Status: p.status })), 'fee_report');
      toast.success('Downloaded');
    }},
    { id: 'results', title: 'Exam Results Report', icon: Award, description: 'Student marks and grades', action: () => {
      const studentMap = Object.fromEntries(students.map(s => [s.id, s.name]));
      downloadCSV(marks.map(m => ({ Student: studentMap[m.studentId] || m.studentId, Marks: m.marks, Grade: m.grade })), 'results_report');
      toast.success('Downloaded');
    }},
  ];

  return (
    <AdminLayout>
      <div className="space-y-6 animate-fade-in">
        <div className="page-header"><div><h1 className="page-title">Reports</h1><p className="page-subtitle">Generate and export reports</p></div></div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {reports.map(report => (
            <div key={report.id} className="content-card hover:shadow-md transition-shadow">
              <div className="flex items-start gap-4">
                <div className="p-3 bg-primary/10 rounded-lg"><report.icon className="w-6 h-6 text-primary" /></div>
                <div className="flex-1">
                  <h3 className="font-semibold text-foreground">{report.title}</h3>
                  <p className="text-sm text-muted-foreground mt-1">{report.description}</p>
                  <button onClick={report.action} className="btn-sm btn-primary mt-3"><Download className="w-4 h-4" />Export CSV</button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </AdminLayout>
  );
};

export default Reports;
