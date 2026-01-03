import React, { useEffect, useState } from 'react';
import { Plus, Edit2, Trash2, BookOpen, ArrowLeftRight } from 'lucide-react';
import AdminLayout from '@/layouts/AdminLayout';
import DataTable from '@/components/DataTable';
import Modal from '@/components/Modal';
import ConfirmDialog from '@/components/ConfirmDialog';
import { dbOnValue, dbPush, dbUpdate, dbRemove } from '@/services/firebase';
import { objectToArray, formatDate } from '@/utils/helpers';
import toast from 'react-hot-toast';

interface Book { id: string; title: string; author: string; isbn: string; category: string; quantity: number; available: number; }
interface BookIssue { id: string; bookId: string; studentId: string; issueDate: string; dueDate: string; returnDate?: string; status: 'issued' | 'returned' | 'overdue'; fine: number; }

const Library: React.FC = () => {
  const [books, setBooks] = useState<Book[]>([]);
  const [issues, setIssues] = useState<BookIssue[]>([]);
  const [students, setStudents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'books' | 'issues'>('books');
  const [isBookModalOpen, setIsBookModalOpen] = useState(false);
  const [isIssueModalOpen, setIsIssueModalOpen] = useState(false);
  const [editingBook, setEditingBook] = useState<Book | null>(null);
  const [bookFormData, setBookFormData] = useState({ title: '', author: '', isbn: '', category: '', quantity: 1 });
  const [issueFormData, setIssueFormData] = useState({ bookId: '', studentId: '', dueDate: '' });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    dbOnValue('books', (data) => { setBooks(objectToArray(data)); setLoading(false); });
    dbOnValue('bookIssues', (data) => setIssues(objectToArray(data)));
    dbOnValue('students', (data) => setStudents(objectToArray(data)));
  }, []);

  const getBookTitle = (id: string) => books.find(b => b.id === id)?.title || '-';
  const getStudentName = (id: string) => students.find(s => s.id === id)?.name || '-';

  const handleBookSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const data = { ...bookFormData, available: bookFormData.quantity };
      if (editingBook) { await dbUpdate(`books/${editingBook.id}`, bookFormData); } 
      else { await dbPush('books', { ...data, createdAt: new Date().toISOString() }); }
      toast.success(editingBook ? 'Updated' : 'Added');
      setIsBookModalOpen(false);
    } catch { toast.error('Failed'); }
    finally { setSaving(false); }
  };

  const handleIssueBook = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await dbPush('bookIssues', { ...issueFormData, issueDate: new Date().toISOString(), status: 'issued', fine: 0, createdAt: new Date().toISOString() });
      const book = books.find(b => b.id === issueFormData.bookId);
      if (book) await dbUpdate(`books/${book.id}`, { available: Math.max(0, book.available - 1) });
      toast.success('Book issued');
      setIsIssueModalOpen(false);
    } catch { toast.error('Failed'); }
    finally { setSaving(false); }
  };

  const handleReturn = async (issue: BookIssue) => {
    try {
      await dbUpdate(`bookIssues/${issue.id}`, { status: 'returned', returnDate: new Date().toISOString() });
      const book = books.find(b => b.id === issue.bookId);
      if (book) await dbUpdate(`books/${book.id}`, { available: book.available + 1 });
      toast.success('Book returned');
    } catch { toast.error('Failed'); }
  };

  const bookColumns = [
    { key: 'title', label: 'Title', sortable: true },
    { key: 'author', label: 'Author' },
    { key: 'isbn', label: 'ISBN' },
    { key: 'category', label: 'Category' },
    { key: 'quantity', label: 'Total' },
    { key: 'available', label: 'Available', render: (b: Book) => <span className={b.available > 0 ? 'text-success' : 'text-destructive'}>{b.available}</span> },
  ];

  const issueColumns = [
    { key: 'bookId', label: 'Book', render: (i: BookIssue) => getBookTitle(i.bookId) },
    { key: 'studentId', label: 'Student', render: (i: BookIssue) => getStudentName(i.studentId) },
    { key: 'issueDate', label: 'Issue Date', render: (i: BookIssue) => formatDate(i.issueDate) },
    { key: 'dueDate', label: 'Due Date', render: (i: BookIssue) => formatDate(i.dueDate) },
    { key: 'status', label: 'Status', render: (i: BookIssue) => <span className={`badge ${i.status === 'returned' ? 'badge-success' : i.status === 'overdue' ? 'badge-destructive' : 'badge-warning'}`}>{i.status}</span> },
  ];

  return (
    <AdminLayout>
      <div className="space-y-6 animate-fade-in">
        <div className="page-header"><div><h1 className="page-title">Library</h1><p className="page-subtitle">Manage books and issues</p></div>
          <div className="flex gap-3"><button onClick={() => setIsIssueModalOpen(true)} className="btn-outline"><ArrowLeftRight className="w-4 h-4" />Issue Book</button><button onClick={() => { setEditingBook(null); setBookFormData({ title: '', author: '', isbn: '', category: '', quantity: 1 }); setIsBookModalOpen(true); }} className="btn-primary"><Plus className="w-4 h-4" />Add Book</button></div></div>
        <div className="flex gap-2 mb-4">{['books', 'issues'].map(tab => <button key={tab} onClick={() => setActiveTab(tab as any)} className={`px-4 py-2 rounded-lg text-sm font-medium ${activeTab === tab ? 'bg-primary text-primary-foreground' : 'bg-secondary'}`}>{tab === 'books' ? 'Books' : 'Issued Books'}</button>)}</div>
        {activeTab === 'books' ? <DataTable data={books} columns={bookColumns} loading={loading} actions={(book) => <button onClick={() => { setEditingBook(book); setBookFormData(book); setIsBookModalOpen(true); }} className="p-2 hover:bg-secondary rounded-lg"><Edit2 className="w-4 h-4 text-primary" /></button>} /> :
          <DataTable data={issues} columns={issueColumns} loading={loading} actions={(issue) => issue.status === 'issued' && <button onClick={() => handleReturn(issue)} className="btn-sm btn-success">Return</button>} />}
        <Modal isOpen={isBookModalOpen} onClose={() => setIsBookModalOpen(false)} title={editingBook ? 'Edit Book' : 'Add Book'} size="md">
          <form onSubmit={handleBookSubmit} className="space-y-4">
            <div className="form-group"><label className="form-label">Title *</label><input type="text" value={bookFormData.title} onChange={(e) => setBookFormData({...bookFormData, title: e.target.value})} className="form-input" required /></div>
            <div className="grid grid-cols-2 gap-4">
              <div className="form-group"><label className="form-label">Author</label><input type="text" value={bookFormData.author} onChange={(e) => setBookFormData({...bookFormData, author: e.target.value})} className="form-input" /></div>
              <div className="form-group"><label className="form-label">ISBN</label><input type="text" value={bookFormData.isbn} onChange={(e) => setBookFormData({...bookFormData, isbn: e.target.value})} className="form-input" /></div>
              <div className="form-group"><label className="form-label">Category</label><input type="text" value={bookFormData.category} onChange={(e) => setBookFormData({...bookFormData, category: e.target.value})} className="form-input" /></div>
              <div className="form-group"><label className="form-label">Quantity</label><input type="number" value={bookFormData.quantity} onChange={(e) => setBookFormData({...bookFormData, quantity: Number(e.target.value)})} className="form-input" min={1} /></div>
            </div>
            <div className="flex justify-end gap-3 pt-4 border-t"><button type="button" onClick={() => setIsBookModalOpen(false)} className="btn-outline">Cancel</button><button type="submit" className="btn-primary" disabled={saving}>{saving ? 'Saving...' : 'Save'}</button></div>
          </form>
        </Modal>
        <Modal isOpen={isIssueModalOpen} onClose={() => setIsIssueModalOpen(false)} title="Issue Book" size="md">
          <form onSubmit={handleIssueBook} className="space-y-4">
            <div className="form-group"><label className="form-label">Book *</label><select value={issueFormData.bookId} onChange={(e) => setIssueFormData({...issueFormData, bookId: e.target.value})} className="form-select" required><option value="">Select Book</option>{books.filter(b => b.available > 0).map(b => <option key={b.id} value={b.id}>{b.title}</option>)}</select></div>
            <div className="form-group"><label className="form-label">Student *</label><select value={issueFormData.studentId} onChange={(e) => setIssueFormData({...issueFormData, studentId: e.target.value})} className="form-select" required><option value="">Select Student</option>{students.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></div>
            <div className="form-group"><label className="form-label">Due Date *</label><input type="date" value={issueFormData.dueDate} onChange={(e) => setIssueFormData({...issueFormData, dueDate: e.target.value})} className="form-input" required /></div>
            <div className="flex justify-end gap-3 pt-4 border-t"><button type="button" onClick={() => setIsIssueModalOpen(false)} className="btn-outline">Cancel</button><button type="submit" className="btn-primary" disabled={saving}>{saving ? 'Issuing...' : 'Issue'}</button></div>
          </form>
        </Modal>
      </div>
    </AdminLayout>
  );
};

export default Library;
