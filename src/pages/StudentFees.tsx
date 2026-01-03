import React, { useEffect, useState } from 'react';
import { DollarSign, CreditCard, CheckCircle, AlertCircle, Clock, FileText } from 'lucide-react';
import AdminLayout from '@/layouts/AdminLayout';
import Loader from '@/components/Loader';
import { useAuth } from '@/contexts/AuthContext';
import { dbOnValue } from '@/services/firebase';
import { objectToArray, formatDate, formatCurrency } from '@/utils/helpers';

interface FeeStructure {
  id: string;
  name: string;
  amount: number;
  type: string;
  classId: string;
  dueDate: string;
}

interface FeePayment {
  id: string;
  studentId: string;
  feeId: string;
  amount: number;
  paidDate: string;
  receiptNo: string;
  status: 'paid' | 'pending' | 'partial';
}

const StudentFees: React.FC = () => {
  const { user } = useAuth();
  const [feeStructure, setFeeStructure] = useState<FeeStructure[]>([]);
  const [payments, setPayments] = useState<FeePayment[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user?.id || !user?.classId) {
      setLoading(false);
      return;
    }

    const unsubs = [
      // Fee structure for student's class
      dbOnValue('feeStructure', (data) => {
        const allFees = objectToArray(data) as FeeStructure[];
        const myFees = allFees.filter(f => f.classId === user.classId || f.classId === 'all');
        setFeeStructure(myFees);
      }),
      
      // Student's payments
      dbOnValue('studentFees', (data) => {
        const allPayments = objectToArray(data) as FeePayment[];
        const myPayments = allPayments.filter(p => p.studentId === user.id);
        setPayments(myPayments);
        setLoading(false);
      }),
    ];

    return () => unsubs.forEach(u => u());
  }, [user]);

  // Calculate totals
  const totalFees = feeStructure.reduce((sum, f) => sum + f.amount, 0);
  const totalPaid = payments.filter(p => p.status === 'paid').reduce((sum, p) => sum + p.amount, 0);
  const pendingAmount = totalFees - totalPaid;

  if (loading) {
    return <AdminLayout><Loader text="Loading fee details..." /></AdminLayout>;
  }

  if (!user?.classId) {
    return (
      <AdminLayout>
        <div className="text-center py-12 text-muted-foreground">
          Please contact admin to assign your class.
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <div className="space-y-6 animate-fade-in">
        <div className="page-header">
          <div>
            <h1 className="page-title">Fee Status</h1>
            <p className="page-subtitle">View your fee structure and payment status</p>
          </div>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-card border border-border rounded-xl p-6">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-xl bg-primary/10">
                <DollarSign className="w-6 h-6 text-primary" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Total Fees</p>
                <p className="text-2xl font-bold text-foreground">{formatCurrency(totalFees)}</p>
              </div>
            </div>
          </div>

          <div className="bg-card border border-border rounded-xl p-6">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-xl bg-emerald-500/10">
                <CheckCircle className="w-6 h-6 text-emerald-500" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Total Paid</p>
                <p className="text-2xl font-bold text-emerald-500">{formatCurrency(totalPaid)}</p>
              </div>
            </div>
          </div>

          <div className="bg-card border border-border rounded-xl p-6">
            <div className="flex items-center gap-3">
              <div className={`p-3 rounded-xl ${pendingAmount > 0 ? 'bg-red-500/10' : 'bg-emerald-500/10'}`}>
                {pendingAmount > 0 ? (
                  <AlertCircle className="w-6 h-6 text-red-500" />
                ) : (
                  <CheckCircle className="w-6 h-6 text-emerald-500" />
                )}
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Pending Amount</p>
                <p className={`text-2xl font-bold ${pendingAmount > 0 ? 'text-red-500' : 'text-emerald-500'}`}>
                  {formatCurrency(pendingAmount)}
                </p>
              </div>
            </div>
          </div>
        </div>

        {pendingAmount > 0 && (
          <div className="bg-amber-500/10 border border-amber-500/20 rounded-xl p-4 flex items-center gap-3">
            <AlertCircle className="w-5 h-5 text-amber-500" />
            <p className="text-sm text-amber-600 dark:text-amber-400">
              You have pending fees of <strong>{formatCurrency(pendingAmount)}</strong>. Please pay at the school office.
            </p>
          </div>
        )}

        {/* Fee Structure */}
        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <div className="p-4 border-b border-border">
            <h2 className="font-semibold text-foreground flex items-center gap-2">
              <FileText className="w-5 h-5" />
              Fee Structure
            </h2>
          </div>
          <div className="divide-y divide-border">
            {feeStructure.length === 0 ? (
              <div className="p-8 text-center text-muted-foreground">
                No fee structure defined for your class.
              </div>
            ) : (
              feeStructure.map((fee) => {
                const payment = payments.find(p => p.feeId === fee.id);
                const isPaid = payment?.status === 'paid';
                const isOverdue = !isPaid && fee.dueDate && new Date(fee.dueDate) < new Date();

                return (
                  <div key={fee.id} className="p-4 flex items-center justify-between">
                    <div>
                      <p className="font-medium text-foreground">{fee.name}</p>
                      <p className="text-sm text-muted-foreground">{fee.type}</p>
                      {fee.dueDate && (
                        <p className={`text-xs ${isOverdue ? 'text-red-500' : 'text-muted-foreground'}`}>
                          <Clock className="w-3 h-3 inline mr-1" />
                          Due: {formatDate(fee.dueDate)}
                          {isOverdue && ' (Overdue)'}
                        </p>
                      )}
                    </div>
                    <div className="text-right">
                      <p className="font-semibold text-foreground">{formatCurrency(fee.amount)}</p>
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs ${
                        isPaid 
                          ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400'
                          : isOverdue
                            ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'
                            : 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400'
                      }`}>
                        {isPaid ? <CheckCircle className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                        {isPaid ? 'Paid' : isOverdue ? 'Overdue' : 'Pending'}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Payment History */}
        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <div className="p-4 border-b border-border">
            <h2 className="font-semibold text-foreground flex items-center gap-2">
              <CreditCard className="w-5 h-5" />
              Payment History
            </h2>
          </div>
          <div className="divide-y divide-border">
            {payments.filter(p => p.status === 'paid').length === 0 ? (
              <div className="p-8 text-center text-muted-foreground">
                No payment records found.
              </div>
            ) : (
              payments.filter(p => p.status === 'paid').map((payment) => {
                const fee = feeStructure.find(f => f.id === payment.feeId);
                
                return (
                  <div key={payment.id} className="p-4 flex items-center justify-between">
                    <div>
                      <p className="font-medium text-foreground">{fee?.name || 'Fee Payment'}</p>
                      <p className="text-sm text-muted-foreground">
                        Receipt: {payment.receiptNo || '-'}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Paid on: {formatDate(payment.paidDate)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-semibold text-emerald-500">{formatCurrency(payment.amount)}</p>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400">
                        <CheckCircle className="w-3 h-3" />
                        Paid
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </AdminLayout>
  );
};

export default StudentFees;
