import React, { useEffect, useState } from 'react';
import { Bell, AlertTriangle, Calendar, Check } from 'lucide-react';
import AdminLayout from '@/layouts/AdminLayout';
import Loader from '@/components/Loader';
import { dbOnValue, dbUpdate } from '@/services/firebase';
import { objectToArray, formatDate } from '@/utils/helpers';
import { useAuth } from '@/contexts/AuthContext';

interface Notice {
  id: string;
  title: string;
  message: string;
  target: 'All' | 'Class';
  classId?: string;
  sectionId?: string;
  createdBy: string;
  createdAt: string;
  expiryDate?: string;
  priority: 'Normal' | 'Urgent';
}

const StudentNotices: React.FC = () => {
  const { user } = useAuth();
  const [notices, setNotices] = useState<Notice[]>([]);
  const [readNotices, setReadNotices] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user?.id) {
      setLoading(false);
      return;
    }

    const unsub = dbOnValue('notices', (data) => {
      const allNotices = objectToArray(data) as Notice[];
      
      // Filter notices for this student
      const myNotices = allNotices.filter(n => {
        // Check if not expired
        if (n.expiryDate && new Date(n.expiryDate) < new Date()) return false;
        
        // If target is All, show to everyone
        if (n.target === 'All') return true;
        
        // If target is Class, check classId and sectionId
        if (n.target === 'Class') {
          return n.classId === user.classId && 
                 (!n.sectionId || n.sectionId === user.sectionId);
        }
        
        return false;
      });

      // Sort by priority and date
      myNotices.sort((a, b) => {
        if (a.priority === 'Urgent' && b.priority !== 'Urgent') return -1;
        if (b.priority === 'Urgent' && a.priority !== 'Urgent') return 1;
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });

      setNotices(myNotices);
      setLoading(false);
    });

    // Load read receipts
    dbOnValue(`noticeReads`, (data) => {
      if (data) {
        const reads = new Set<string>();
        Object.entries(data).forEach(([noticeId, readData]: any) => {
          if (readData[user.id]) {
            reads.add(noticeId);
          }
        });
        setReadNotices(reads);
      }
    });

    return () => unsub();
  }, [user]);

  const markAsRead = async (noticeId: string) => {
    if (!user?.id || readNotices.has(noticeId)) return;

    try {
      await dbUpdate(`noticeReads/${noticeId}/${user.id}`, {
        readAt: new Date().toISOString()
      });
      setReadNotices(prev => new Set([...prev, noticeId]));
    } catch (error) {
      console.error('Failed to mark as read:', error);
    }
  };

  if (loading) {
    return <AdminLayout><Loader text="Loading notices..." /></AdminLayout>;
  }

  const urgentNotices = notices.filter(n => n.priority === 'Urgent');
  const normalNotices = notices.filter(n => n.priority === 'Normal');
  const unreadCount = notices.filter(n => !readNotices.has(n.id)).length;

  return (
    <AdminLayout>
      <div className="space-y-6 animate-fade-in">
        <div className="page-header">
          <div>
            <h1 className="page-title">Notices</h1>
            <p className="page-subtitle">
              {unreadCount > 0 ? `${unreadCount} unread notice${unreadCount > 1 ? 's' : ''}` : 'All caught up!'}
            </p>
          </div>
        </div>

        {/* Urgent Notices */}
        {urgentNotices.length > 0 && (
          <div className="space-y-3">
            <h2 className="text-sm font-medium text-destructive flex items-center gap-2">
              <AlertTriangle className="w-4 h-4" />
              Urgent
            </h2>
            {urgentNotices.map((notice) => (
              <div
                key={notice.id}
                onClick={() => markAsRead(notice.id)}
                className={`p-4 border-l-4 border-destructive rounded-lg cursor-pointer transition-colors ${
                  readNotices.has(notice.id)
                    ? 'bg-card border-border'
                    : 'bg-destructive/5 border-destructive'
                }`}
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <h3 className="font-semibold text-foreground">{notice.title}</h3>
                      {readNotices.has(notice.id) && (
                        <Check className="w-4 h-4 text-green-500" />
                      )}
                    </div>
                    <p className="text-sm text-muted-foreground mt-1">{notice.message}</p>
                    <p className="text-xs text-muted-foreground mt-2 flex items-center gap-1">
                      <Calendar className="w-3 h-3" />
                      {formatDate(notice.createdAt)}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Normal Notices */}
        <div className="space-y-3">
          {urgentNotices.length > 0 && normalNotices.length > 0 && (
            <h2 className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              <Bell className="w-4 h-4" />
              All Notices
            </h2>
          )}
          {normalNotices.map((notice) => (
            <div
              key={notice.id}
              onClick={() => markAsRead(notice.id)}
              className={`p-4 border rounded-xl cursor-pointer transition-colors ${
                readNotices.has(notice.id)
                  ? 'bg-card border-border'
                  : 'bg-primary/5 border-primary/20'
              }`}
            >
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <h3 className="font-semibold text-foreground">{notice.title}</h3>
                    {readNotices.has(notice.id) && (
                      <Check className="w-4 h-4 text-green-500" />
                    )}
                    {!readNotices.has(notice.id) && (
                      <span className="w-2 h-2 rounded-full bg-primary" />
                    )}
                  </div>
                  <p className="text-sm text-muted-foreground mt-1">{notice.message}</p>
                  <p className="text-xs text-muted-foreground mt-2 flex items-center gap-1">
                    <Calendar className="w-3 h-3" />
                    {formatDate(notice.createdAt)}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>

        {notices.length === 0 && (
          <div className="text-center py-12 text-muted-foreground">
            <Bell className="w-12 h-12 mx-auto mb-4 opacity-30" />
            No notices at the moment.
          </div>
        )}
      </div>
    </AdminLayout>
  );
};

export default StudentNotices;
