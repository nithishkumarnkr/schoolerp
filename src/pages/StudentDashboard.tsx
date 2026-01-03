import React, { useEffect, useState } from 'react';
import { 
  ClipboardCheck, 
  Award, 
  FolderOpen, 
  Bell, 
  DollarSign,
  TrendingUp,
  Calendar,
  MessageCircle,
  User,
  BookOpen
} from 'lucide-react';
import AdminLayout from '@/layouts/AdminLayout';
import StatCard from '@/components/StatCard';
import Loader from '@/components/Loader';
import { useAuth } from '@/contexts/AuthContext';
import { dbOnValue, dbGet } from '@/services/firebase';
import { objectToArray, formatDate, formatCurrency } from '@/utils/helpers';
import { useNavigate } from 'react-router-dom';

interface AttendanceRecord {
  id: string;
  date: string;
  studentId: string;
  status: 'present' | 'absent' | 'leave';
  classId: string;
  sectionId: string;
}

interface MarkRecord {
  id: string;
  studentId: string;
  examId: string;
  subjectId: string;
  marks: number;
}

interface Notice {
  id: string;
  title: string;
  type: string;
  date: string;
  status: string;
  classId?: string;
}

interface FeeRecord {
  id: string;
  studentId: string;
  amount: number;
  status: 'paid' | 'pending';
  dueDate: string;
}

interface StudyMaterial {
  id: string;
  title: string;
  classId: string;
  sectionId: string;
  type: string;
  status: string;
  fileUrl?: string;
}

interface ClassTeacherAssignment {
  id: string;
  classId: string;
  sectionId: string;
  teacherId: string;
  isActive: boolean;
}

interface Teacher {
  id: string;
  name: string;
}

