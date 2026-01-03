import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';

interface ProtectedRouteProps {
  children: React.ReactNode;
  adminOnly?: boolean;
}

const STUDENT_ALLOWED_ROUTES = [
  '/student-dashboard',
  '/my-attendance',
  '/my-marks',
  '/my-materials',
  '/my-notices',
  '/my-fees',
  '/my-chat',
  '/student-profile',
];

const TEACHER_ALLOWED_ROUTES = [
  '/dashboard',
  '/students',
  '/attendance',
  '/timetable',
  '/exams',
  '/marks',
  '/leaves',
  '/study-materials',
  '/profile',
  '/teacher-chat',
];

const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children, adminOnly = false }) => {
  const { isAuthenticated, isAdmin, isTeacher, isStudent } = useAuth();
  const location = useLocation();

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  // Admin can access everything except student-only routes
  if (isAdmin && !STUDENT_ALLOWED_ROUTES.includes(location.pathname)) {
    return <>{children}</>;
  }

  // Admin-only route check
  if (adminOnly && !isAdmin) {
    return <Navigate to={isStudent ? '/student-dashboard' : '/dashboard'} replace />;
  }

  // Student route restrictions
  if (isStudent) {
    if (!STUDENT_ALLOWED_ROUTES.includes(location.pathname)) {
      return <Navigate to="/student-dashboard" replace />;
    }
  }

  // Teacher route restrictions
  if (isTeacher) {
    if (STUDENT_ALLOWED_ROUTES.includes(location.pathname)) {
      return <Navigate to="/dashboard" replace />;
    }
  }

  return <>{children}</>;
};

export default ProtectedRoute;
