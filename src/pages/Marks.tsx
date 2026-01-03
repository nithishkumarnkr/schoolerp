import React, { useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import AdminLayout from '@/layouts/AdminLayout';
import { dbOnValue, dbPush, dbUpdate } from '@/services/firebase';
import { objectToArray, getGrade } from '@/utils/helpers';
import toast from 'react-hot-toast';

const Marks: React.FC = () => {
  const [students, setStudents] = useState<any[]>([]);
  const [exams, setExams] = useState<any[]>([]);
  const [subjects, setSubjects] = useState<any[]>([]);
  const [classes, setClasses] = useState<any[]>([]);
  const [marks, setMarks] = useState<any[]>([]);
  const [selectedExam, setSelectedExam] = useState('');
  const [selectedClass, setSelectedClass] = useState('');
  const [selectedSubject, setSelectedSubject] = useState('');
  const [marksData, setMarksData] = useState<Record<string, number>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    dbOnValue('students', (data) => setStudents(objectToArray(data)));
    dbOnValue('exams', (data) => setExams(objectToArray(data)));
    dbOnValue('subjects', (data) => setSubjects(objectToArray(data)));
    dbOnValue('classes', (data) => setClasses(objectToArray(data)));
    dbOnValue('marks', (data) => setMarks(objectToArray(data)));
  }, []);

  const filteredStudents = students.filter(s => !selectedClass || s.classId === selectedClass);

  useEffect(() => {
    const existingMarks: Record<string, number> = {};
    marks.filter(m => m.examId === selectedExam && m.subjectId === selectedSubject)
      .forEach(m => { existingMarks[m.studentId] = m.marks; });
    setMarksData(existingMarks);
  }, [selectedExam, selectedSubject, marks]);

  const handleMarksChange = (studentId: string, value: number) => {
    setMarksData(prev => ({ ...prev, [studentId]: Math.min(100, Math.max(0, value)) }));
  };

  const handleSave = async () => {
    if (!selectedExam || !selectedSubject) { toast.error('Select exam and subject'); return; }
    setSaving(true);
    try {
      for (const [studentId, marksValue] of Object.entries(marksData)) {
        const existing = marks.find(m => m.examId === selectedExam && m.subjectId === selectedSubject && m.studentId === studentId);
        const data = { examId: selectedExam, subjectId: selectedSubject, studentId, marks: marksValue, grade: getGrade(marksValue), updatedAt: new Date().toISOString() };
        if (existing) { await dbUpdate(`marks/${existing.id}`, data); }
        else { await dbPush('marks', { ...data, createdAt: new Date().toISOString() }); }
      }
      toast.success('Marks saved');
    } catch { toast.error('Failed'); }
    finally { setSaving(false); }
  };

  return (
    <AdminLayout>
      <div className="space-y-6 animate-fade-in">
        <div className="page-header"><div><h1 className="page-title">Marks & Results</h1><p className="page-subtitle">Enter and manage student marks</p></div></div>
        <div className="content-card">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
            <div className="form-group"><label className="form-label">Exam</label><select value={selectedExam} onChange={(e) => setSelectedExam(e.target.value)} className="form-select"><option value="">Select Exam</option>{exams.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}</select></div>
            <div className="form-group"><label className="form-label">Class</label><select value={selectedClass} onChange={(e) => setSelectedClass(e.target.value)} className="form-select"><option value="">All Classes</option>{classes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
            <div className="form-group"><label className="form-label">Subject</label><select value={selectedSubject} onChange={(e) => setSelectedSubject(e.target.value)} className="form-select"><option value="">Select Subject</option>{subjects.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></div>
            <div className="form-group flex items-end"><button onClick={handleSave} className="btn-primary w-full" disabled={saving || !selectedExam || !selectedSubject}><Save className="w-4 h-4" />{saving ? 'Saving...' : 'Save Marks'}</button></div>
          </div>
          <div className="data-table">
            <table className="w-full">
              <thead><tr><th>Student</th><th>Marks (out of 100)</th><th>Grade</th></tr></thead>
              <tbody>
                {filteredStudents.length === 0 ? <tr><td colSpan={3} className="text-center py-8 text-muted-foreground">Select filters</td></tr> :
                  filteredStudents.map(student => (
                    <tr key={student.id}>
                      <td className="font-medium">{student.name}</td>
                      <td><input type="number" value={marksData[student.id] || ''} onChange={(e) => handleMarksChange(student.id, Number(e.target.value))} className="form-input w-24" min={0} max={100} placeholder="0" /></td>
                      <td><span className={`badge ${marksData[student.id] >= 60 ? 'badge-success' : marksData[student.id] >= 40 ? 'badge-warning' : 'badge-destructive'}`}>{marksData[student.id] ? getGrade(marksData[student.id]) : '-'}</span></td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AdminLayout>
  );
};

export default Marks;
