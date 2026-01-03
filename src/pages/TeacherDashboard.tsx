// Teacher Dashboard - Class teacher view with assigned class info
import React, { useEffect, useState } from 'react';
import {
  Users, ClipboardCheck, BookOpen, HelpCircle, Calendar, Bell,
  TrendingUp, DollarSign, AlertCircle, Clock, FileText
} from 'lucide-react';
import AdminLayout from '@/layouts/AdminLayout';
import StatCard from '@/components/StatCard';
import Loader from '@/components/Loader';
import { useAuth } from '@/contexts/AuthContext';
import { dbOnValue } from '@/services/firebase';
import { objectToArray, formatDate, formatCurrency } from '@/utils/helpers';
import { getTeacherAssignments } from '@/services/permissions';
import { useNavigate } from 'react-router-dom';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from 'recharts';

interface Student {
  id: string;
  name: string;
  classId: string;
  sectionId: string;
  status?: string;
}

interface AttendanceRecord {
  studentId: string;
  status: 'present' | 'absent' | 'leave';
  date: string;
}

interface StudentFee {
  studentId: string;
  amount: number;
  status: 'paid' | 'pending' | 'partial';
}

interface LeaveRequest {
  id: string;
  studentId: string;
  classId: string;
  sectionId: string;
  status: string;
}

interface Quiz {
  id: string;
  classId: string;
  sectionId: string;
  scheduledDate: string;
}

interface Exam {
  id: string;
  classId: string;
  sectionId: string;
  scheduledDate: string;
}

interface ClassSubject {
  id: string;
  classId: string;
  sectionId: string;
  subjectId: string;
  subjectName: string;
  teacherId: string;
  isClassTeacherSubject: boolean;
}

