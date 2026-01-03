// Admin Fees Intelligence Dashboard - World Class UI with Real-time Data
import React, { useEffect, useState } from 'react';
import {
  DollarSign, Users, CheckCircle, AlertCircle, TrendingUp, Clock,
  Download, Filter, PieChart as PieChartIcon, BarChart3
} from 'lucide-react';
import AdminLayout from '@/layouts/AdminLayout';
import StatCard from '@/components/StatCard';
import { dbOnValue } from '@/services/firebase';
import { objectToArray, formatCurrency } from '@/utils/helpers';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend
} from 'recharts';

interface Student {
  id: string;
  name: string;
  classId: string;
  sectionId: string;
  status?: string;
}

interface FeeStructure {
  id: string;
  name: string;
  amount: number;
  classId: string;
  type: string;
}

interface StudentFee {
  id: string;
  studentId: string;
  feeId: string;
  amount: number;
  status: 'paid' | 'pending' | 'partial';
  paidDate?: string;
}

interface ClassData {
  id: string;
  name: string;
}

interface SectionData {
  id: string;
  name: string;
  classId: string;
}

interface ClassSectionBreakdown {
  classId: string;
  className: string;
  sectionId: string;
  sectionName: string;
  totalStudents: number;
  paidCount: number;
  unpaidCount: number;
  partialCount: number;
  totalFees: number;
  collectedAmount: number;
  pendingAmount: number;
}

