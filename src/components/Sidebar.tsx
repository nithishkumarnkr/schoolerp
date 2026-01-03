import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import {
  LayoutDashboard,
  Users,
  GraduationCap,
  UserCog,
  School,
  Layers,
  BookOpen,
  ClipboardCheck,
  Calendar,
  FileText,
  Award,
  DollarSign,
  CreditCard,
  Bell,
  FileOutput,
  BarChart3,
  Settings,
  LogOut,
  ChevronLeft,
  ChevronRight,
  X,
  CalendarOff,
  FolderOpen,
  User,
  UserPlus,
  MessageCircle,
  HelpCircle,
  Clock,
  Briefcase,
} from 'lucide-react';

interface SidebarProps {
  isCollapsed: boolean;
  onToggle: () => void;
  isMobileOpen?: boolean;
  onMobileClose?: () => void;
}

interface MenuItem {
  icon: any;
  label: string;
  path: string;
}

// ADMIN SIDEBAR - System Controller
const adminMenuItems: MenuItem[] = [
  { icon: LayoutDashboard, label: 'Dashboard', path: '/dashboard' },
  // Academic Setup
  { icon: School, label: 'Classes', path: '/classes' },
  { icon: Layers, label: 'Sections', path: '/sections' },
  { icon: BookOpen, label: 'Subjects', path: '/subjects' },
  // Class Teacher Assignment (Most Important)
  { icon: UserPlus, label: 'Class Teachers', path: '/class-teachers' },
  // People Management
  { icon: GraduationCap, label: 'Teachers', path: '/teachers' },
  { icon: Users, label: 'Students', path: '/students' },
  { icon: UserCog, label: 'Staff', path: '/staff' },
  // Fees & Accounts (Admin Only)
  { icon: DollarSign, label: 'Fee Structure', path: '/fees' },
  { icon: CreditCard, label: 'Payments', path: '/payments' },
  // Exams & Results Control
  { icon: FileText, label: 'Exams Control', path: '/exams' },
  // Attendance Control
  { icon: ClipboardCheck, label: 'Attendance Control', path: '/attendance' },
  // TC & Certificates
  { icon: FileOutput, label: 'TC & Certificates', path: '/tc-records' },
  // Notices
  { icon: Bell, label: 'Notices', path: '/notices' },
  // Reports
  { icon: BarChart3, label: 'Reports', path: '/reports' },
  // Settings
  { icon: Settings, label: 'Settings', path: '/settings' },
];

// TEACHER SIDEBAR - Class Teacher Daily Operator
const teacherMenuItems: MenuItem[] = [
  { icon: LayoutDashboard, label: 'Dashboard', path: '/dashboard' },
  // Daily Operations (Only for assigned class+section)
  { icon: ClipboardCheck, label: 'Attendance', path: '/attendance' },
  { icon: FolderOpen, label: 'Study Materials', path: '/study-materials' },
  { icon: HelpCircle, label: 'Quizzes', path: '/quizzes' },
  { icon: FileText, label: 'Exams & Marks', path: '/exam-management' },
  // Student List (Read-only)
  { icon: Users, label: 'My Students', path: '/students' },
  // Communication
  { icon: MessageCircle, label: 'Student Chat', path: '/teacher-chat' },
  // Personal
  { icon: CalendarOff, label: 'Leave Requests', path: '/leaves' },
  { icon: Calendar, label: 'Timetable', path: '/timetable' },
  { icon: User, label: 'My Profile', path: '/profile' },
];

// STUDENT SIDEBAR - Consumer (View Only)
const studentMenuItems: MenuItem[] = [
  { icon: LayoutDashboard, label: 'Dashboard', path: '/student-dashboard' },
  { icon: GraduationCap, label: 'My Teachers', path: '/my-teachers' },
  { icon: ClipboardCheck, label: 'My Attendance', path: '/my-attendance' },
  { icon: FolderOpen, label: 'Study Materials', path: '/my-materials' },
  { icon: HelpCircle, label: 'Quizzes', path: '/my-quizzes' },
  { icon: Award, label: 'Exams & Results', path: '/my-exams' },
  { icon: DollarSign, label: 'Fee Status', path: '/my-fees' },
  { icon: Calendar, label: 'Timetable', path: '/my-timetable' },
  { icon: MessageCircle, label: 'Chat with Teacher', path: '/my-chat' },
];

