import React, { useEffect, useState } from 'react';
import { Plus, Edit2, Trash2 } from 'lucide-react';
import AdminLayout from '@/layouts/AdminLayout';
import DataTable from '@/components/DataTable';
import Modal from '@/components/Modal';
import ConfirmDialog from '@/components/ConfirmDialog';
import { dbOnValue, dbPush, dbUpdate, dbRemove } from '@/services/firebase';
import { objectToArray } from '@/utils/helpers';
import toast from 'react-hot-toast';

interface TimetableEntry { id: string; classId: string; sectionId: string; day: string; period: number; subjectId: string; teacherId: string; startTime: string; endTime: string; }

const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const periods = [1, 2, 3, 4, 5, 6, 7, 8];

const Timetable: React.FC = () => {
  const [timetable, setTimetable] = useState<TimetableEntry[]>([]);
  const [classes, setClasses] = useState<any[]>([]);
  const [sections, setSections] = useState<any[]>([]);
  const [subjects, setSubjects] = useState<any[]>([]);
  const [teachers, setTeachers] = useState<any[]>([]);
  const [selectedClass, setSelectedClass] = useState('');
  const [selectedSection, setSelectedSection] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<TimetableEntry | null>(null);
  const [formData, setFormData] = useState({ day: 'Monday', period: 1, subjectId: '', teacherId: '', startTime: '09:00', endTime: '09:45' });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    dbOnValue('timetable', (data) => setTimetable(objectToArray(data)));
    dbOnValue('classes', (data) => setClasses(objectToArray(data)));
    dbOnValue('sections', (data) => setSections(objectToArray(data)));
    dbOnValue('subjects', (data) => setSubjects(objectToArray(data)));
    dbOnValue('teachers', (data) => setTeachers(objectToArray(data)));
  }, []);

  const filteredTimetable = timetable.filter(t => (!selectedClass || t.classId === selectedClass) && (!selectedSection || t.sectionId === selectedSection));
  const getSubjectName = (id: string) => subjects.find(s => s.id === id)?.name || '-';
  const getTeacherName = (id: string) => teachers.find(t => t.id === id)?.name || '-';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const data = { ...formData, classId: selectedClass, sectionId: selectedSection };
      if (editingEntry) { await dbUpdate(`timetable/${editingEntry.id}`, data); toast.success('Updated'); }
      else { await dbPush('timetable', { ...data, createdAt: new Date().toISOString() }); toast.success('Added'); }
      setIsModalOpen(false);
    } catch { toast.error('Failed'); }
    finally { setSaving(false); }
  };

  return (
    <AdminLayout>
      <div className="space-y-6 animate-fade-in">
        <div className="page-header">
          <div><h1 className="page-title">Timetable</h1><p className="page-subtitle">Manage class schedules</p></div>
          <button onClick={() => setIsModalOpen(true)} className="btn-primary" disabled={!selectedClass}><Plus className="w-4 h-4" />Add Period</button>
        </div>
        <div className="content-card">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
            <div className="form-group"><label className="form-label">Class</label>
              <select value={selectedClass} onChange={(e) => { setSelectedClass(e.target.value); setSelectedSection(''); }} className="form-select">
                <option value="">Select Class</option>{classes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div className="form-group"><label className="form-label">Section</label>
              <select value={selectedSection} onChange={(e) => setSelectedSection(e.target.value)} className="form-select" disabled={!selectedClass}>
                <option value="">Select Section</option>{sections.filter(s => s.classId === selectedClass).map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse">
              <thead><tr><th className="border border-border p-2 bg-secondary">Day/Period</th>{periods.map(p => <th key={p} className="border border-border p-2 bg-secondary">Period {p}</th>)}</tr></thead>
              <tbody>
                {days.map(day => (
                  <tr key={day}>
                    <td className="border border-border p-2 font-medium bg-secondary">{day}</td>
                    {periods.map(period => {
                      const entry = filteredTimetable.find(t => t.day === day && t.period === period);
                      return <td key={period} className="border border-border p-2 text-center text-sm">{entry ? (<div><p className="font-medium">{getSubjectName(entry.subjectId)}</p><p className="text-muted-foreground text-xs">{getTeacherName(entry.teacherId)}</p></div>) : '-'}</td>;
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title="Add Period" size="md">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="form-group"><label className="form-label">Day</label><select value={formData.day} onChange={(e) => setFormData({...formData, day: e.target.value})} className="form-select">{days.map(d => <option key={d} value={d}>{d}</option>)}</select></div>
              <div className="form-group"><label className="form-label">Period</label><select value={formData.period} onChange={(e) => setFormData({...formData, period: Number(e.target.value)})} className="form-select">{periods.map(p => <option key={p} value={p}>Period {p}</option>)}</select></div>
              <div className="form-group"><label className="form-label">Subject</label><select value={formData.subjectId} onChange={(e) => setFormData({...formData, subjectId: e.target.value})} className="form-select"><option value="">Select</option>{subjects.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></div>
              <div className="form-group"><label className="form-label">Teacher</label><select value={formData.teacherId} onChange={(e) => setFormData({...formData, teacherId: e.target.value})} className="form-select"><option value="">Select</option>{teachers.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</select></div>
              <div className="form-group"><label className="form-label">Start Time</label><input type="time" value={formData.startTime} onChange={(e) => setFormData({...formData, startTime: e.target.value})} className="form-input" /></div>
              <div className="form-group"><label className="form-label">End Time</label><input type="time" value={formData.endTime} onChange={(e) => setFormData({...formData, endTime: e.target.value})} className="form-input" /></div>
            </div>
            <div className="flex justify-end gap-3 pt-4 border-t"><button type="button" onClick={() => setIsModalOpen(false)} className="btn-outline">Cancel</button><button type="submit" className="btn-primary" disabled={saving}>{saving ? 'Saving...' : 'Add'}</button></div>
          </form>
        </Modal>
      </div>
    </AdminLayout>
  );
};

export default Timetable;
