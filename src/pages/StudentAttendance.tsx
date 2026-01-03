import React, { useEffect, useState } from 'react';
import { Calendar, Check, X, AlertCircle, TrendingUp, ChevronLeft, ChevronRight } from 'lucide-react';
import AdminLayout from '@/layouts/AdminLayout';
import Loader from '@/components/Loader';
import { useAuth } from '@/contexts/AuthContext';
import { dbOnValue } from '@/services/firebase';
import { objectToArray, formatDate } from '@/utils/helpers';

interface AttendanceRecord {
  id: string;
  date: string;
  studentId: string;
  status: 'present' | 'absent' | 'leave';
  classId: string;
  sectionId: string;
  markedAt: string;
}

const StudentAttendance: React.FC = () => {
  const { user } = useAuth();
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedMonth, setSelectedMonth] = useState(new Date());

  useEffect(() => {
    if (!user?.id) {
      setLoading(false);
      return;
    }

    // Real-time listener for attendance
    const unsub = dbOnValue('attendance', (data) => {
      if (!data) {
        setAttendance([]);
        setLoading(false);
        return;
      }

      const allRecords: AttendanceRecord[] = [];
      // Attendance is stored as attendance/{date}/{recordId}
      Object.entries(data).forEach(([date, dateRecords]: [string, any]) => {
        if (typeof dateRecords === 'object') {
          Object.values(dateRecords).forEach((record: any) => {
            if (record.studentId === user.id) {
              allRecords.push({ ...record, date });
            }
          });
        }
      });

      setAttendance(allRecords);
      setLoading(false);
    });

    return () => unsub();
  }, [user]);

  // Calculate stats
  const stats = {
    present: attendance.filter(a => a.status === 'present').length,
    absent: attendance.filter(a => a.status === 'absent').length,
    leave: attendance.filter(a => a.status === 'leave').length,
    total: attendance.length,
    percentage: attendance.length > 0 
      ? Math.round((attendance.filter(a => a.status === 'present').length / attendance.length) * 100)
      : 0,
  };

  // Get current month's attendance
  const currentMonthAttendance = attendance.filter(a => {
    const date = new Date(a.date);
    return date.getMonth() === selectedMonth.getMonth() && 
           date.getFullYear() === selectedMonth.getFullYear();
  });

  // Generate calendar days
  const getDaysInMonth = (date: Date) => {
    const year = date.getFullYear();
    const month = date.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const days = [];
    
    // Add empty slots for days before the first day
    for (let i = 0; i < firstDay.getDay(); i++) {
      days.push(null);
    }
    
    // Add all days in the month
    for (let d = 1; d <= lastDay.getDate(); d++) {
      days.push(new Date(year, month, d));
    }
    
    return days;
  };

  const getAttendanceForDate = (date: Date) => {
    const dateStr = date.toISOString().split('T')[0];
    return currentMonthAttendance.find(a => a.date === dateStr);
  };

  const changeMonth = (delta: number) => {
    setSelectedMonth(prev => {
      const newDate = new Date(prev);
      newDate.setMonth(prev.getMonth() + delta);
      return newDate;
    });
  };

  if (loading) {
    return <AdminLayout><Loader text="Loading attendance..." /></AdminLayout>;
  }

  if (!user?.classId || !user?.sectionId) {
    return (
      <AdminLayout>
        <div className="text-center py-12 text-muted-foreground">
          Please contact admin to assign your class and section.
        </div>
      </AdminLayout>
    );
  }

  const days = getDaysInMonth(selectedMonth);
  const monthYear = selectedMonth.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  return (
    <AdminLayout>
      <div className="space-y-6 animate-fade-in">
        <div className="page-header">
          <div>
            <h1 className="page-title">My Attendance</h1>
            <p className="page-subtitle">View your attendance record</p>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          <div className="bg-card border border-border rounded-xl p-4">
            <p className="text-sm text-muted-foreground">Present</p>
            <p className="text-2xl font-bold text-emerald-500">{stats.present}</p>
          </div>
          <div className="bg-card border border-border rounded-xl p-4">
            <p className="text-sm text-muted-foreground">Absent</p>
            <p className="text-2xl font-bold text-red-500">{stats.absent}</p>
          </div>
          <div className="bg-card border border-border rounded-xl p-4">
            <p className="text-sm text-muted-foreground">Leave</p>
            <p className="text-2xl font-bold text-amber-500">{stats.leave}</p>
          </div>
          <div className="bg-card border border-border rounded-xl p-4">
            <p className="text-sm text-muted-foreground">Total Days</p>
            <p className="text-2xl font-bold text-foreground">{stats.total}</p>
          </div>
          <div className="bg-card border border-border rounded-xl p-4">
            <p className="text-sm text-muted-foreground">Attendance %</p>
            <p className={`text-2xl font-bold ${stats.percentage >= 75 ? 'text-emerald-500' : 'text-red-500'}`}>
              {stats.percentage}%
            </p>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="bg-card border border-border rounded-xl p-6">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-primary" />
              <span className="font-medium text-foreground">Overall Attendance</span>
            </div>
            <span className={`text-lg font-bold ${stats.percentage >= 75 ? 'text-emerald-500' : 'text-red-500'}`}>
              {stats.percentage}%
            </span>
          </div>
          <div className="h-4 bg-muted rounded-full overflow-hidden">
            <div 
              className={`h-full rounded-full transition-all ${stats.percentage >= 75 ? 'bg-emerald-500' : 'bg-red-500'}`}
              style={{ width: `${stats.percentage}%` }}
            />
          </div>
          {stats.percentage < 75 && (
            <div className="flex items-center gap-2 mt-3 text-sm text-amber-500">
              <AlertCircle className="w-4 h-4" />
              Your attendance is below 75%. Please attend classes regularly.
            </div>
          )}
        </div>

        {/* Calendar View */}
        <div className="bg-card border border-border rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-foreground flex items-center gap-2">
              <Calendar className="w-5 h-5" />
              Attendance Calendar
            </h2>
            <div className="flex items-center gap-2">
              <button
                onClick={() => changeMonth(-1)}
                className="p-2 rounded-lg hover:bg-muted transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="font-medium text-foreground w-40 text-center">{monthYear}</span>
              <button
                onClick={() => changeMonth(1)}
                className="p-2 rounded-lg hover:bg-muted transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => (
              <div key={day} className="text-center text-sm font-medium text-muted-foreground py-2">
                {day}
              </div>
            ))}
            
            {days.map((day, idx) => {
              if (!day) {
                return <div key={`empty-${idx}`} className="p-2" />;
              }
              
              const record = getAttendanceForDate(day);
              const isToday = day.toDateString() === new Date().toDateString();
              const isFuture = day > new Date();
              
              return (
                <div
                  key={day.toISOString()}
                  className={`
                    p-2 text-center rounded-lg transition-colors
                    ${isToday ? 'ring-2 ring-primary' : ''}
                    ${isFuture ? 'text-muted-foreground/50' : ''}
                    ${record?.status === 'present' ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400' : ''}
                    ${record?.status === 'absent' ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400' : ''}
                    ${record?.status === 'leave' ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400' : ''}
                    ${!record && !isFuture && day.getDay() !== 0 ? 'text-muted-foreground' : ''}
                  `}
                >
                  <span className="text-sm">{day.getDate()}</span>
                  {record && (
                    <div className="mt-1">
                      {record.status === 'present' && <Check className="w-3 h-3 mx-auto" />}
                      {record.status === 'absent' && <X className="w-3 h-3 mx-auto" />}
                      {record.status === 'leave' && <span className="text-[10px]">L</span>}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="flex items-center gap-4 mt-4 pt-4 border-t border-border">
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 rounded bg-emerald-500" />
              <span className="text-sm text-muted-foreground">Present</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 rounded bg-red-500" />
              <span className="text-sm text-muted-foreground">Absent</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 rounded bg-amber-500" />
              <span className="text-sm text-muted-foreground">Leave</span>
            </div>
          </div>
        </div>
      </div>
    </AdminLayout>
  );
};

export default StudentAttendance;