const Sidebar: React.FC<SidebarProps> = ({ isCollapsed, onToggle, isMobileOpen, onMobileClose }) => {
  const { logout, user, isAdmin, isTeacher, isStudent } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const handleNavClick = () => {
    if (onMobileClose) onMobileClose();
  };

  // Get role-specific menu items
  const menuItems = isAdmin 
    ? adminMenuItems 
    : isTeacher 
      ? teacherMenuItems 
      : isStudent 
        ? studentMenuItems 
        : [];

  const getPanelLabel = () => {
    if (isAdmin) return 'Admin Panel';
    if (isTeacher) return 'Teacher Panel';
    if (isStudent) return 'Student Portal';
    return '';
  };

  return (
    <aside
      className={`fixed left-0 top-0 h-screen bg-sidebar z-40 transition-all duration-300 flex flex-col
        ${isCollapsed ? 'w-16' : 'w-56'}
        ${isMobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
      `}
    >
      {/* Header */}
      <div className="flex items-center justify-between p-3 border-b border-sidebar-border min-h-[60px]">
        {!isCollapsed && (
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-sidebar-primary flex items-center justify-center flex-shrink-0">
              <GraduationCap className="w-5 h-5 text-sidebar-primary-foreground" />
            </div>
            <div className="min-w-0">
              <h1 className="text-sm font-bold text-sidebar-foreground truncate">SchoolSync</h1>
              <p className="text-[10px] text-sidebar-muted truncate">{getPanelLabel()}</p>
            </div>
          </div>
        )}
        {isCollapsed && (
          <div className="w-8 h-8 mx-auto rounded-lg bg-sidebar-primary flex items-center justify-center">
            <GraduationCap className="w-5 h-5 text-sidebar-primary-foreground" />
          </div>
        )}
        
        {/* Mobile close button */}
        {isMobileOpen && (
          <button
            onClick={onMobileClose}
            className="lg:hidden p-1.5 rounded-lg hover:bg-sidebar-accent text-sidebar-foreground"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Toggle Button - Desktop only */}
      <button
        onClick={onToggle}
        className="hidden lg:flex absolute -right-3 top-16 w-6 h-6 bg-sidebar-primary rounded-full items-center justify-center text-sidebar-primary-foreground shadow-lg hover:bg-sidebar-primary/90 transition-colors"
      >
        {isCollapsed ? <ChevronRight className="w-3 h-3" /> : <ChevronLeft className="w-3 h-3" />}
      </button>

      {/* Teacher Class Info */}
      {isTeacher && !isCollapsed && (
        <div className="px-3 py-2 border-b border-sidebar-border">
          <p className="text-[10px] text-sidebar-muted uppercase tracking-wider">Assigned Class</p>
          <p className="text-xs font-medium text-sidebar-foreground truncate">
            View in Dashboard
          </p>
        </div>
      )}

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto scrollbar-thin py-2 px-2">
        <ul className="space-y-0.5">
          {menuItems.map((item) => (
            <li key={item.path}>
              <NavLink
                to={item.path}
                onClick={handleNavClick}
                className={({ isActive }) =>
                  `sidebar-item ${isActive ? 'active' : ''} ${isCollapsed ? 'justify-center px-2' : 'px-3'}`
                }
                title={isCollapsed ? item.label : undefined}
              >
                <item.icon className="w-4 h-4 flex-shrink-0" />
                {!isCollapsed && (
                  <span className="text-xs font-medium truncate">{item.label}</span>
                )}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>

      {/* User & Logout */}
      <div className="p-2 border-t border-sidebar-border">
        {!isCollapsed && (
          <div className="flex items-center gap-2 px-3 py-2 mb-1">
            <div className="w-7 h-7 rounded-full bg-sidebar-accent flex items-center justify-center flex-shrink-0">
              <span className="text-xs font-medium text-sidebar-accent-foreground">
                {user?.name?.charAt(0).toUpperCase() || user?.username?.charAt(0).toUpperCase()}
              </span>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-medium text-sidebar-foreground truncate">
                {user?.name || user?.username}
              </p>
              <p className="text-[10px] text-sidebar-muted capitalize truncate">{user?.role}</p>
            </div>
          </div>
        )}
        <button
          onClick={handleLogout}
          className={`sidebar-item w-full text-destructive hover:bg-destructive/10 ${
            isCollapsed ? 'justify-center px-2' : 'px-3'
          }`}
          title={isCollapsed ? 'Logout' : undefined}
        >
          <LogOut className="w-4 h-4 flex-shrink-0" />
          {!isCollapsed && <span className="text-xs font-medium">Logout</span>}
        </button>
      </div>
    </aside>
  );
};

export default Sidebar;
