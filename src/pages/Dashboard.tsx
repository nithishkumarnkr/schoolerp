import React, { useEffect, useState } from 'react';
import {
  Users,
  GraduationCap,
  UserCog,
  School,
  ClipboardCheck,
  DollarSign,
  TrendingUp,
  AlertCircle,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
  Legend,
} from 'recharts';
import AdminLayout from '@/layouts/AdminLayout';
import StatCard from '@/components/StatCard';
import { dbOnValue } from '@/services/firebase';
import { objectToArray, formatCurrency } from '@/utils/helpers';

interface DashboardStats {
  totalStudents: number;
  totalTeachers: number;
  totalStaff: number;
  totalClasses: number;
  todayAttendance: number;
  monthlyFeeCollection: number;
  pendingFees: number;
}

const Dashboard: React.FC = () => {
  const [stats, setStats] = useState<DashboardStats>({
    totalStudents: 0,
    totalTeachers: 0,
    totalStaff: 0,
    totalClasses: 0,
    todayAttendance: 0,
    monthlyFeeCollection: 0,
    pendingFees: 0,
  });
  const [loading, setLoading] = useState(true);
  const [studentsPerClass, setStudentsPerClass] = useState<any[]>([]);
  const [genderData, setGenderData] = useState<any[]>([]);
  const [feeData, setFeeData] = useState<any[]>([]);
  const [classFeeChart, setClassFeeChart] = useState<any[]>([]);
  const [selectedClass, setSelectedClass] = useState<string | null>(null);



  useEffect(() => {
    const unsubClassFees = dbOnValue('studentFees', (data) => {
  const fees = objectToArray(data) as any[];

  const result: Record<string, any> = {};

  fees.forEach((f) => {
    const cls = f.class;
    const sec = f.section || "A";

    if (!cls) return;

    if (!result[cls]) {
      result[cls] = {
        class: `Class ${cls}`,
        paid: 0,
        unpaid: 0,
        sections: {},
      };
    }

    if (!result[cls].sections[sec]) {
      result[cls].sections[sec] = { paid: 0, unpaid: 0 };
    }

    if (f.status === 'paid') {
      result[cls].paid++;
      result[cls].sections[sec].paid++;
    } else {
      result[cls].unpaid++;
      result[cls].sections[sec].unpaid++;
    }
  });

  setClassFeeChart(Object.values(result));
});

    const unsubStudents = dbOnValue('students', (data) => {
      const students = objectToArray(data);
      setStats((prev) => ({ ...prev, totalStudents: students.length }));

      // Calculate gender distribution
      const maleCount = students.filter((s: any) => s.gender?.toLowerCase() === 'male').length;
      const femaleCount = students.filter((s: any) => s.gender?.toLowerCase() === 'female').length;
      setGenderData([
        { name: 'Male', value: maleCount, color: 'hsl(217, 91%, 60%)' },
        { name: 'Female', value: femaleCount, color: 'hsl(330, 80%, 60%)' },
      ]);
    });

    const unsubTeachers = dbOnValue('teachers', (data) => {
      setStats((prev) => ({ ...prev, totalTeachers: objectToArray(data).length }));
    });

    const unsubStaff = dbOnValue('staff', (data) => {
      setStats((prev) => ({ ...prev, totalStaff: objectToArray(data).length }));
    });

    const unsubClasses = dbOnValue('classes', (data) => {
      const classes = objectToArray(data);
      setStats((prev) => ({ ...prev, totalClasses: classes.length }));

      // Students per class data (mock for now, will be calculated from actual data)
      const classData = classes.slice(0, 6).map((c: any, i: number) => ({
        name: c.name || `Class ${i + 1}`,
        students: Math.floor(Math.random() * 50) + 20,
      }));
      setStudentsPerClass(classData);
    });

    const unsubPayments = dbOnValue('payments', (data) => {
      const payments = objectToArray(data) as any[];
      const currentMonth = new Date().getMonth();
      const monthlyTotal = payments
        .filter((p) => new Date(p.date).getMonth() === currentMonth)
        .reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
      setStats((prev) => ({ ...prev, monthlyFeeCollection: monthlyTotal }));
    });

    const unsubFees = dbOnValue('studentFees', (data) => {
      const fees = objectToArray(data) as any[];
      const pending = fees
        .filter((f) => f.status === 'pending' || f.status === 'overdue')
        .reduce((sum, f) => sum + (Number(f.amount) || 0), 0);
      setStats((prev) => ({ ...prev, pendingFees: pending }));
    });

    const unsubAttendance = dbOnValue('attendance', (data) => {
      const today = new Date().toISOString().split('T')[0];
      const todayAttendance = data?.[today];
      if (todayAttendance) {
        const records = objectToArray(todayAttendance);
        const presentCount = records.filter((r: any) => r.status === 'present').length;
        const percentage = records.length > 0 ? Math.round((presentCount / records.length) * 100) : 0;
        setStats((prev) => ({ ...prev, todayAttendance: percentage }));
      }
    });

    // Mock fee collection data by month
    setFeeData([
      { month: 'Jan', amount: 150000 },
      { month: 'Feb', amount: 180000 },
      { month: 'Mar', amount: 165000 },
      { month: 'Apr', amount: 200000 },
      { month: 'May', amount: 190000 },
      { month: 'Jun', amount: 175000 },
    ]);

    setLoading(false);

    return () => {
      unsubStudents();
      unsubTeachers();
      unsubClassFees();
      unsubStaff();
      unsubClasses();
      unsubPayments();
      unsubFees();
      unsubAttendance();
    };
  }, []);

  const COLORS = ['hsl(217, 91%, 60%)', 'hsl(142, 76%, 36%)', 'hsl(38, 92%, 50%)', 'hsl(0, 84%, 60%)'];

  return (
    <AdminLayout>
      <div className="space-y-6 animate-fade-in">
        {/* Stats Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            title="Total Students"
            value={stats.totalStudents}
            icon={Users}
            trend={12}
            trendLabel="vs last month"
            color="primary"
          />
          <StatCard
            title="Total Teachers"
            value={stats.totalTeachers}
            icon={GraduationCap}
            trend={5}
            trendLabel="vs last month"
            color="success"
          />
          <StatCard
            title="Total Staff"
            value={stats.totalStaff}
            icon={UserCog}
            color="accent"
          />
          <StatCard
            title="Total Classes"
            value={stats.totalClasses}
            icon={School}
            color="warning"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <StatCard
            title="Today's Attendance"
            value={`${stats.todayAttendance}%`}
            icon={ClipboardCheck}
            color="success"
          />
          <StatCard
            title="Monthly Fee Collection"
            value={formatCurrency(stats.monthlyFeeCollection)}
            icon={DollarSign}
            trend={8}
            color="primary"
          />
          <StatCard
            title="Pending Fees"
            value={formatCurrency(stats.pendingFees)}
            icon={AlertCircle}
            color="destructive"
          />
        </div>

        {/* Charts */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Students per Class */}
          <div className="content-card">
            <h3 className="text-lg font-semibold text-foreground mb-4">Students per Class</h3>
            <div className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={studentsPerClass}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="name" stroke="hsl(var(--muted-foreground))" />
                  <YAxis stroke="hsl(var(--muted-foreground))" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'hsl(var(--card))',
                      border: '1px solid hsl(var(--border))',
                      borderRadius: '8px',
                    }}
                  />
                  <Bar dataKey="students" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Gender Distribution */}
          <div className="content-card">
            <h3 className="text-lg font-semibold text-foreground mb-4">Gender Distribution</h3>
            <div className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={genderData}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={100}
                    paddingAngle={5}
                    dataKey="value"
                    label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                  >
                    {genderData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Class-wise Fee Status */}
