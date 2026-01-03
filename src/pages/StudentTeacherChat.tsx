import React, { useEffect, useState, useRef } from 'react';
import { Send, MessageCircle, User } from 'lucide-react';
import AdminLayout from '@/layouts/AdminLayout';
import Loader from '@/components/Loader';
import { useAuth } from '@/contexts/AuthContext';
import { dbOnValue, dbPush, dbGet } from '@/services/firebase';
import { objectToArray, formatDate } from '@/utils/helpers';
import toast from 'react-hot-toast';

interface Message {
  id: string;
  senderId: string;
  senderName: string;
  senderRole: 'student' | 'teacher';
  message: string;
  timestamp: string;
  read: boolean;
}

interface Student {
  id: string;
  name: string;
  classId: string;
  sectionId: string;
  profilePhoto?: string;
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
  photo?: string;
}

const StudentTeacherChat: React.FC = () => {
  const { user, isStudent, isTeacher, isAdmin } = useAuth();
  const [loading, setLoading] = useState(true);
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [chatPartner, setChatPartner] = useState<{ id: string; name: string; photo?: string } | null>(null);
  const [students, setStudents] = useState<Student[]>([]);
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // For students: get their class teacher
  // For teachers: get students in their assigned class-section
  useEffect(() => {
    if (!user?.id) return;

    const fetchData = async () => {
      if (isStudent && user.classId && user.sectionId) {
        // Find class teacher for this student
        const assignments = await dbGet('classTeachers');
        const assignmentList = objectToArray(assignments) as ClassTeacherAssignment[];
        const myClassTeacher = assignmentList.find(
          a => a.classId === user.classId && a.sectionId === user.sectionId && a.isActive
        );

        if (myClassTeacher) {
          const teachers = await dbGet('teachers');
          const teacherList = objectToArray(teachers) as Teacher[];
          const teacher = teacherList.find(t => t.id === myClassTeacher.teacherId);
          if (teacher) {
            setChatPartner({ id: teacher.id, name: teacher.name, photo: teacher.photo });
          }
        }
        setLoading(false);
      } else if (isTeacher) {
        // Find students in assigned class-sections
        const assignments = await dbGet('classTeachers');
        const assignmentList = objectToArray(assignments) as ClassTeacherAssignment[];
        const myAssignments = assignmentList.filter(a => a.teacherId === user.id && a.isActive);

        if (myAssignments.length > 0) {
          const studentsData = await dbGet('students');
          const studentList = objectToArray(studentsData) as Student[];
          const myStudents = studentList.filter(s =>
            myAssignments.some(a => a.classId === s.classId && a.sectionId === s.sectionId)
          );
          setStudents(myStudents);
        }
        setLoading(false);
      } else {
        setLoading(false);
      }
    };

    fetchData();
  }, [user, isStudent, isTeacher]);

  // Listen to messages
  useEffect(() => {
    if (!user?.id) return;

    let chatPath = '';
    if (isStudent && user.classId && user.sectionId) {
      chatPath = `chats/${user.classId}_${user.sectionId}/${user.id}`;
    } else if (isTeacher && selectedStudent) {
      chatPath = `chats/${selectedStudent.classId}_${selectedStudent.sectionId}/${selectedStudent.id}`;
    }

    if (!chatPath) return;

    const unsub = dbOnValue(chatPath, (data) => {
      const messageList = objectToArray(data) as Message[];
      setMessages(messageList.sort((a, b) => 
        new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
      ));
    });

    return () => unsub();
  }, [user, isStudent, isTeacher, selectedStudent]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSendMessage = async () => {
    if (!newMessage.trim()) return;

    let chatPath = '';
    if (isStudent && user?.classId && user?.sectionId) {
      chatPath = `chats/${user.classId}_${user.sectionId}/${user.id}`;
    } else if (isTeacher && selectedStudent) {
      chatPath = `chats/${selectedStudent.classId}_${selectedStudent.sectionId}/${selectedStudent.id}`;
    }

    if (!chatPath) {
      toast.error('Cannot send message');
      return;
    }

    setSending(true);
    try {
      await dbPush(chatPath, {
        senderId: user?.id,
        senderName: user?.name,
        senderRole: isStudent ? 'student' : 'teacher',
        message: newMessage.trim(),
        timestamp: new Date().toISOString(),
        read: false,
      });
      setNewMessage('');
    } catch (error) {
      toast.error('Failed to send message');
    } finally {
      setSending(false);
    }
  };

  if (loading) {
    return (
      <AdminLayout>
        <Loader text="Loading chat..." />
      </AdminLayout>
    );
  }

  // Student view
  if (isStudent) {
    if (!chatPartner) {
      return (
        <AdminLayout>
          <div className="flex flex-col items-center justify-center h-[60vh] text-center">
            <MessageCircle className="w-16 h-16 text-muted-foreground mb-4" />
            <h2 className="text-xl font-semibold text-foreground mb-2">No Class Teacher Assigned</h2>
            <p className="text-muted-foreground">Please contact the admin to assign a class teacher.</p>
          </div>
        </AdminLayout>
      );
    }

    return (
      <AdminLayout>
        <div className="h-[calc(100vh-8rem)] flex flex-col">
          {/* Chat Header */}
          <div className="bg-card border border-border rounded-t-xl p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
              {chatPartner.photo ? (
                <img src={chatPartner.photo} alt={chatPartner.name} className="w-full h-full rounded-full object-cover" />
              ) : (
                <User className="w-5 h-5 text-primary" />
              )}
            </div>
            <div>
              <h2 className="font-semibold text-foreground">{chatPartner.name}</h2>
              <p className="text-xs text-muted-foreground">Class Teacher</p>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto bg-muted/30 border-x border-border p-4 space-y-4">
            {messages.length === 0 ? (
              <div className="text-center text-muted-foreground py-8">
                Start a conversation with your class teacher
              </div>
            ) : (
              messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex ${msg.senderRole === 'student' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[70%] rounded-2xl px-4 py-2 ${
                      msg.senderRole === 'student'
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-card border border-border'
                    }`}
                  >
                    <p className="text-sm">{msg.message}</p>
                    <p className={`text-[10px] mt-1 ${
                      msg.senderRole === 'student' ? 'text-primary-foreground/70' : 'text-muted-foreground'
                    }`}>
                      {formatDate(msg.timestamp)}
                    </p>
                  </div>
                </div>
              ))
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Message Input */}
          <div className="bg-card border border-border rounded-b-xl p-4">
            <div className="flex gap-2">
              <input
                type="text"
                value={newMessage}
                onChange={(e) => setNewMessage(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && handleSendMessage()}
                placeholder="Type a message..."
                className="form-input flex-1"
              />
              <button
                onClick={handleSendMessage}
                disabled={sending || !newMessage.trim()}
                className="btn-primary px-4"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </AdminLayout>
    );
  }

  // Teacher view
  if (isTeacher) {
    return (
      <AdminLayout>
        <div className="h-[calc(100vh-8rem)] flex gap-4">
          {/* Student List */}
          <div className="w-80 bg-card border border-border rounded-xl overflow-hidden flex flex-col">
            <div className="p-4 border-b border-border">
              <h2 className="font-semibold text-foreground">My Students</h2>
              <p className="text-xs text-muted-foreground">{students.length} students</p>
            </div>
            <div className="flex-1 overflow-y-auto">
              {students.length === 0 ? (
                <div className="p-4 text-center text-muted-foreground text-sm">
                  No students assigned
                </div>
              ) : (
                students.map((student) => (
                  <button
                    key={student.id}
                    onClick={() => {
                      setSelectedStudent(student);
                      setChatPartner({ id: student.id, name: student.name, photo: student.profilePhoto });
                    }}
                    className={`w-full p-3 flex items-center gap-3 hover:bg-muted/50 transition-colors ${
                      selectedStudent?.id === student.id ? 'bg-muted' : ''
                    }`}
                  >
                    <div className="w-10 h-10 rounded-full bg-secondary flex items-center justify-center">
                      {student.profilePhoto ? (
                        <img src={student.profilePhoto} alt={student.name} className="w-full h-full rounded-full object-cover" />
                      ) : (
                        <span className="text-sm font-medium">{student.name.charAt(0)}</span>
                      )}
                    </div>
                    <div className="text-left">
                      <p className="font-medium text-foreground text-sm">{student.name}</p>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>

          {/* Chat Area */}
          <div className="flex-1 flex flex-col">
            {!selectedStudent ? (
              <div className="flex-1 flex items-center justify-center bg-card border border-border rounded-xl">
                <div className="text-center">
                  <MessageCircle className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
                  <p className="text-muted-foreground">Select a student to start chatting</p>
                </div>
              </div>
            ) : (
              <>
                <div className="bg-card border border-border rounded-t-xl p-4 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-secondary flex items-center justify-center">
                    {selectedStudent.profilePhoto ? (
                      <img src={selectedStudent.profilePhoto} alt={selectedStudent.name} className="w-full h-full rounded-full object-cover" />
                    ) : (
                      <span className="text-sm font-medium">{selectedStudent.name.charAt(0)}</span>
                    )}
                  </div>
                  <div>
                    <h2 className="font-semibold text-foreground">{selectedStudent.name}</h2>
                    <p className="text-xs text-muted-foreground">Student</p>
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto bg-muted/30 border-x border-border p-4 space-y-4">
                  {messages.length === 0 ? (
                    <div className="text-center text-muted-foreground py-8">
                      No messages yet
                    </div>
                  ) : (
                    messages.map((msg) => (
                      <div
                        key={msg.id}
                        className={`flex ${msg.senderRole === 'teacher' ? 'justify-end' : 'justify-start'}`}
                      >
                        <div
                          className={`max-w-[70%] rounded-2xl px-4 py-2 ${
                            msg.senderRole === 'teacher'
                              ? 'bg-primary text-primary-foreground'
                              : 'bg-card border border-border'
                          }`}
                        >
                          <p className="text-sm">{msg.message}</p>
                          <p className={`text-[10px] mt-1 ${
                            msg.senderRole === 'teacher' ? 'text-primary-foreground/70' : 'text-muted-foreground'
                          }`}>
                            {formatDate(msg.timestamp)}
                          </p>
                        </div>
                      </div>
                    ))
                  )}
                  <div ref={messagesEndRef} />
                </div>

                <div className="bg-card border border-border rounded-b-xl p-4">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newMessage}
                      onChange={(e) => setNewMessage(e.target.value)}
                      onKeyPress={(e) => e.key === 'Enter' && handleSendMessage()}
                      placeholder="Type a message..."
                      className="form-input flex-1"
                    />
                    <button
                      onClick={handleSendMessage}
                      disabled={sending || !newMessage.trim()}
                      className="btn-primary px-4"
                    >
                      <Send className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </AdminLayout>
    );
  }

  return null;
};

export default StudentTeacherChat;
