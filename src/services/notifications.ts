// Notification service
import { ref, push, set, update, query, orderByChild, equalTo, get } from 'firebase/database';
import { database, dbGet } from './firebase';

export interface Notification {
  id: string;
  userId: string;
  type: 'quiz_published' | 'quiz_start' | 'material_uploaded' | 'answer_sheet_uploaded' | 'marks_published' | 'general';
  title: string;
  message: string;
  link?: string;
  isRead: boolean;
  createdAt: string;
  metadata?: Record<string, any>;
}

// Create a notification for a user
export const createNotification = async (
  userId: string,
  type: Notification['type'],
  title: string,
  message: string,
  link?: string,
  metadata?: Record<string, any>
): Promise<void> => {
  try {
    const notifRef = push(ref(database, `notifications/${userId}`));
    const notification: Notification = {
      id: notifRef.key!,
      userId,
      type,
      title,
      message,
      link,
      isRead: false,
      createdAt: new Date().toISOString(),
      metadata,
    };
    await set(notifRef, notification);
  } catch (error) {
    console.error('Failed to create notification:', error);
  }
};

// Create notifications for all students in a class+section
export const notifyClassStudents = async (
  classId: string,
  sectionId: string,
  type: Notification['type'],
  title: string,
  message: string,
  link?: string,
  metadata?: Record<string, any>
): Promise<void> => {
  try {
    const students = await dbGet('students');
    if (!students) return;
    
    const studentList = Object.values(students) as any[];
    const targetStudents = studentList.filter(
      s => s.classId === classId && 
           s.sectionId === sectionId && 
           s.status === 'active'
    );
    
    const promises = targetStudents.map(student =>
      createNotification(student.id, type, title, message, link, metadata)
    );
    
    await Promise.all(promises);
  } catch (error) {
    console.error('Failed to notify class students:', error);
  }
};

// Mark notification as read
export const markNotificationRead = async (userId: string, notificationId: string): Promise<void> => {
  try {
    await update(ref(database, `notifications/${userId}/${notificationId}`), {
      isRead: true,
      readAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error('Failed to mark notification as read:', error);
  }
};

// Mark all notifications as read
export const markAllNotificationsRead = async (userId: string): Promise<void> => {
  try {
    const notifications = await dbGet(`notifications/${userId}`);
    if (!notifications) return;
    
    const updates: Record<string, any> = {};
    Object.keys(notifications).forEach(key => {
      updates[`notifications/${userId}/${key}/isRead`] = true;
      updates[`notifications/${userId}/${key}/readAt`] = new Date().toISOString();
    });
    
    await update(ref(database), updates);
  } catch (error) {
    console.error('Failed to mark all notifications as read:', error);
  }
};

// Notification helpers
export const notifications = {
  quizPublished: (classId: string, sectionId: string, quizTitle: string, quizId: string) =>
    notifyClassStudents(
      classId,
      sectionId,
      'quiz_published',
      'New Quiz Published',
      `A new quiz "${quizTitle}" has been published for your class.`,
      `/my-quizzes`,
      { quizId, quizTitle }
    ),
  
  quizStarting: (classId: string, sectionId: string, quizTitle: string, quizId: string) =>
    notifyClassStudents(
      classId,
      sectionId,
      'quiz_start',
      'Quiz Starting Now',
      `The quiz "${quizTitle}" is now available. Good luck!`,
      `/my-quizzes`,
      { quizId, quizTitle }
    ),
  
  materialUploaded: (classId: string, sectionId: string, materialTitle: string, materialId: string) =>
    notifyClassStudents(
      classId,
      sectionId,
      'material_uploaded',
      'New Study Material',
      `New study material "${materialTitle}" has been uploaded.`,
      `/my-materials`,
      { materialId, materialTitle }
    ),
  
  answerSheetUploaded: (studentId: string, examTitle: string, examId: string) =>
    createNotification(
      studentId,
      'answer_sheet_uploaded',
      'Answer Sheet Uploaded',
      `Your answer sheet for "${examTitle}" has been uploaded by your teacher.`,
      `/my-exams`,
      { examId, examTitle }
    ),
  
  marksPublished: (studentId: string, examTitle: string, examId: string, marks: number) =>
    createNotification(
      studentId,
      'marks_published',
      'Marks Published',
      `Your marks for "${examTitle}" have been published. You scored ${marks}.`,
      `/my-exams`,
      { examId, examTitle, marks }
    ),
};
