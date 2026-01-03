// Dynamic Class & Section Hook - NO STATIC DATA
import { useEffect, useState } from 'react';
import { dbOnValue } from '@/services/firebase';
import { objectToArray } from '@/utils/helpers';

export interface ClassData {
  id: string;
  name: string;
  order?: number;
  capacity?: number;
  isDeleted?: boolean;
  createdAt?: string;
}

export interface SectionData {
  id: string;
  name: string;
  classId: string;
  className?: string;
  capacity?: number;
  isDeleted?: boolean;
}

// Hook to fetch classes dynamically from Firebase
export const useClasses = () => {
  const [classes, setClasses] = useState<ClassData[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsub = dbOnValue('classes', (data) => {
      if (data) {
        const classList = objectToArray(data) as ClassData[];
        const activeClasses = classList
          .filter(c => !c.isDeleted)
          .sort((a, b) => (a.order || 0) - (b.order || 0));
        setClasses(activeClasses);
      } else {
        setClasses([]);
      }
      setLoading(false);
    });

    return () => unsub();
  }, []);

  return { classes, loading };
};

// Hook to fetch sections dynamically from Firebase
export const useSections = (classId?: string) => {
  const [sections, setSections] = useState<SectionData[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsub = dbOnValue('sections', (data) => {
      if (data) {
        const sectionList = objectToArray(data) as SectionData[];
        let activeSections = sectionList.filter(s => !s.isDeleted);
        
        // Filter by classId if provided
        if (classId) {
          activeSections = activeSections.filter(s => s.classId === classId);
        }
        
        setSections(activeSections);
      } else {
        setSections([]);
      }
      setLoading(false);
    });

    return () => unsub();
  }, [classId]);

  return { sections, loading };
};

// Hook to fetch all sections with class names
export const useSectionsWithClass = () => {
  const [sections, setSections] = useState<SectionData[]>([]);
  const [classes, setClasses] = useState<ClassData[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let classMap: Record<string, string> = {};

    const unsubClasses = dbOnValue('classes', (data) => {
      if (data) {
        const classList = objectToArray(data) as ClassData[];
        classMap = {};
        classList.forEach(c => {
          classMap[c.id] = c.name;
        });
        setClasses(classList.filter(c => !c.isDeleted));
      }
    });

    const unsubSections = dbOnValue('sections', (data) => {
      if (data) {
        const sectionList = objectToArray(data) as SectionData[];
        const enrichedSections = sectionList
          .filter(s => !s.isDeleted)
          .map(s => ({
            ...s,
            className: classMap[s.classId] || 'Unknown',
          }));
        setSections(enrichedSections);
      } else {
        setSections([]);
      }
      setLoading(false);
    });

    return () => {
      unsubClasses();
      unsubSections();
    };
  }, []);

  return { sections, classes, loading };
};

// Dynamic class select component helper
export const getClassOptions = (classes: ClassData[]) => {
  return classes.map(c => ({
    value: c.id,
    label: c.name,
  }));
};

// Dynamic section select component helper
export const getSectionOptions = (sections: SectionData[]) => {
  return sections.map(s => ({
    value: s.id,
    label: s.className ? `${s.className} - ${s.name}` : s.name,
  }));
};
