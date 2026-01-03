import React, { useEffect, useState } from 'react';
import { FileText, Download } from 'lucide-react';
import AdminLayout from '@/layouts/AdminLayout';
import { dbOnValue } from '@/services/firebase';
import { objectToArray, formatDate, getCurrentAcademicYear } from '@/utils/helpers';
import toast from 'react-hot-toast';

const Certificates: React.FC = () => {
  const [students, setStudents] = useState<any[]>([]);
  const [classes, setClasses] = useState<any[]>([]);
  const [selectedStudent, setSelectedStudent] = useState('');
  const [certificateType, setCertificateType] = useState('bonafide');

  useEffect(() => {
    dbOnValue('students', (data) => setStudents(objectToArray(data)));
    dbOnValue('classes', (data) => setClasses(objectToArray(data)));
  }, []);

  const student = students.find(s => s.id === selectedStudent);
  const getClassName = (id: string) => classes.find(c => c.id === id)?.name || '-';

  const generateCertificate = () => {
    if (!student) { toast.error('Select a student'); return; }
    
    const content = certificateType === 'bonafide' 
      ? `BONAFIDE CERTIFICATE\n\nThis is to certify that ${student.name} (Admission No: ${student.admissionNo}) is a bonafide student of our institution, studying in ${getClassName(student.classId)} for the academic year ${getCurrentAcademicYear()}.\n\nThis certificate is issued for the purpose of ${student.name}'s request.\n\nDate: ${formatDate(new Date())}`
      : `TRANSFER CERTIFICATE\n\nThis is to certify that ${student.name} (Admission No: ${student.admissionNo}) was a student of our institution.\n\nClass: ${getClassName(student.classId)}\nDate of Admission: ${student.createdAt ? formatDate(student.createdAt) : '-'}\nDate of Leaving: ${formatDate(new Date())}\n\nConduct: Good\nReason for Leaving: As per request`;
    
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${certificateType}_${student.name.replace(/\s+/g, '_')}.txt`;
    a.click();
    toast.success('Certificate generated');
  };

  return (
    <AdminLayout>
      <div className="space-y-6 animate-fade-in">
        <div className="page-header"><div><h1 className="page-title">Certificates</h1><p className="page-subtitle">Generate student certificates</p></div></div>
        <div className="content-card max-w-2xl">
          <div className="space-y-4">
            <div className="form-group"><label className="form-label">Certificate Type</label>
              <div className="flex gap-4">{[{ value: 'bonafide', label: 'Bonafide Certificate' }, { value: 'transfer', label: 'Transfer Certificate' }].map(t => (
                <label key={t.value} className={`flex-1 p-4 border rounded-lg cursor-pointer transition-all ${certificateType === t.value ? 'border-primary bg-primary/5' : 'border-border'}`}>
                  <input type="radio" name="type" value={t.value} checked={certificateType === t.value} onChange={(e) => setCertificateType(e.target.value)} className="hidden" />
                  <div className="flex items-center gap-3"><FileText className="w-5 h-5 text-primary" /><span className="font-medium">{t.label}</span></div>
                </label>
              ))}</div>
            </div>
            <div className="form-group"><label className="form-label">Select Student</label><select value={selectedStudent} onChange={(e) => setSelectedStudent(e.target.value)} className="form-select"><option value="">Select Student</option>{students.map(s => <option key={s.id} value={s.id}>{s.name} - {s.admissionNo}</option>)}</select></div>
            {student && (
              <div className="p-4 bg-secondary rounded-lg">
                <h4 className="font-medium mb-2">Student Details</h4>
                <div className="grid grid-cols-2 gap-2 text-sm">
                  <p><span className="text-muted-foreground">Name:</span> {student.name}</p>
                  <p><span className="text-muted-foreground">Admission No:</span> {student.admissionNo}</p>
                  <p><span className="text-muted-foreground">Class:</span> {getClassName(student.classId)}</p>
                  <p><span className="text-muted-foreground">Parent:</span> {student.parentName || '-'}</p>
                </div>
              </div>
            )}
            <button onClick={generateCertificate} className="btn-primary w-full"><Download className="w-4 h-4" />Generate Certificate</button>
          </div>
        </div>
      </div>
    </AdminLayout>
  );
};

export default Certificates;
