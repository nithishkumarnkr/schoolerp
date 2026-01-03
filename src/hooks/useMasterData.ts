import { useEffect, useState } from 'react';
import { dbOnValue, dbGet, dbSet } from '@/services/firebase';

// Indian Standard Class Structure
export const MASTER_CLASSES = [
  { name: 'LKG', order: 1, hasGroup: false },
  { name: 'UKG', order: 2, hasGroup: false },
  { name: 'Class 1', order: 3, hasGroup: false },
  { name: 'Class 2', order: 4, hasGroup: false },
  { name: 'Class 3', order: 5, hasGroup: false },
  { name: 'Class 4', order: 6, hasGroup: false },
  { name: 'Class 5', order: 7, hasGroup: false },
  { name: 'Class 6', order: 8, hasGroup: false },
  { name: 'Class 7', order: 9, hasGroup: false },
  { name: 'Class 8', order: 10, hasGroup: false },
  { name: 'Class 9', order: 11, hasGroup: false },
  { name: 'Class 10', order: 12, hasGroup: false },
  { name: 'Class 11', order: 13, hasGroup: true },
  { name: 'Class 12', order: 14, hasGroup: true },
];

// Stream/Group options for Class 11 & 12
export const MASTER_GROUPS = [
  { name: 'Science (PCM)', code: 'PCM', subjects: ['Physics', 'Chemistry', 'Mathematics'] },
  { name: 'Science (PCB)', code: 'PCB', subjects: ['Physics', 'Chemistry', 'Biology'] },
  { name: 'Science (PCMB)', code: 'PCMB', subjects: ['Physics', 'Chemistry', 'Mathematics', 'Biology'] },
  { name: 'Commerce', code: 'COM', subjects: ['Accountancy', 'Business Studies', 'Economics'] },
  { name: 'Commerce with Computer', code: 'COM-CS', subjects: ['Accountancy', 'Business Studies', 'Economics', 'Computer Science'] },
  { name: 'Commerce with Maths', code: 'COM-M', subjects: ['Accountancy', 'Business Studies', 'Economics', 'Mathematics'] },
  { name: 'Arts / Humanities', code: 'ARTS', subjects: ['History', 'Political Science', 'Geography', 'Sociology'] },
  { name: 'Computer Science', code: 'CS', subjects: ['Computer Science', 'Mathematics', 'Physics'] },
];

// Student Status Options
export const STUDENT_STATUSES = [
  { value: 'active', label: 'Active', color: 'bg-green-100 text-green-800' },
  { value: 'inactive', label: 'Inactive', color: 'bg-gray-100 text-gray-800' },
  { value: 'tc_issued', label: 'TC Issued', color: 'bg-orange-100 text-orange-800' },
  { value: 'left', label: 'Left School', color: 'bg-red-100 text-red-800' },
  { value: 'suspended', label: 'Temporarily Suspended', color: 'bg-yellow-100 text-yellow-800' },
];

// Leave Types
export const LEAVE_TYPES = [
  { value: 'casual', label: 'Casual Leave', days: 12 },
  { value: 'sick', label: 'Sick Leave', days: 10 },
  { value: 'paid', label: 'Paid Leave', days: 15 },
  { value: 'unpaid', label: 'Unpaid Leave', days: 0 },
  { value: 'maternity', label: 'Maternity Leave', days: 180 },
  { value: 'paternity', label: 'Paternity Leave', days: 15 },
];

export interface MasterClass {
  id: string;
  name: string;
  order: number;
  hasGroup: boolean;
  capacity: number;
  isActive: boolean;
}

export interface MasterGroup {
  id: string;
  name: string;
  code: string;
  subjects: string[];
  isActive: boolean;
}

export interface AcademicYear {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  isCurrent: boolean;
  isLocked: boolean;
}