const TeacherDashboard: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [assignments, setAssignments] = useState<{ classId: string; sectionId: string }[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [classes, setClasses] = useState<any[]>([]);
  const [sections, setSections] = useState<any[]>([]);
  const [mySubjects, setMySubjects] = useState<ClassSubject[]>([]);
  const [todayAttendance, setTodayAttendance] = useState<{ present: number; absent: number; leave: number; total: number }>({ present: 0, absent: 0, leave: 0, total: 0 });
  const [pendingLeaves, setPendingLeaves] = useState(0);
  const [upcomingQuizzes, setUpcomingQuizzes] = useState(0);
  const [upcomingExams, setUpcomingExams] = useState(0);
  const [feeStats, setFeeStats] = useState<{ paid: number; unpaid: number; total: number }>({ paid: 0, unpaid: 0, total: 0 });
  const [attendanceMarked, setAttendanceMarked] = useState(false);

  useEffect(() => {
    if (!user?.id) return;

    getTeacherAssignments(user.id).then((a) => {
      setAssignments(a);
      if (a.length === 0) setLoading(false);
    });

    dbOnValue('classes', (data) => setClasses(objectToArray(data)));
    dbOnValue('sections', (data) => setSections(objectToArray(data)));
    
    // Fetch subjects assigned to this teacher
    dbOnValue('classSubjects', (data) => {
      const all = objectToArray(data) as ClassSubject[];
      const mine = all.filter(cs => cs.teacherId === user.id);
      setMySubjects(mine);
    });
  }, [user?.id]);

  useEffect(() => {
    if (assignments.length === 0) return;

    const unsubs: (() => void)[] = [];

    // Fetch students for assigned classes
    const unsubStudents = dbOnValue('students', (data) => {
      const all = objectToArray(data) as Student[];
      const myStudents = all.filter(s =>
        (s.status === 'active' || !s.status) &&
        assignments.some(a => a.classId === s.classId && a.sectionId === s.sectionId)
      );
      setStudents(myStudents);
    });
    unsubs.push(unsubStudents);

    // Today's attendance
    const today = new Date().toISOString().split('T')[0];
    const unsubAttendance = dbOnValue(`attendance/${today}`, (data) => {
      if (!data) {
        setAttendanceMarked(false);
        setTodayAttendance({ present: 0, absent: 0, leave: 0, total: 0 });
        setLoading(false);
        return;
      }

      const records: AttendanceRecord[] = [];
      Object.values(data).forEach((rec: any) => {
        if (assignments.some(a => a.classId === rec.classId && a.sectionId === rec.sectionId)) {
          records.push(rec);
        }
      });

      if (records.length > 0) {
        setAttendanceMarked(true);
        const present = records.filter(r => r.status === 'present').length;
        const absent = records.filter(r => r.status === 'absent').length;
        const leave = records.filter(r => r.status === 'leave').length;
        setTodayAttendance({ present, absent, leave, total: records.length });
      } else {
        setAttendanceMarked(false);
      }
      setLoading(false);
    });
    unsubs.push(unsubAttendance);

    // Pending leaves
    const unsubLeaves = dbOnValue('leaveRequests', (data) => {
      const all = objectToArray(data) as LeaveRequest[];
      const pending = all.filter(l =>
        l.status === 'pending' &&
        assignments.some(a => a.classId === l.classId && a.sectionId === l.sectionId)
      ).length;
      setPendingLeaves(pending);
    });
    unsubs.push(unsubLeaves);

    // Upcoming quizzes & exams
    const todayDate = new Date();
    const unsubQuizzes = dbOnValue('quizzes', (data) => {
      const all = objectToArray(data) as Quiz[];
      const upcoming = all.filter(q =>
        new Date(q.scheduledDate) >= todayDate &&
        assignments.some(a => a.classId === q.classId && a.sectionId === q.sectionId)
      ).length;
      setUpcomingQuizzes(upcoming);
    });
    unsubs.push(unsubQuizzes);

    const unsubExams = dbOnValue('exams', (data) => {
      const all = objectToArray(data) as Exam[];
      const upcoming = all.filter(e =>
        new Date(e.scheduledDate) >= todayDate &&
        assignments.some(a => a.classId === e.classId && a.sectionId === e.sectionId)
      ).length;
      setUpcomingExams(upcoming);
    });
    unsubs.push(unsubExams);

    // Fee stats (read-only for teacher)
    const unsubFees = dbOnValue('studentFees', (data) => {
      const all = objectToArray(data) as StudentFee[];
      const myStudentIds = students.map(s => s.id);
      const myFees = all.filter(f => myStudentIds.includes(f.studentId));
      
      const paid = myFees.filter(f => f.status === 'paid').length;
      const unpaid = myFees.filter(f => f.status !== 'paid').length;
      setFeeStats({ paid, unpaid, total: myFees.length });
    });
    unsubs.push(unsubFees);

    return () => unsubs.forEach(u => u());
  }, [assignments, students.length]);

  const getClassName = (classId: string) => classes.find(c => c.id === classId)?.name || '';
  const getSectionName = (sectionId: string) => sections.find(s => s.id === sectionId)?.name || '';

  // Attendance pie chart data
  const attendancePieData = [
    { name: 'Present', value: todayAttendance.present, color: 'hsl(142, 76%, 36%)' },
    { name: 'Absent', value: todayAttendance.absent, color: 'hsl(0, 84%, 60%)' },
    { name: 'Leave', value: todayAttendance.leave, color: 'hsl(38, 92%, 50%)' },
  ].filter(d => d.value > 0);

  if (loading) {
    return <AdminLayout><Loader text="Loading dashboard..." /></AdminLayout>;
  }

  return (
    <AdminLayout>
      <div className="space-y-6 animate-fade-in">
        {/* Welcome Header */}
        <div className="bg-gradient-to-r from-primary/10 to-primary/5 rounded-2xl p-6 border border-primary/20">
          <h1 className="text-2xl font-bold text-foreground">Welcome, {user?.name || 'Teacher'}!</h1>
          <p className="text-muted-foreground mt-1">
            {formatDate(new Date().toISOString())}
          </p>
          {assignments.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              <span className="text-sm text-muted-foreground">Class Teacher for:</span>
              {assignments.map((a, i) => (
                <span key={i} className="px-3 py-1 bg-primary/10 text-primary rounded-full text-sm font-medium">
                  {getClassName(a.classId)} - {getSectionName(a.sectionId)}
                </span>
              ))}
            </div>
          )}
          
          {/* Subjects Taught */}
          {mySubjects.length > 0 && (
            <div className="mt-4 pt-4 border-t border-primary/20">
              <p className="text-sm text-muted-foreground mb-2">Subjects You Teach:</p>
              <div className="flex flex-wrap gap-2">
                {mySubjects.map((sub, i) => (
                  <span key={i} className="px-3 py-1 bg-secondary text-foreground rounded-full text-sm flex items-center gap-1">
                    <BookOpen className="w-3 h-3" />
                    {sub.subjectName} – {getClassName(sub.classId)} {getSectionName(sub.sectionId)}
                    {sub.isClassTeacherSubject && (
                      <span className="ml-1 px-1.5 py-0.5 bg-primary/20 text-primary text-xs rounded">CT</span>
                    )}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {assignments.length === 0 ? (
          <div className="bg-warning/10 border border-warning/20 rounded-xl p-6 text-center">
            <AlertCircle className="w-12 h-12 text-warning mx-auto mb-3" />
            <h2 className="text-lg font-semibold text-foreground mb-2">No Class Assigned</h2>
            <p className="text-muted-foreground">You are not assigned as a class teacher yet. Contact admin.</p>
          </div>
        ) : (
          <>
            {/* Stats Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <StatCard
                title="Total Students"
                value={students.length}
                icon={Users}
                color="primary"
              />
              <StatCard
                title="Today's Attendance"
                value={attendanceMarked ? `${Math.round((todayAttendance.present / (todayAttendance.total || 1)) * 100)}%` : 'Not Marked'}
                icon={ClipboardCheck}
                color={attendanceMarked ? 'success' : 'warning'}
              />
              <StatCard
                title="Pending Leaves"
                value={pendingLeaves}
                icon={Calendar}
                color={pendingLeaves > 0 ? 'warning' : 'success'}
              />
              <StatCard
                title="Upcoming Quizzes"
                value={upcomingQuizzes}
                icon={HelpCircle}
                color="accent"
              />
            </div>

            {/* Quick Actions & Alerts */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Attendance Alert */}
              {!attendanceMarked && (
                <div className="lg:col-span-3 bg-warning/10 border border-warning/20 rounded-xl p-4 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <AlertCircle className="w-6 h-6 text-warning" />
                    <div>
                      <p className="font-medium text-foreground">Attendance Not Marked</p>
                      <p className="text-sm text-muted-foreground">Please mark today's attendance</p>
                    </div>
                  </div>
                  <button onClick={() => navigate('/attendance')} className="btn-primary">
                    Mark Attendance
                  </button>
                </div>
              )}

              {/* Quick Actions */}
              <div className="bg-card border border-border rounded-xl p-6">
                <h3 className="text-lg font-semibold text-foreground mb-4">Quick Actions</h3>
                <div className="grid grid-cols-2 gap-3">
                  <button onClick={() => navigate('/attendance')} className="p-4 bg-muted/50 hover:bg-muted rounded-xl text-left transition-colors">
                    <ClipboardCheck className="w-6 h-6 text-emerald-500 mb-2" />
                    <p className="font-medium text-foreground text-sm">Attendance</p>
                  </button>
                  <button onClick={() => navigate('/study-materials')} className="p-4 bg-muted/50 hover:bg-muted rounded-xl text-left transition-colors">
                    <BookOpen className="w-6 h-6 text-blue-500 mb-2" />
                    <p className="font-medium text-foreground text-sm">Materials</p>
                  </button>
                  <button onClick={() => navigate('/quiz-management')} className="p-4 bg-muted/50 hover:bg-muted rounded-xl text-left transition-colors">
                    <HelpCircle className="w-6 h-6 text-purple-500 mb-2" />
                    <p className="font-medium text-foreground text-sm">Quizzes</p>
                  </button>
                  <button onClick={() => navigate('/leave-approvals')} className="p-4 bg-muted/50 hover:bg-muted rounded-xl text-left transition-colors relative">
                    <Calendar className="w-6 h-6 text-amber-500 mb-2" />
                    <p className="font-medium text-foreground text-sm">Leaves</p>
                    {pendingLeaves > 0 && (
                      <span className="absolute top-2 right-2 w-5 h-5 bg-warning text-warning-foreground text-xs rounded-full flex items-center justify-center">
                        {pendingLeaves}
                      </span>
                    )}
                  </button>
                </div>
              </div>

              {/* Today's Attendance Chart */}
              {attendanceMarked && (
                <div className="bg-card border border-border rounded-xl p-6">
                  <h3 className="text-lg font-semibold text-foreground mb-4">Today's Attendance</h3>
                  <div className="h-[200px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={attendancePieData}
                          cx="50%"
                          cy="50%"
                          innerRadius={40}
                          outerRadius={70}
                          paddingAngle={5}
                          dataKey="value"
                        >
                          {attendancePieData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip />
                        <Legend />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}

              {/* Fee Status (Read-only) */}
              <div className="bg-card border border-border rounded-xl p-6">
                <h3 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
                  <DollarSign className="w-5 h-5" />
                  Student Fee Status
                </h3>
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">Total Students</span>
                    <span className="font-medium text-foreground">{students.length}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">Fees Paid</span>
                    <span className="font-medium text-success">{feeStats.paid}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">Fees Pending</span>
                    <span className="font-medium text-destructive">{feeStats.unpaid}</span>
                  </div>
                  <div className="pt-3 border-t border-border">
                    <div className="h-2 bg-muted rounded-full overflow-hidden">
                      <div
                        className="h-full bg-success rounded-full"
                        style={{ width: `${(feeStats.paid / (students.length || 1)) * 100}%` }}
                      />
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">
                      {Math.round((feeStats.paid / (students.length || 1)) * 100)}% students have paid
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </AdminLayout>
  );
};

export default TeacherDashboard;