const StudentDashboard: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [attendanceStats, setAttendanceStats] = useState({ present: 0, absent: 0, leave: 0, percentage: 0 });
  const [recentMarks, setRecentMarks] = useState<any[]>([]);
  const [notices, setNotices] = useState<Notice[]>([]);
  const [materials, setMaterials] = useState<StudyMaterial[]>([]);
  const [feeStatus, setFeeStatus] = useState({ paid: 0, pending: 0 });
  const [className, setClassName] = useState('');
  const [sectionName, setSectionName] = useState('');
  const [classTeacher, setClassTeacher] = useState<{ name: string } | null>(null);

  useEffect(() => {
    if (!user?.id || !user?.classId || !user?.sectionId) {
      setLoading(false);
      return;
    }

    const unsubscribers: (() => void)[] = [];

    // Fetch attendance - filtered by student's class and section
    const unsubAttendance = dbOnValue('attendance', (data) => {
      if (!data) {
        setAttendanceStats({ present: 0, absent: 0, leave: 0, percentage: 0 });
        return;
      }
      
      // Attendance is stored as attendance/{date}/{recordId}
      const allRecords: AttendanceRecord[] = [];
      Object.values(data).forEach((dateRecords: any) => {
        if (typeof dateRecords === 'object') {
          Object.values(dateRecords).forEach((record: any) => {
            if (record.studentId === user.id) {
              allRecords.push(record);
            }
          });
        }
      });

      const present = allRecords.filter(a => a.status === 'present').length;
      const absent = allRecords.filter(a => a.status === 'absent').length;
      const leave = allRecords.filter(a => a.status === 'leave').length;
      const total = allRecords.length || 1;
      
      setAttendanceStats({
        present,
        absent,
        leave,
        percentage: Math.round((present / total) * 100),
      });
    });
    unsubscribers.push(unsubAttendance);

    // Fetch marks - only for this student
    const unsubMarks = dbOnValue('marks', (data) => {
      const allMarks = objectToArray(data) as MarkRecord[];
      const myMarks = allMarks.filter(m => m.studentId === user.id);
      setRecentMarks(myMarks.slice(-5));
    });
    unsubscribers.push(unsubMarks);

    // Fetch notices - global or for student's class
    const unsubNotices = dbOnValue('notices', (data) => {
      const allNotices = objectToArray(data) as Notice[];
      const relevantNotices = allNotices.filter(n => 
        n.status === 'Active' && 
        (!n.classId || n.classId === user.classId || n.classId === 'all')
      );
      setNotices(relevantNotices.slice(-5));
    });
    unsubscribers.push(unsubNotices);

    // Fetch materials - STRICTLY for student's class AND section only
    const unsubMaterials = dbOnValue('studyMaterials', (data) => {
      const allMaterials = objectToArray(data) as StudyMaterial[];
      const myMaterials = allMaterials.filter(
        m => m.classId === user.classId && 
             m.sectionId === user.sectionId && 
             m.status === 'Active'
      );
      setMaterials(myMaterials);
    });
    unsubscribers.push(unsubMaterials);

    // Fetch fees
    const unsubFees = dbOnValue('studentFees', (data) => {
      const allFees = objectToArray(data) as FeeRecord[];
      const myFees = allFees.filter(f => f.studentId === user.id);
      const paid = myFees.filter(f => f.status === 'paid').reduce((sum, f) => sum + f.amount, 0);
      const pending = myFees.filter(f => f.status === 'pending').reduce((sum, f) => sum + f.amount, 0);
      setFeeStatus({ paid, pending });
    });
    unsubscribers.push(unsubFees);

    // Fetch class and section names
    const unsubClasses = dbOnValue('classes', (data) => {
      const classes = objectToArray(data) as any[];
      const myClass = classes.find(c => c.id === user.classId);
      setClassName(myClass?.name || '');
    });
    unsubscribers.push(unsubClasses);

    const unsubSections = dbOnValue('sections', (data) => {
      const sections = objectToArray(data) as any[];
      const mySection = sections.find(s => s.id === user.sectionId);
      setSectionName(mySection?.name || '');
    });
    unsubscribers.push(unsubSections);

    // Fetch class teacher
    const fetchClassTeacher = async () => {
      const assignments = await dbGet('classTeachers');
      const assignmentList = objectToArray(assignments) as ClassTeacherAssignment[];
      const myAssignment = assignmentList.find(
        a => a.classId === user.classId && a.sectionId === user.sectionId && a.isActive
      );
      
      if (myAssignment) {
        const teachers = await dbGet('teachers');
        const teacherList = objectToArray(teachers) as Teacher[];
        const teacher = teacherList.find(t => t.id === myAssignment.teacherId);
        if (teacher) {
          setClassTeacher({ name: teacher.name });
        }
      }
      setLoading(false);
    };
    
    fetchClassTeacher();

    return () => {
      unsubscribers.forEach(unsub => unsub());
    };
  }, [user]);

  if (loading) {
    return (
      <AdminLayout>
        <Loader text="Loading dashboard..." />
      </AdminLayout>
    );
  }

  if (!user?.classId || !user?.sectionId) {
    return (
      <AdminLayout>
        <div className="flex flex-col items-center justify-center h-[60vh] text-center">
          <User className="w-16 h-16 text-muted-foreground mb-4" />
          <h2 className="text-xl font-semibold text-foreground mb-2">Profile Incomplete</h2>
          <p className="text-muted-foreground">Please contact the admin to assign your class and section.</p>
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <div className="space-y-6 animate-fade-in">
        {/* Welcome Header */}
        <div className="bg-gradient-to-r from-primary/10 to-primary/5 rounded-2xl p-6 border border-primary/20">
          <h1 className="text-2xl font-bold text-foreground">Welcome back, {user?.name}!</h1>
          <p className="text-muted-foreground mt-1">
            Class: <span className="font-medium text-foreground">{className} - {sectionName}</span> • 
            Today: <span className="font-medium text-foreground">{formatDate(new Date().toISOString())}</span>
          </p>
          {classTeacher && (
            <p className="text-sm text-muted-foreground mt-2">
              Class Teacher: <span className="font-medium text-foreground">{classTeacher.name}</span>
            </p>
          )}
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            title="Attendance"
            value={`${attendanceStats.percentage}%`}
            icon={ClipboardCheck}
            trend={attendanceStats.percentage >= 75 ? 10 : -10}
            trendLabel={`${attendanceStats.present} days present`}
            color="success"
          />
          <StatCard
            title="Study Materials"
            value={materials.length}
            icon={FolderOpen}
            trend={materials.length}
            trendLabel="Available"
            color="primary"
          />
          <StatCard
            title="Notices"
            value={notices.length}
            icon={Bell}
            trend={notices.length}
            trendLabel="Active"
            color="warning"
          />
          <StatCard
            title="Pending Fees"
            value={formatCurrency(feeStatus.pending)}
            icon={DollarSign}
            trend={feeStatus.pending > 0 ? -1 : 1}
            trendLabel={feeStatus.pending > 0 ? 'Due' : 'Clear'}
            color={feeStatus.pending > 0 ? 'destructive' : 'success'}
          />
        </div>

        {/* Quick Actions */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <button
            onClick={() => navigate('/my-materials')}
            className="p-4 bg-card border border-border rounded-xl hover:bg-muted/50 transition-colors text-left"
          >
            <BookOpen className="w-6 h-6 text-blue-500 mb-2" />
            <p className="font-medium text-foreground">Study Materials</p>
            <p className="text-xs text-muted-foreground">{materials.length} available</p>
          </button>
          <button
            onClick={() => navigate('/my-chat')}
            className="p-4 bg-card border border-border rounded-xl hover:bg-muted/50 transition-colors text-left"
          >
            <MessageCircle className="w-6 h-6 text-purple-500 mb-2" />
            <p className="font-medium text-foreground">Chat with Teacher</p>
            <p className="text-xs text-muted-foreground">{classTeacher?.name || 'Not assigned'}</p>
          </button>
          <button
            onClick={() => navigate('/my-attendance')}
            className="p-4 bg-card border border-border rounded-xl hover:bg-muted/50 transition-colors text-left"
          >
            <ClipboardCheck className="w-6 h-6 text-emerald-500 mb-2" />
            <p className="font-medium text-foreground">My Attendance</p>
            <p className="text-xs text-muted-foreground">{attendanceStats.percentage}% present</p>
          </button>
          <button
            onClick={() => navigate('/my-notices')}
            className="p-4 bg-card border border-border rounded-xl hover:bg-muted/50 transition-colors text-left"
          >
            <Bell className="w-6 h-6 text-amber-500 mb-2" />
            <p className="font-medium text-foreground">Notices</p>
            <p className="text-xs text-muted-foreground">{notices.length} active</p>
          </button>
        </div>

        {/* Content Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Attendance Summary */}
          <div className="bg-card rounded-xl border border-border p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="p-2 rounded-lg bg-emerald-500/10">
                <TrendingUp className="w-5 h-5 text-emerald-500" />
              </div>
              <h2 className="text-lg font-semibold text-foreground">Attendance Summary</h2>
            </div>
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Present</span>
                <span className="font-medium text-emerald-500">{attendanceStats.present} days</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Absent</span>
                <span className="font-medium text-red-500">{attendanceStats.absent} days</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Leave</span>
                <span className="font-medium text-amber-500">{attendanceStats.leave} days</span>
              </div>
              <div className="pt-4 border-t border-border">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-foreground">Overall Percentage</span>
                  <span className={`text-lg font-bold ${attendanceStats.percentage >= 75 ? 'text-emerald-500' : 'text-red-500'}`}>
                    {attendanceStats.percentage}%
                  </span>
                </div>
                <div className="mt-2 h-2 bg-muted rounded-full overflow-hidden">
                  <div 
                    className={`h-full rounded-full transition-all ${attendanceStats.percentage >= 75 ? 'bg-emerald-500' : 'bg-red-500'}`}
                    style={{ width: `${attendanceStats.percentage}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Recent Notices */}
          <div className="bg-card rounded-xl border border-border p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="p-2 rounded-lg bg-amber-500/10">
                <Bell className="w-5 h-5 text-amber-500" />
              </div>
              <h2 className="text-lg font-semibold text-foreground">Recent Notices</h2>
            </div>
            <div className="space-y-3">
              {notices.length > 0 ? (
                notices.map((notice) => (
                  <div key={notice.id} className="p-3 bg-muted/50 rounded-lg">
                    <div className="flex items-center justify-between">
                      <h3 className="font-medium text-foreground text-sm">{notice.title}</h3>
                      <span className="text-xs text-muted-foreground">{formatDate(notice.date)}</span>
                    </div>
                    <span className={`inline-block mt-1 text-xs px-2 py-0.5 rounded-full ${
                      notice.type === 'Announcement' ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400' :
                      notice.type === 'Event' ? 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400' :
                      'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-400'
                    }`}>
                      {notice.type}
                    </span>
                  </div>
                ))
              ) : (
                <p className="text-muted-foreground text-center py-4">No notices available</p>
              )}
            </div>
          </div>

          {/* Study Materials */}
          <div className="bg-card rounded-xl border border-border p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="p-2 rounded-lg bg-blue-500/10">
                <FolderOpen className="w-5 h-5 text-blue-500" />
              </div>
              <h2 className="text-lg font-semibold text-foreground">Recent Study Materials</h2>
            </div>
            <div className="space-y-3">
              {materials.slice(0, 5).length > 0 ? (
                materials.slice(0, 5).map((material) => (
                  <div key={material.id} className="p-3 bg-muted/50 rounded-lg flex items-center justify-between">
                    <div>
                      <h3 className="font-medium text-foreground text-sm">{material.title}</h3>
                      <span className="text-xs text-muted-foreground">{material.type}</span>
                    </div>
                    <span className={`text-xs px-2 py-0.5 rounded-full ${
                      material.type === 'PDF' ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400' :
                      material.type === 'Video' ? 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400' :
                      'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400'
                    }`}>
                      {material.type}
                    </span>
                  </div>
                ))
              ) : (
                <p className="text-muted-foreground text-center py-4">No materials available</p>
              )}
            </div>
          </div>

          {/* Fee Status */}
          <div className="bg-card rounded-xl border border-border p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="p-2 rounded-lg bg-red-500/10">
                <DollarSign className="w-5 h-5 text-red-500" />
              </div>
              <h2 className="text-lg font-semibold text-foreground">Fee Status</h2>
            </div>
            <div className="space-y-4">
              <div className="p-4 bg-emerald-500/10 rounded-lg">
                <p className="text-sm text-muted-foreground">Total Paid</p>
                <p className="text-2xl font-bold text-emerald-500">{formatCurrency(feeStatus.paid)}</p>
              </div>
              <div className="p-4 bg-red-500/10 rounded-lg">
                <p className="text-sm text-muted-foreground">Pending Amount</p>
                <p className="text-2xl font-bold text-red-500">{formatCurrency(feeStatus.pending)}</p>
              </div>
              {feeStatus.pending > 0 && (
                <p className="text-sm text-amber-500 flex items-center gap-2">
                  <Calendar className="w-4 h-4" />
                  Please clear your pending fees
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </AdminLayout>
  );
};

export default StudentDashboard;