// Initialize master data on first load
export const initializeMasterData = async () => {
  try {
    // Check if classes exist
    const existingClasses = await dbGet('masterData/classes');
    if (!existingClasses) {
      console.log('Seeding master classes...');
      const classesData: Record<string, any> = {};
      MASTER_CLASSES.forEach((cls, index) => {
        const id = `class_${index + 1}`;
        classesData[id] = {
          id,
          name: cls.name,
          order: cls.order,
          hasGroup: cls.hasGroup,
          capacity: 40,
          isActive: true,
          createdAt: new Date().toISOString(),
        };
      });
      await dbSet('masterData/classes', classesData);
    }

    // Check if groups exist
    const existingGroups = await dbGet('masterData/groups');
    if (!existingGroups) {
      console.log('Seeding master groups...');
      const groupsData: Record<string, any> = {};
      MASTER_GROUPS.forEach((grp, index) => {
        const id = `group_${index + 1}`;
        groupsData[id] = {
          id,
          name: grp.name,
          code: grp.code,
          subjects: grp.subjects,
          isActive: true,
          createdAt: new Date().toISOString(),
        };
      });
      await dbSet('masterData/groups', groupsData);
    }

    // Check if academic year exists
    const existingYears = await dbGet('masterData/academicYears');
    if (!existingYears) {
      console.log('Seeding academic years...');
      const currentYear = new Date().getFullYear();
      const yearsData: Record<string, any> = {
        [`year_${currentYear}`]: {
          id: `year_${currentYear}`,
          name: `${currentYear}-${(currentYear + 1).toString().slice(-2)}`,
          startDate: `${currentYear}-04-01`,
          endDate: `${currentYear + 1}-03-31`,
          isCurrent: true,
          isLocked: false,
          createdAt: new Date().toISOString(),
        },
      };
      await dbSet('masterData/academicYears', yearsData);
    }

    return true;
  } catch (error) {
    console.error('Failed to initialize master data:', error);
    return false;
  }
};

// Custom hook to use master classes
export const useMasterClasses = () => {
  const [classes, setClasses] = useState<MasterClass[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsub = dbOnValue('masterData/classes', (data) => {
      if (data) {
        const classList = Object.values(data) as MasterClass[];
        setClasses(classList.filter(c => c.isActive).sort((a, b) => a.order - b.order));
      } else {
        setClasses([]);
      }
      setLoading(false);
    });

    return () => unsub();
  }, []);

  return { classes, loading };
};

// Custom hook to use master groups
export const useMasterGroups = () => {
  const [groups, setGroups] = useState<MasterGroup[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsub = dbOnValue('masterData/groups', (data) => {
      if (data) {
        const groupList = Object.values(data) as MasterGroup[];
        setGroups(groupList.filter(g => g.isActive));
      } else {
        setGroups([]);
      }
      setLoading(false);
    });

    return () => unsub();
  }, []);

  return { groups, loading };
};

// Custom hook to use academic years
export const useAcademicYears = () => {
  const [years, setYears] = useState<AcademicYear[]>([]);
  const [currentYear, setCurrentYear] = useState<AcademicYear | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsub = dbOnValue('masterData/academicYears', (data) => {
      if (data) {
        const yearList = Object.values(data) as AcademicYear[];
        setYears(yearList.sort((a, b) => b.name.localeCompare(a.name)));
        setCurrentYear(yearList.find(y => y.isCurrent) || null);
      } else {
        setYears([]);
        setCurrentYear(null);
      }
      setLoading(false);
    });

    return () => unsub();
  }, []);

  return { years, currentYear, loading };
};

// Helper to check if class requires group selection
export const classRequiresGroup = (className: string): boolean => {
  return className === 'Class 11' || className === 'Class 12';
};

// Get status badge color
export const getStatusBadge = (status: string) => {
  const found = STUDENT_STATUSES.find(s => s.value === status);
  return found || { value: status, label: status, color: 'bg-gray-100 text-gray-800' };
};
