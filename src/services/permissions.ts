// Permission service for class teacher access control
import { dbGet, dbOnValue } from './firebase';

export interface ClassTeacherAssignment {
  id: string;
  classId: string;
  sectionId: string;
  teacherId: string;
  academicYear: string;
  isActive: boolean;
  assignedAt: string;
  assignedBy?: string;
}

// Cache for class teacher assignments
let assignmentsCache: ClassTeacherAssignment[] = [];
let cacheInitialized = false;

// Initialize real-time listener for class teacher assignments
export const initClassTeacherListener = () => {
  if (cacheInitialized) return;
  
  dbOnValue('classTeachers', (data) => {
    if (data) {
      assignmentsCache = Object.values(data) as ClassTeacherAssignment[];
    } else {
      assignmentsCache = [];
    }
    cacheInitialized = true;
  });
};

// Get current academic year
export const getAcademicYear = (): string => {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  
  // Academic year starts in April for Indian schools
  if (month >= 4) {
    return `${year}-${year + 1}`;
  }
  return `${year - 1}-${year}`;
};

// Check if a teacher can act as class teacher for a given class+section
export const canActAsClassTeacher = async (
  teacherId: string,
  classId: string,
  sectionId: string,
  academicYear?: string
): Promise<boolean> => {
  const year = academicYear || getAcademicYear();
  
  // Try cache first
  if (cacheInitialized && assignmentsCache.length > 0) {
    return assignmentsCache.some(
      a => a.teacherId === teacherId &&
           a.classId === classId &&
           a.sectionId === sectionId &&
           a.academicYear === year &&
           a.isActive
    );
  }
  
  // Fallback to direct fetch
  try {
    const data = await dbGet('classTeachers');
    if (!data) return false;
    
    const assignments = Object.values(data) as ClassTeacherAssignment[];
    return assignments.some(
      a => a.teacherId === teacherId &&
           a.classId === classId &&
           a.sectionId === sectionId &&
           a.academicYear === year &&
           a.isActive
    );
  } catch (error) {
    console.error('Error checking class teacher permission:', error);
    return false;
  }
};

// Get all class-section assignments for a teacher
export const getTeacherAssignments = async (
  teacherId: string,
  academicYear?: string
): Promise<{ classId: string; sectionId: string }[]> => {
  const year = academicYear || getAcademicYear();
  
  try {
    const data = await dbGet('classTeachers');
    if (!data) return [];
    
    const assignments = Object.values(data) as ClassTeacherAssignment[];
    return assignments
      .filter(a => a.teacherId === teacherId && a.academicYear === year && a.isActive)
      .map(a => ({ classId: a.classId, sectionId: a.sectionId }));
  } catch (error) {
    console.error('Error fetching teacher assignments:', error);
    return [];
  }
};

// Get class teacher for a specific class+section
export const getClassTeacher = async (
  classId: string,
  sectionId: string,
  academicYear?: string
): Promise<string | null> => {
  const year = academicYear || getAcademicYear();
  
  try {
    const data = await dbGet('classTeachers');
    if (!data) return null;
    
    const assignments = Object.values(data) as ClassTeacherAssignment[];
    const assignment = assignments.find(
      a => a.classId === classId &&
           a.sectionId === sectionId &&
           a.academicYear === year &&
           a.isActive
    );
    
    return assignment?.teacherId || null;
  } catch (error) {
    console.error('Error fetching class teacher:', error);
    return null;
  }
};

// Validate user can perform action (defensive check for service layer)
export const validateTeacherAction = async (
  userId: string,
  userRole: string,
  classId: string,
  sectionId: string,
  action: string
): Promise<{ allowed: boolean; error?: string }> => {
  // Admin can do anything
  if (userRole === 'admin') {
    return { allowed: true };
  }
  
  // Only teachers can perform teacher actions
  if (userRole !== 'teacher') {
    return { allowed: false, error: `Only teachers can ${action}` };
  }
  
  // Check if teacher is assigned to this class+section
  const canAct = await canActAsClassTeacher(userId, classId, sectionId);
  if (!canAct) {
    return { 
      allowed: false, 
      error: `You are not the class teacher for this class-section. Only assigned class teachers can ${action}.` 
    };
  }
  
  return { allowed: true };
};

// Check if student belongs to a class+section
export const validateStudentAccess = (
  studentClassId: string,
  studentSectionId: string,
  targetClassId: string,
  targetSectionId: string
): boolean => {
  return studentClassId === targetClassId && studentSectionId === targetSectionId;
};