<div className="content-card lg:col-span-2">
  ...
</div>

{/* 🔽 STEP 4 STARTS HERE 🔽 */}
{selectedClass && (
  <div className="content-card lg:col-span-2">
    <h3 className="text-lg font-semibold mb-4">
      {selectedClass} – Section-wise Fee Status
    </h3>

    <div className="h-[300px]">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={Object.entries(
            classFeeChart.find(c => c.class === selectedClass)?.sections || {}
          ).map(([sec, val]: any) => ({
            section: sec,
            paid: val.paid,
            unpaid: val.unpaid,
          }))}
        >
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis dataKey="section" />
          <YAxis />
          <Tooltip />
          <Legend />
          <Bar dataKey="paid" fill="hsl(142, 76%, 36%)" />
          <Bar dataKey="unpaid" fill="hsl(0, 84%, 60%)" />
        </BarChart>
      </ResponsiveContainer>
    </div>
  </div>
)}


          {/* Fee Collection Trend */}
          <div className="content-card lg:col-span-2">
            <h3 className="text-lg font-semibold text-foreground mb-4">Fee Collection Trend</h3>
            <div className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={feeData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="month" stroke="hsl(var(--muted-foreground))" />
                  <YAxis stroke="hsl(var(--muted-foreground))" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'hsl(var(--card))',
                      border: '1px solid hsl(var(--border))',
                      borderRadius: '8px',
                    }}
                    formatter={(value: number) => formatCurrency(value)}
                  />
                  <Legend />
                  <Line
                    type="monotone"
                    dataKey="amount"
                    stroke="hsl(var(--primary))"
                    strokeWidth={2}
                    dot={{ fill: 'hsl(var(--primary))' }}
                    name="Collection"
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>
    </AdminLayout>
  );
};

export default Dashboard;
