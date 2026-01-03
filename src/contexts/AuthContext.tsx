import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { dbGet } from '@/services/firebase';

export type UserRole = 'admin' | 'teacher' | 'student';

interface User {
  id: string;
  username: string;
  name: string;
  role: UserRole;
  loginTime: string;
  assignedClasses?: string[];
  assignedSubjects?: string[];
  classId?: string;
  sectionId?: string;
  groupId?: string;
}

interface AuthContextType {
  user: User | null;
  login: (username: string, password: string, role: UserRole) => Promise<{ success: boolean; error?: string }>;
  logout: () => void;
  isAuthenticated: boolean;
  isAdmin: boolean;
  isTeacher: boolean;
  isStudent: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const ADMIN_CREDENTIALS = {
  username: 'admin',
  password: 'admin123',
};

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    const storedUser = localStorage.getItem('schoolsync_user');
    if (storedUser) {
      try {
        setUser(JSON.parse(storedUser));
      } catch {
        localStorage.removeItem('schoolsync_user');
      }
    }
  }, []);

  const login = async (username: string, password: string, role: UserRole): Promise<{ success: boolean; error?: string }> => {
    if (role === 'admin') {
      if (username === ADMIN_CREDENTIALS.username && password === ADMIN_CREDENTIALS.password) {
        const userData: User = {
          id: 'admin',
          username,
          name: 'Administrator',
          role: 'admin',
          loginTime: new Date().toISOString(),
        };
        setUser(userData);
        localStorage.setItem('schoolsync_user', JSON.stringify(userData));
        return { success: true };
      }
      return { success: false, error: 'Invalid admin credentials' };
    }

    if (role === 'teacher') {
      // Teacher login - fetch from Firebase
      try {
        const teachers = await dbGet('teachers');
        if (!teachers) {
          return { success: false, error: 'No teachers found in system' };
        }

        const teacherList = Object.values(teachers) as any[];
        const teacher = teacherList.find(
          (t: any) => t.username === username && t.password === password && !t.isDeleted
        );

        if (!teacher) {
          return { success: false, error: 'Invalid username or password' };
        }

        if (teacher.status !== 'Active') {
          return { success: false, error: 'Your account is inactive. Please contact administrator.' };
        }

        const userData: User = {
          id: teacher.id,
          username: teacher.username,
          name: teacher.name,
          role: 'teacher',
          loginTime: new Date().toISOString(),
          assignedClasses: teacher.assignedClasses || [],
          assignedSubjects: teacher.assignedSubjects || teacher.subjects || [],
        };
        setUser(userData);
        localStorage.setItem('schoolsync_user', JSON.stringify(userData));
        return { success: true };
      } catch (error) {
        console.error('Login error:', error);
        return { success: false, error: 'Login failed. Please try again.' };
      }
    }

    if (role === 'student') {
      // Student login - fetch from Firebase
      try {
        const students = await dbGet('students');
        if (!students) {
          return { success: false, error: 'No students found in system' };
        }

        const studentList = Object.values(students) as any[];
        const student = studentList.find(
          (s: any) => s.username === username && s.password === password
        );

        if (!student) {
          return { success: false, error: 'Invalid username or password' };
        }

        if (student.status !== 'active') {
          return { success: false, error: 'Your account is inactive. Please contact administrator.' };
        }

        const userData: User = {
          id: student.id,
          username: student.username,
          name: student.name,
          role: 'student',
          loginTime: new Date().toISOString(),
          classId: student.classId,
          sectionId: student.sectionId,
          groupId: student.groupId,
        };
        setUser(userData);
        localStorage.setItem('schoolsync_user', JSON.stringify(userData));
        return { success: true };
      } catch (error) {
        console.error('Login error:', error);
        return { success: false, error: 'Login failed. Please try again.' };
      }
    }

    return { success: false, error: 'Invalid role selected' };
  };

  const logout = () => {
    setUser(null);
    localStorage.removeItem('schoolsync_user');
  };

  return (
    <AuthContext.Provider 
      value={{ 
        user, 
        login, 
        logout, 
        isAuthenticated: !!user,
        isAdmin: user?.role === 'admin',
        isTeacher: user?.role === 'teacher',
        isStudent: user?.role === 'student',
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
