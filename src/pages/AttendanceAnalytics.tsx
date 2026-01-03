// Teacher Attendance Analytics - Monthly analytics with graphs
import React, { useEffect, useState } from 'react';
import {
  TrendingUp, Users, CheckCircle, XCircle, Calendar, Filter, Download
} from 'lucide-react';
import AdminLayout from '@/layouts/AdminLayout';
import Loader from '@/components/Loader';
import { ClassSelect, SectionSelect } from '@/components/ClassSectionSelect';
import { useAuth } from '@/contexts/AuthContext';
import { dbOnValue } from '@/services/firebase';
import { objectToArray } from '@/utils/helpers';
import { getTeacherAssignments } from '@/services/permissions';
import {
  PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend,
  LineChart, Line, XAxis, YAxis, CartesianGrid
} from 'recharts';

interface Student {
  id: string;
  name: string;
  classId: string;
  sectionId: string;
}

interface AttendanceRecord {
  studentId: string;
  status: 'present' | 'absent' | 'leave';
  date: string;
  classId: string;
  sectionId: string;
}

const AttendanceAnalytics: React.FC = () => {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const [loading, setLoading] = useState(true);
  const [assignments, setAssignments] = useState<{ classId: string; sectionId: string }[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [classes, setClasses] = useState<any[]>([]);
  const [sections, setSections] = useState<any[]>([]);
  
  // Filters
  const [selectedClassId, setSelectedClassId] = useState('');
  const [selectedSectionId, setSelectedSectionId] = useState('');
  const [dateRange, setDateRange] = useState({
    start: new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0],
    end: new Date().toISOString().split('T')[0],
  });

  useEffect(() => {
    if (!user?.id) return;

    if (!isAdmin) {
      getTeacherAssignments(user.id).then((a) => {
        setAssignments(a);
        if (a.length > 0) {
          setSelectedClassId(a[0].classId);
          setSelectedSectionId(a[0].sectionId);
        }
      });
    }

    const unsubs = [
      dbOnValue('students', (data) => setStudents(objectToArray(data) as Student[])),
      dbOnValue('classes', (data) => setClasses(objectToArray(data))),
      dbOnValue('sections', (data) => setSections(objectToArray(data))),
      dbOnValue('attendance', (data) => {
        const records: AttendanceRecord[] = [];
        if (data) {
          Object.entries(data).forEach(([date, dateData]: [string, any]) => {
            if (typeof dateData === 'object') {
              Object.values(dateData).forEach((rec: any) => {
                records.push({ ...rec, date });
              });
            }
          });
        }
        setAttendance(records);
        setLoading(false);
      }),
    ];

    return () => unsubs.forEach(u => u());
  }, [user?.id, isAdmin]);

  const getClassName = (classId: string) => classes.find(c => c.id === classId)?.name || '';
  const getSectionName = (sectionId: string) => sections.find(s => s.id === sectionId)?.name || '';

  // Filter attendance based on selection and date range
  const filteredAttendance = attendance.filter(a => {
    const inDateRange = a.date >= dateRange.start && a.date <= dateRange.end;
    
    if (isAdmin) {
      if (selectedClassId && a.classId !== selectedClassId) return false;
      if (selectedSectionId && a.sectionId !== selectedSectionId) return false;
      return inDateRange;
    } else {
      // Teacher can only see assigned classes
      const hasAccess = assignments.some(
        ass => ass.classId === a.classId && ass.sectionId === a.sectionId
      );
      if (selectedClassId && a.classId !== selectedClassId) return false;
      if (selectedSectionId && a.sectionId !== selectedSectionId) return false;
      return hasAccess && inDateRange;
    }
  });

  // Filter students
  const filteredStudents = students.filter(s => {
    if (selectedClassId && s.classId !== selectedClassId) return false;
    if (selectedSectionId && s.sectionId !== selectedSectionId) return false;
    
    if (!isAdmin) {
      return assignments.some(a => a.classId === s.classId && a.sectionId === s.sectionId);
    }
    return true;
  });

  // Calculate stats
  const totalPresent = filteredAttendance.filter(a => a.status === 'present').length;
  const totalAbsent = filteredAttendance.filter(a => a.status === 'absent').length;
  const totalLeave = filteredAttendance.filter(a => a.status === 'leave').length;
  const totalRecords = filteredAttendance.length;

  // Pie chart data
  const pieData = [
    { name: 'Present', value: totalPresent, color: 'hsl(142, 76%, 36%)' },
    { name: 'Absent', value: totalAbsent, color: 'hsl(0, 84%, 60%)' },
    { name: 'Leave', value: totalLeave, color: 'hsl(38, 92%, 50%)' },
  ].filter(d => d.value > 0);

  // Line chart data - attendance trend by date
  const trendData: { date: string; present: number; absent: number; leave: number }[] = [];
  const dateGroups: Record<string, { present: number; absent: number; leave: number }> = {};

  filteredAttendance.forEach(a => {
    if (!dateGroups[a.date]) {
      dateGroups[a.date] = { present: 0, absent: 0, leave: 0 };
    }
    if (a.status === 'present') dateGroups[a.date].present++;
    else if (a.status === 'absent') dateGroups[a.date].absent++;
    else dateGroups[a.date].leave++;
  });

  Object.entries(dateGroups)
    .sort(([a], [b]) => a.localeCompare(b))
    .forEach(([date, counts]) => {
      trendData.push({ date: date.slice(5), ...counts }); // Show MM-DD
    });

  if (loading) {
    return <AdminLayout><Loader text="Loading analytics..." /></AdminLayout>;
  }

  return (
    <AdminLayout>
      <div className="space-y-6 animate-fade-in">
        <div className="page-header">
          <div>
            <h1 className="page-title flex items-center gap-2">
              <TrendingUp className="w-6 h-6 text-primary" />
              Attendance Analytics
            </h1>
            <p className="page-subtitle">Monthly attendance statistics and trends</p>
          </div>
          <button className="btn-secondary flex items-center gap-2">
            <Download className="w-4 h-4" />
            Export Report
          </button>
        </div>

        {/* Filters */}
        <div className="bg-card border border-border rounded-xl p-4">
          <div className="flex items-center gap-2 mb-4">
            <Filter className="w-5 h-5 text-muted-foreground" />
            <span className="font-medium text-foreground">Filters</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {isAdmin ? (
              <>
                <div className="form-group">
                  <label className="form-label">Class</label>
                  <ClassSelect
                    value={selectedClassId}
                    onChange={(v) => { setSelectedClassId(v); setSelectedSectionId(''); }}
                    showAll
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Section</label>
                  <SectionSelect
                    classId={selectedClassId}
                    value={selectedSectionId}
                    onChange={setSelectedSectionId}
                    showAll
                  />
                </div>
              </>
            ) : (
              <>
                <div className="form-group">
                  <label className="form-label">Class</label>
                  <select
                    value={selectedClassId}
                    onChange={(e) => { setSelectedClassId(e.target.value); setSelectedSectionId(''); }}
                    className="form-select"
                  >
                    {assignments.map((a, i) => (
                      <option key={i} value={a.classId}>
                        {getClassName(a.classId)}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Section</label>
                  <select
                    value={selectedSectionId}
                    onChange={(e) => setSelectedSectionId(e.target.value)}
                    className="form-select"
                  >
                    {assignments
                      .filter(a => a.classId === selectedClassId)
                      .map((a, i) => (
                        <option key={i} value={a.sectionId}>
                          {getSectionName(a.sectionId)}
                        </option>
                      ))}
                  </select>
                </div>
              </>
            )}
            <div className="form-group">
              <label className="form-label">Start Date</label>
              <input
                type="date"
                value={dateRange.start}
                onChange={(e) => setDateRange({ ...dateRange, start: e.target.value })}
                className="form-input"
              />
            </div>
            <div className="form-group">
              <label className="form-label">End Date</label>
              <input
                type="date"
                value={dateRange.end}
                onChange={(e) => setDateRange({ ...dateRange, end: e.target.value })}
                className="form-input"
              />
            </div>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-card border border-border rounded-xl p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-primary/10">
                <Users className="w-5 h-5 text-primary" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Students</p>
                <p className="text-xl font-bold text-foreground">{filteredStudents.length}</p>
              </div>
            </div>
          </div>
          <div className="bg-card border border-border rounded-xl p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-success/10">
                <CheckCircle className="w-5 h-5 text-success" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Present</p>
                <p className="text-xl font-bold text-success">{totalPresent}</p>
              </div>
            </div>
          </div>
          <div className="bg-card border border-border rounded-xl p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-destructive/10">
                <XCircle className="w-5 h-5 text-destructive" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Absent</p>
                <p className="text-xl font-bold text-destructive">{totalAbsent}</p>
              </div>
            </div>
          </div>
          <div className="bg-card border border-border rounded-xl p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-warning/10">
                <Calendar className="w-5 h-5 text-warning" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Leave</p>
                <p className="text-xl font-bold text-warning">{totalLeave}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Charts */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Pie Chart */}
          <div className="bg-card border border-border rounded-xl p-6">
            <h3 className="text-lg font-semibold text-foreground mb-4">Attendance Distribution</h3>
            <div className="h-[300px]">
              {pieData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={pieData}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={100}
                      paddingAngle={5}
                      dataKey="value"
                      label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                    >
                      {pieData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-muted-foreground">
                  No attendance data for selected period
                </div>
              )}
            </div>
          </div>

          {/* Line Chart - Trend */}
          <div className="bg-card border border-border rounded-xl p-6">
            <h3 className="text-lg font-semibold text-foreground mb-4">Attendance Trend</h3>
            <div className="h-[300px]">
              {trendData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={trendData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis dataKey="date" stroke="hsl(var(--muted-foreground))" fontSize={12} />
                    <YAxis stroke="hsl(var(--muted-foreground))" />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'hsl(var(--card))',
                        border: '1px solid hsl(var(--border))',
                        borderRadius: '8px',
                      }}
                    />
                    <Legend />
                    <Line type="monotone" dataKey="present" stroke="hsl(142, 76%, 36%)" strokeWidth={2} name="Present" />
                    <Line type="monotone" dataKey="absent" stroke="hsl(0, 84%, 60%)" strokeWidth={2} name="Absent" />
                    <Line type="monotone" dataKey="leave" stroke="hsl(38, 92%, 50%)" strokeWidth={2} name="Leave" />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-muted-foreground">
                  No trend data available
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Summary */}
        <div className="bg-card border border-border rounded-xl p-6">
          <h3 className="text-lg font-semibold text-foreground mb-4">Summary</h3>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
            <div>
              <p className="text-sm text-muted-foreground">Total Records</p>
              <p className="text-2xl font-bold text-foreground">{totalRecords}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Attendance Rate</p>
              <p className="text-2xl font-bold text-success">
                {totalRecords > 0 ? ((totalPresent / totalRecords) * 100).toFixed(1) : 0}%
              </p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Absent Rate</p>
              <p className="text-2xl font-bold text-destructive">
                {totalRecords > 0 ? ((totalAbsent / totalRecords) * 100).toFixed(1) : 0}%
              </p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Leave Rate</p>
              <p className="text-2xl font-bold text-warning">
                {totalRecords > 0 ? ((totalLeave / totalRecords) * 100).toFixed(1) : 0}%
              </p>
            </div>
          </div>
        </div>
      </div>
    </AdminLayout>
  );
};

export default AttendanceAnalytics;
