import { Toaster } from "react-hot-toast";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import ProtectedRoute from "@/components/ProtectedRoute";
import { useEffect } from "react";
import { initializeMasterData } from "@/hooks/useMasterData";
import { initClassTeacherListener } from "@/services/permissions";

import Login from "@/pages/Login";
import Dashboard from "@/pages/Dashboard";
import Students from "@/pages/Students";
import Teachers from "@/pages/Teachers";
import ClassTeachers from "@/pages/ClassTeachers";
import Staff from "@/pages/Staff";
import Classes from "@/pages/Classes";
import Sections from "@/pages/Sections";
import Subjects from "@/pages/Subjects";
import Attendance from "@/pages/Attendance";
import Timetable from "@/pages/Timetable";
import Exams from "@/pages/Exams";
import ExamManagement from "@/pages/ExamManagement";
import QuizManagement from "@/pages/QuizManagement";
import StudentQuizzes from "@/pages/StudentQuizzes";
import StudentExams from "@/pages/StudentExams";
import StudentMaterials from "@/pages/StudentMaterials";
import StudentAttendance from "@/pages/StudentAttendance";
import StudentFees from "@/pages/StudentFees";
import Marks from "@/pages/Marks";
import Fees from "@/pages/Fees";
import Payments from "@/pages/Payments";
import Library from "@/pages/Library";
import Transport from "@/pages/Transport";
import Hostel from "@/pages/Hostel";
import Inventory from "@/pages/Inventory";
import Notices from "@/pages/Notices";
import Certificates from "@/pages/Certificates";
import Reports from "@/pages/Reports";
import Settings from "@/pages/Settings";
import Leaves from "@/pages/Leaves";
import TCRecords from "@/pages/TCRecords";
import StudyMaterials from "@/pages/StudyMaterials";
import TeacherProfile from "@/pages/TeacherProfile";
import StudentDashboard from "@/pages/StudentDashboard";
import StudentTeacherChat from "@/pages/StudentTeacherChat";
import StudentTeachers from "@/pages/StudentTeachers";

const queryClient = new QueryClient();

// Smart redirect component based on role
const SmartRedirect = () => {
  const { isStudent, isTeacher, isAdmin, isAuthenticated } = useAuth();
  
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (isStudent) return <Navigate to="/student-dashboard" replace />;
  return <Navigate to="/dashboard" replace />;
};

const AppContent = () => {
  useEffect(() => {
    initializeMasterData();
    initClassTeacherListener();
  }, []);

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/" element={<SmartRedirect />} />
        
        {/* ========== ADMIN & TEACHER SHARED ROUTES ========== */}
        <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
        <Route path="/attendance" element={<ProtectedRoute><Attendance /></ProtectedRoute>} />
        <Route path="/timetable" element={<ProtectedRoute><Timetable /></ProtectedRoute>} />
        <Route path="/leaves" element={<ProtectedRoute><Leaves /></ProtectedRoute>} />
        
        {/* Teacher Academic Operations */}
        <Route path="/study-materials" element={<ProtectedRoute><StudyMaterials /></ProtectedRoute>} />
        <Route path="/quizzes" element={<ProtectedRoute><QuizManagement /></ProtectedRoute>} />
        <Route path="/exam-management" element={<ProtectedRoute><ExamManagement /></ProtectedRoute>} />
        <Route path="/students" element={<ProtectedRoute><Students /></ProtectedRoute>} />
        <Route path="/marks" element={<ProtectedRoute><Marks /></ProtectedRoute>} />
        <Route path="/exams" element={<ProtectedRoute><Exams /></ProtectedRoute>} />
        <Route path="/profile" element={<ProtectedRoute><TeacherProfile /></ProtectedRoute>} />
        <Route path="/teacher-chat" element={<ProtectedRoute><StudentTeacherChat /></ProtectedRoute>} />
        
        {/* ========== ADMIN ONLY ROUTES ========== */}
        <Route path="/teachers" element={<ProtectedRoute adminOnly><Teachers /></ProtectedRoute>} />
        <Route path="/class-teachers" element={<ProtectedRoute adminOnly><ClassTeachers /></ProtectedRoute>} />
        <Route path="/staff" element={<ProtectedRoute adminOnly><Staff /></ProtectedRoute>} />
        <Route path="/classes" element={<ProtectedRoute adminOnly><Classes /></ProtectedRoute>} />
        <Route path="/sections" element={<ProtectedRoute adminOnly><Sections /></ProtectedRoute>} />
        <Route path="/subjects" element={<ProtectedRoute adminOnly><Subjects /></ProtectedRoute>} />
        <Route path="/fees" element={<ProtectedRoute adminOnly><Fees /></ProtectedRoute>} />
        <Route path="/payments" element={<ProtectedRoute adminOnly><Payments /></ProtectedRoute>} />
        <Route path="/library" element={<ProtectedRoute adminOnly><Library /></ProtectedRoute>} />
        <Route path="/transport" element={<ProtectedRoute adminOnly><Transport /></ProtectedRoute>} />
        <Route path="/hostel" element={<ProtectedRoute adminOnly><Hostel /></ProtectedRoute>} />
        <Route path="/inventory" element={<ProtectedRoute adminOnly><Inventory /></ProtectedRoute>} />
        <Route path="/notices" element={<ProtectedRoute adminOnly><Notices /></ProtectedRoute>} />
        <Route path="/certificates" element={<ProtectedRoute adminOnly><Certificates /></ProtectedRoute>} />
        <Route path="/tc-records" element={<ProtectedRoute adminOnly><TCRecords /></ProtectedRoute>} />
        <Route path="/reports" element={<ProtectedRoute adminOnly><Reports /></ProtectedRoute>} />
        <Route path="/settings" element={<ProtectedRoute adminOnly><Settings /></ProtectedRoute>} />
        
        {/* ========== STUDENT ONLY ROUTES ========== */}
        <Route path="/student-dashboard" element={<ProtectedRoute><StudentDashboard /></ProtectedRoute>} />
        <Route path="/my-attendance" element={<ProtectedRoute><StudentAttendance /></ProtectedRoute>} />
        <Route path="/my-materials" element={<ProtectedRoute><StudentMaterials /></ProtectedRoute>} />
        <Route path="/my-quizzes" element={<StudentQuizzes />} />
        <Route path="/my-exams" element={<ProtectedRoute><StudentExams /></ProtectedRoute>} />
        <Route path="/my-fees" element={<ProtectedRoute><StudentFees /></ProtectedRoute>} />
        <Route path="/my-timetable" element={<ProtectedRoute><Timetable /></ProtectedRoute>} />
        <Route path="/my-chat" element={<StudentTeacherChat />} />
        <Route path="/my-notices" element={<ProtectedRoute><StudentDashboard /></ProtectedRoute>} />
        <Route path="/my-teachers" element={<ProtectedRoute><StudentTeachers /></ProtectedRoute>} />
        <Route path="/student-profile" element={<ProtectedRoute><StudentDashboard /></ProtectedRoute>} />
        
        <Route path="*" element={<SmartRedirect />} />
      </Routes>
    </BrowserRouter>
  );
};

const App = () => (
  <QueryClientProvider client={queryClient}>
    <AuthProvider>
      <Toaster
        position="top-right"
        toastOptions={{
          duration: 3000,
          style: {
            background: 'hsl(var(--card))',
            color: 'hsl(var(--foreground))',
            border: '1px solid hsl(var(--border))',
          },
        }}
      />
      <AppContent />
    </AuthProvider>
  </QueryClientProvider>
);

export default App;
