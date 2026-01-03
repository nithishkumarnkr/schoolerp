// Audit logging service
import { ref, push, set } from 'firebase/database';
import { database } from './firebase';

export interface AuditLogEntry {
  id: string;
  action: string;
  module: string;
  targetPath: string;
  userId: string;
  userRole: string;
  userName: string;
  timestamp: string;
  metadata?: Record<string, any>;
  ipAddress?: string;
}

export type AuditAction = 
  | 'create' | 'update' | 'delete' | 'soft_delete' | 'restore'
  | 'quiz_create' | 'quiz_publish' | 'quiz_edit' | 'quiz_delete'
  | 'quiz_submit' | 'quiz_evaluate'
  | 'exam_create' | 'exam_upload' | 'exam_marks_entry' | 'exam_publish'
  | 'material_upload' | 'material_edit' | 'material_delete'
  | 'attendance_mark' | 'attendance_update'
  | 'login' | 'logout'
  | 'permission_denied';

export const logAuditEntry = async (
  action: AuditAction,
  module: string,
  targetPath: string,
  metadata?: Record<string, any>
): Promise<void> => {
  try {
    const user = JSON.parse(localStorage.getItem('schoolsync_user') || '{}');
    
    const auditRef = push(ref(database, 'auditLogs'));
    const entry: AuditLogEntry = {
      id: auditRef.key!,
      action,
      module,
      targetPath,
      userId: user.id || 'unknown',
      userRole: user.role || 'unknown',
      userName: user.name || user.username || 'unknown',
      timestamp: new Date().toISOString(),
      metadata,
    };
    
    await set(auditRef, entry);
  } catch (error) {
    console.error('Failed to log audit entry:', error);
    // Don't throw - audit logging should not break main functionality
  }
};

// Convenience methods for common audit actions
export const auditLog = {
  // Quiz actions
  quizCreate: (quizId: string, quizTitle: string, classId: string, sectionId: string) =>
    logAuditEntry('quiz_create', 'quizzes', `quizzes/${quizId}`, { quizTitle, classId, sectionId }),
  
  quizPublish: (quizId: string, quizTitle: string) =>
    logAuditEntry('quiz_publish', 'quizzes', `quizzes/${quizId}`, { quizTitle }),
  
  quizEdit: (quizId: string, changes: Record<string, any>) =>
    logAuditEntry('quiz_edit', 'quizzes', `quizzes/${quizId}`, { changes }),
  
  quizDelete: (quizId: string, quizTitle: string) =>
    logAuditEntry('quiz_delete', 'quizzes', `quizzes/${quizId}`, { quizTitle }),
  
  quizSubmit: (quizId: string, studentId: string, submissionId: string) =>
    logAuditEntry('quiz_submit', 'quizSubmissions', `quizSubmissions/${quizId}/${submissionId}`, { studentId }),
  
  quizEvaluate: (quizId: string, studentId: string, marks: number) =>
    logAuditEntry('quiz_evaluate', 'quizSubmissions', `quizSubmissions/${quizId}`, { studentId, marks }),
  
  // Exam actions
  examCreate: (examId: string, examTitle: string, classId: string, sectionId: string) =>
    logAuditEntry('exam_create', 'exams', `exams/${examId}`, { examTitle, classId, sectionId }),
  
  examUpload: (examId: string, studentId: string, fileUrl: string) =>
    logAuditEntry('exam_upload', 'examSubmissions', `examSubmissions/${examId}/${studentId}`, { fileUrl }),
  
  examMarksEntry: (examId: string, studentId: string, marks: number) =>
    logAuditEntry('exam_marks_entry', 'examSubmissions', `examSubmissions/${examId}/${studentId}`, { marks }),
  
  examPublish: (examId: string, examTitle: string) =>
    logAuditEntry('exam_publish', 'exams', `exams/${examId}`, { examTitle }),
  
  // Study materials
  materialUpload: (materialId: string, title: string, classId: string, sectionId: string) =>
    logAuditEntry('material_upload', 'studyMaterials', `studyMaterials/${materialId}`, { title, classId, sectionId }),
  
  materialEdit: (materialId: string, title: string) =>
    logAuditEntry('material_edit', 'studyMaterials', `studyMaterials/${materialId}`, { title }),
  
  materialDelete: (materialId: string, title: string) =>
    logAuditEntry('material_delete', 'studyMaterials', `studyMaterials/${materialId}`, { title }),
  
  // Attendance
  attendanceMark: (date: string, classId: string, sectionId: string, studentCount: number) =>
    logAuditEntry('attendance_mark', 'attendance', `attendance/${date}/${classId}/${sectionId}`, { studentCount }),
  
  // Permission denied
  permissionDenied: (action: string, targetPath: string, reason: string) =>
    logAuditEntry('permission_denied', 'security', targetPath, { action, reason }),
};
