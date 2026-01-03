import { useAuth } from '@/contexts/AuthContext';
import { useState, useEffect } from 'react';
import { dbOnValue } from '@/services/firebase';
import { objectToArray } from '@/utils/helpers';

interface ClassTeacherAssignment {
  id: string;
  classId: string;
  sectionId: string;
  teacherId: string;
  academicYear: string;
  isActive: boolean;
  assignedAt: string;
}

interface TeacherPermissions {
  assignedClassSections: { classId: string; sectionId: string }[];
  canAccessClass: (classId: string, sectionId?: string) => boolean;
  canMarkAttendance: (classId: string, sectionId: string) => boolean;
  canUploadMaterial: (classId: string, sectionId: string) => boolean;
  canViewStudents: (classId: string, sectionId: string) => boolean;
  isClassTeacher: boolean;
  loading: boolean;
}

export const useTeacherPermissions = (): TeacherPermissions => {
  const { user, isTeacher, isAdmin } = useAuth();
  const [assignments, setAssignments] = useState<ClassTeacherAssignment[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user?.id) {
      setLoading(false);
      return;
    }

    const unsub = dbOnValue('classTeachers', (data) => {
      const allAssignments = objectToArray(data) as ClassTeacherAssignment[];
      const myAssignments = allAssignments.filter(
        a => a.teacherId === user.id && a.isActive
      );
      setAssignments(myAssignments);
      setLoading(false);
    });

    return () => unsub();
  }, [user?.id]);

  const assignedClassSections = assignments.map(a => ({
    classId: a.classId,
    sectionId: a.sectionId,
  }));

  const canAccessClass = (classId: string, sectionId?: string): boolean => {
    if (isAdmin) return true;
    if (!isTeacher) return false;
    
    return assignments.some(a => 
      a.classId === classId && (!sectionId || a.sectionId === sectionId)
    );
  };

  const canMarkAttendance = (classId: string, sectionId: string): boolean => {
    if (isAdmin) return true;
    if (!isTeacher) return false;
    
    return assignments.some(a => 
      a.classId === classId && a.sectionId === sectionId
    );
  };

  const canUploadMaterial = (classId: string, sectionId: string): boolean => {
    if (isAdmin) return true;
    if (!isTeacher) return false;
    
    return assignments.some(a => 
      a.classId === classId && a.sectionId === sectionId
    );
  };

  const canViewStudents = (classId: string, sectionId: string): boolean => {
    if (isAdmin) return true;
    if (!isTeacher) return false;
    
    return assignments.some(a => 
      a.classId === classId && a.sectionId === sectionId
    );
  };

  return {
    assignedClassSections,
    canAccessClass,
    canMarkAttendance,
    canUploadMaterial,
    canViewStudents,
    isClassTeacher: assignments.length > 0,
    loading,
  };
};

export const useStudentPermissions = () => {
  const { user, isStudent } = useAuth();

  return {
    classId: user?.classId || '',
    sectionId: user?.sectionId || '',
    canView: isStudent,
    studentId: user?.id || '',
  };
};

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