const FeesIntelligence: React.FC = () => {
  const [students, setStudents] = useState<Student[]>([]);
  const [feeStructure, setFeeStructure] = useState<FeeStructure[]>([]);
  const [studentFees, setStudentFees] = useState<StudentFee[]>([]);
  const [classes, setClasses] = useState<ClassData[]>([]);
  const [sections, setSections] = useState<SectionData[]>([]);
  const [loading, setLoading] = useState(true);
  const [breakdown, setBreakdown] = useState<ClassSectionBreakdown[]>([]);

  useEffect(() => {
    const unsubs = [
      dbOnValue('students', (data) => {
        const list = objectToArray(data) as Student[];
        setStudents(list.filter(s => s.status === 'active' || !s.status));
      }),
      dbOnValue('feeStructure', (data) => {
        setFeeStructure(objectToArray(data) as FeeStructure[]);
      }),
      dbOnValue('studentFees', (data) => {
        setStudentFees(objectToArray(data) as StudentFee[]);
      }),
      dbOnValue('classes', (data) => {
        setClasses(objectToArray(data) as ClassData[]);
      }),
      dbOnValue('sections', (data) => {
        setSections(objectToArray(data) as SectionData[]);
        setLoading(false);
      }),
    ];

    return () => unsubs.forEach(u => u());
  }, []);

  // Calculate breakdown whenever data changes
  useEffect(() => {
    if (students.length === 0 || classes.length === 0) return;

    const result: ClassSectionBreakdown[] = [];
    const classMap = new Map(classes.map(c => [c.id, c.name]));
    const sectionMap = new Map(sections.map(s => [s.id, { name: s.name, classId: s.classId }]));

    // Group students by class-section
    const groupedStudents: Record<string, Student[]> = {};
    students.forEach(student => {
      const key = `${student.classId}_${student.sectionId}`;
      if (!groupedStudents[key]) groupedStudents[key] = [];
      groupedStudents[key].push(student);
    });

    // Calculate for each class-section
    Object.entries(groupedStudents).forEach(([key, studentList]) => {
      const [classId, sectionId] = key.split('_');
      const className = classMap.get(classId) || 'Unknown';
      const sectionInfo = sectionMap.get(sectionId);
      const sectionName = sectionInfo?.name || 'Unknown';

      // Get fees for this class
      const classFees = feeStructure.filter(f => f.classId === classId || f.classId === 'all');
      const totalPerStudent = classFees.reduce((sum, f) => sum + f.amount, 0);
      const totalFees = totalPerStudent * studentList.length;

      // Calculate paid/unpaid
      let paidCount = 0;
      let unpaidCount = 0;
      let partialCount = 0;
      let collectedAmount = 0;

      studentList.forEach(student => {
        const studentPayments = studentFees.filter(sf => sf.studentId === student.id);
        const paidAmount = studentPayments
          .filter(p => p.status === 'paid')
          .reduce((sum, p) => sum + p.amount, 0);
        
        collectedAmount += paidAmount;

        if (paidAmount >= totalPerStudent && totalPerStudent > 0) {
          paidCount++;
        } else if (paidAmount > 0) {
          partialCount++;
        } else {
          unpaidCount++;
        }
      });

      result.push({
        classId,
        className,
        sectionId,
        sectionName,
        totalStudents: studentList.length,
        paidCount,
        unpaidCount,
        partialCount,
        totalFees,
        collectedAmount,
        pendingAmount: totalFees - collectedAmount,
      });
    });

    // Sort by class name
    result.sort((a, b) => a.className.localeCompare(b.className));
    setBreakdown(result);
  }, [students, feeStructure, studentFees, classes, sections]);

  // Calculate overall stats
  const totalStudents = students.length;
  const totalPaid = breakdown.reduce((sum, b) => sum + b.paidCount, 0);
  const totalUnpaid = breakdown.reduce((sum, b) => sum + b.unpaidCount, 0);
  const totalPartial = breakdown.reduce((sum, b) => sum + b.partialCount, 0);
  const totalFees = breakdown.reduce((sum, b) => sum + b.totalFees, 0);
  const totalCollected = breakdown.reduce((sum, b) => sum + b.collectedAmount, 0);
  const totalPending = breakdown.reduce((sum, b) => sum + b.pendingAmount, 0);

  // Chart data
  const pieData = [
    { name: 'Paid', value: totalPaid, color: 'hsl(142, 76%, 36%)' },
    { name: 'Partial', value: totalPartial, color: 'hsl(38, 92%, 50%)' },
    { name: 'Unpaid', value: totalUnpaid, color: 'hsl(0, 84%, 60%)' },
  ].filter(d => d.value > 0);

  // Pending by class chart data
  const pendingByClass: Record<string, number> = {};
  breakdown.forEach(b => {
    if (!pendingByClass[b.className]) pendingByClass[b.className] = 0;
    pendingByClass[b.className] += b.pendingAmount;
  });
  const barData = Object.entries(pendingByClass)
    .map(([name, amount]) => ({ name, amount }))
    .filter(d => d.amount > 0)
    .slice(0, 10);

  // Stacked bar data for paid/unpaid per class
  const stackedData = classes.map(c => {
    const classBreakdown = breakdown.filter(b => b.classId === c.id);
    return {
      name: c.name,
      paid: classBreakdown.reduce((sum, b) => sum + b.paidCount, 0),
      partial: classBreakdown.reduce((sum, b) => sum + b.partialCount, 0),
      unpaid: classBreakdown.reduce((sum, b) => sum + b.unpaidCount, 0),
    };
  }).filter(d => d.paid + d.partial + d.unpaid > 0);

  if (loading) {
    return (
      <AdminLayout>
        <div className="flex items-center justify-center h-64">
          <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <div className="space-y-6 animate-fade-in">
        {/* Header */}
        <div className="page-header">
          <div>
            <h1 className="page-title flex items-center gap-2">
              <TrendingUp className="w-6 h-6 text-primary" />
              Fees Intelligence Dashboard
            </h1>
            <p className="page-subtitle">Real-time fee collection analytics</p>
          </div>
          <button className="btn-secondary flex items-center gap-2">
            <Download className="w-4 h-4" />
            Export Report
          </button>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            title="Total Students"
            value={totalStudents}
            icon={Users}
            color="primary"
          />
          <StatCard
            title="Fully Paid"
            value={totalPaid}
            icon={CheckCircle}
            trend={(totalPaid / (totalStudents || 1)) * 100}
            trendLabel="of total"
            color="success"
          />
          <StatCard
            title="Partially Paid"
            value={totalPartial}
            icon={Clock}
            color="warning"
          />
          <StatCard
            title="Unpaid"
            value={totalUnpaid}
            icon={AlertCircle}
            color="destructive"
          />
        </div>

        {/* Amount Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-card border border-border rounded-xl p-6">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-xl bg-primary/10">
                <DollarSign className="w-6 h-6 text-primary" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Total Expected</p>
                <p className="text-2xl font-bold text-foreground">{formatCurrency(totalFees)}</p>
              </div>
            </div>
          </div>
          <div className="bg-card border border-border rounded-xl p-6">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-xl bg-success/10">
                <CheckCircle className="w-6 h-6 text-success" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Total Collected</p>
                <p className="text-2xl font-bold text-success">{formatCurrency(totalCollected)}</p>
              </div>
            </div>
            <div className="mt-3 h-2 bg-muted rounded-full overflow-hidden">
              <div
                className="h-full bg-success rounded-full transition-all"
                style={{ width: `${(totalCollected / (totalFees || 1)) * 100}%` }}
              />
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {((totalCollected / (totalFees || 1)) * 100).toFixed(1)}% collected
            </p>
          </div>
          <div className="bg-card border border-border rounded-xl p-6">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-xl bg-destructive/10">
                <AlertCircle className="w-6 h-6 text-destructive" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Total Pending</p>
                <p className="text-2xl font-bold text-destructive">{formatCurrency(totalPending)}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Charts Row */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Pie Chart */}
          <div className="bg-card border border-border rounded-xl p-6">
            <h3 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
              <PieChartIcon className="w-5 h-5" />
              Payment Status Distribution
            </h3>
            <div className="h-[300px]">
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
            </div>
          </div>

          {/* Bar Chart - Pending by Class */}
          <div className="bg-card border border-border rounded-xl p-6">
            <h3 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
              <BarChart3 className="w-5 h-5" />
              Pending Fees by Class
            </h3>
            <div className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={barData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="name" stroke="hsl(var(--muted-foreground))" fontSize={12} />
                  <YAxis stroke="hsl(var(--muted-foreground))" tickFormatter={(v) => `₹${v / 1000}k`} />
                  <Tooltip
                    formatter={(value: number) => formatCurrency(value)}
                    contentStyle={{
                      backgroundColor: 'hsl(var(--card))',
                      border: '1px solid hsl(var(--border))',
                      borderRadius: '8px',
                    }}
                  />
                  <Bar dataKey="amount" fill="hsl(var(--destructive))" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Stacked Bar Chart */}
        <div className="bg-card border border-border rounded-xl p-6">
          <h3 className="text-lg font-semibold text-foreground mb-4">
            Paid/Unpaid Students per Class
          </h3>
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stackedData}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="name" stroke="hsl(var(--muted-foreground))" fontSize={12} />
                <YAxis stroke="hsl(var(--muted-foreground))" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'hsl(var(--card))',
                    border: '1px solid hsl(var(--border))',
                    borderRadius: '8px',
                  }}
                />
                <Legend />
                <Bar dataKey="paid" stackId="a" fill="hsl(142, 76%, 36%)" name="Paid" />
                <Bar dataKey="partial" stackId="a" fill="hsl(38, 92%, 50%)" name="Partial" />
                <Bar dataKey="unpaid" stackId="a" fill="hsl(0, 84%, 60%)" name="Unpaid" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Class-Section Breakdown Table */}
        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <div className="p-4 border-b border-border">
            <h3 className="text-lg font-semibold text-foreground flex items-center gap-2">
              <Filter className="w-5 h-5" />
              Class & Section Breakdown
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Class</th>
                  <th>Section</th>
                  <th className="text-center">Students</th>
                  <th className="text-center">Paid</th>
                  <th className="text-center">Partial</th>
                  <th className="text-center">Unpaid</th>
                  <th className="text-right">Total Fees</th>
                  <th className="text-right">Collected</th>
                  <th className="text-right">Pending</th>
                </tr>
              </thead>
              <tbody>
                {breakdown.map((row) => (
                  <tr key={`${row.classId}_${row.sectionId}`}>
                    <td className="font-medium">{row.className}</td>
                    <td>{row.sectionName}</td>
                    <td className="text-center">{row.totalStudents}</td>
                    <td className="text-center">
                      <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-success/10 text-success font-medium">
                        {row.paidCount}
                      </span>
                    </td>
                    <td className="text-center">
                      <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-warning/10 text-warning font-medium">
                        {row.partialCount}
                      </span>
                    </td>
                    <td className="text-center">
                      <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-destructive/10 text-destructive font-medium">
                        {row.unpaidCount}
                      </span>
                    </td>
                    <td className="text-right font-medium">{formatCurrency(row.totalFees)}</td>
                    <td className="text-right text-success">{formatCurrency(row.collectedAmount)}</td>
                    <td className="text-right text-destructive font-medium">{formatCurrency(row.pendingAmount)}</td>
                  </tr>
                ))}
                {breakdown.length === 0 && (
                  <tr>
                    <td colSpan={9} className="text-center text-muted-foreground py-8">
                      No data available
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AdminLayout>
  );
};

export default FeesIntelligence;
