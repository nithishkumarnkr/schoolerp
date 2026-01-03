// Student Panel - View Teachers for My Class
import React, { useEffect, useState } from 'react';
import { GraduationCap, User, BookOpen, Mail, Phone } from 'lucide-react';
import AdminLayout from '@/layouts/AdminLayout';
import Loader from '@/components/Loader';
import { useAuth } from '@/contexts/AuthContext';
import { dbOnValue } from '@/services/firebase';
import { objectToArray, getCurrentAcademicYear } from '@/utils/helpers';

interface ClassSubject {
  id: string;
  classId: string;
  sectionId: string;
  subjectId: string;
  subjectName: string;
  teacherId: string;
  teacherName: string;
  isClassTeacherSubject: boolean;
  academicYear: string;
}

interface Teacher {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  photo?: string;
  qualification?: string;
}

const StudentTeachers: React.FC = () => {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [classSubjects, setClassSubjects] = useState<ClassSubject[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [classTeacher, setClassTeacher] = useState<Teacher | null>(null);

  const academicYear = getCurrentAcademicYear();

  useEffect(() => {
    if (!user?.classId) {
      setLoading(false);
      return;
    }

    const unsubs: (() => void)[] = [];

    // Fetch class subjects to get teacher assignments
    unsubs.push(dbOnValue('classSubjects', (data) => {
      const all = objectToArray(data) as ClassSubject[];
      const mySubjects = all.filter(cs =>
        cs.classId === user.classId &&
        (cs.sectionId === user.sectionId || !cs.sectionId) &&
        cs.academicYear === academicYear
      );
      setClassSubjects(mySubjects);
      setLoading(false);
    }));

    // Fetch all teachers for details
    unsubs.push(dbOnValue('teachers', (data) => {
      setTeachers(objectToArray(data) as Teacher[]);
    }));

    // Fetch class teacher from classTeachers
    unsubs.push(dbOnValue('classTeachers', (data) => {
      const all = objectToArray(data) as any[];
      const myClassTeacher = all.find(ct =>
        ct.classId === user.classId &&
        ct.sectionId === user.sectionId &&
        ct.isActive
      );
      if (myClassTeacher) {
        dbOnValue(`teachers/${myClassTeacher.teacherId}`, (teacherData) => {
          if (teacherData) {
            setClassTeacher({ id: myClassTeacher.teacherId, ...teacherData });
          }
        });
      }
    }));

    return () => unsubs.forEach(u => u());
  }, [user?.classId, user?.sectionId, academicYear]);

  const getTeacherDetails = (teacherId: string) => teachers.find(t => t.id === teacherId);

  // Group subjects by teacher
  const teacherSubjectMap = new Map<string, { teacher: Teacher; subjects: string[] }>();
  classSubjects.forEach(cs => {
    const teacher = getTeacherDetails(cs.teacherId);
    if (teacher) {
      if (!teacherSubjectMap.has(cs.teacherId)) {
        teacherSubjectMap.set(cs.teacherId, { teacher, subjects: [] });
      }
      teacherSubjectMap.get(cs.teacherId)!.subjects.push(cs.subjectName);
    }
  });

  if (loading) {
    return <AdminLayout><Loader text="Loading teachers..." /></AdminLayout>;
  }

  return (
    <AdminLayout>
      <div className="space-y-6 animate-fade-in">
        <div className="page-header">
          <div>
            <h1 className="page-title flex items-center gap-2">
              <GraduationCap className="w-6 h-6" />
              My Teachers
            </h1>
            <p className="page-subtitle">View your class and subject teachers</p>
          </div>
        </div>

        {/* Class Teacher Highlight */}
        {classTeacher && (
          <div className="bg-gradient-to-r from-primary/10 to-primary/5 border border-primary/20 rounded-xl p-6">
            <div className="flex items-center gap-5">
              <div className="w-20 h-20 rounded-full bg-primary/20 flex items-center justify-center overflow-hidden">
                {classTeacher.photo ? (
                  <img src={classTeacher.photo} alt={classTeacher.name} className="w-full h-full object-cover" />
                ) : (
                  <GraduationCap className="w-10 h-10 text-primary" />
                )}
              </div>
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="px-2 py-0.5 bg-primary/20 text-primary text-xs font-medium rounded-full">
                    Class Teacher
                  </span>
                </div>
                <h2 className="text-xl font-bold text-foreground">{classTeacher.name}</h2>
                {classTeacher.qualification && (
                  <p className="text-sm text-muted-foreground">{classTeacher.qualification}</p>
                )}
                <div className="flex items-center gap-4 mt-2 text-sm text-muted-foreground">
                  {classTeacher.email && (
                    <span className="flex items-center gap-1">
                      <Mail className="w-4 h-4" />
                      {classTeacher.email}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Subject Teachers Grid */}
        <div>
          <h3 className="text-lg font-semibold text-foreground mb-4">Subject Teachers</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {Array.from(teacherSubjectMap.values()).map(({ teacher, subjects }, index) => (
              <div key={teacher.id || index} className="bg-card border border-border rounded-xl p-5 hover:border-primary/50 transition-colors">
                <div className="flex items-start gap-4">
                  <div className="w-14 h-14 rounded-full bg-muted flex items-center justify-center overflow-hidden flex-shrink-0">
                    {teacher.photo ? (
                      <img src={teacher.photo} alt={teacher.name} className="w-full h-full object-cover" />
                    ) : (
                      <User className="w-7 h-7 text-muted-foreground" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <h4 className="font-semibold text-foreground">{teacher.name}</h4>
                    {teacher.qualification && (
                      <p className="text-xs text-muted-foreground">{teacher.qualification}</p>
                    )}
                    <div className="flex flex-wrap gap-1 mt-2">
                      {subjects.map((subject, i) => (
                        <span key={i} className="px-2 py-0.5 bg-primary/10 text-primary text-xs rounded-full flex items-center gap-1">
                          <BookOpen className="w-3 h-3" />
                          {subject}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {classSubjects.length === 0 && !classTeacher && (
          <div className="text-center py-12">
            <GraduationCap className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-lg font-medium text-foreground">No Teachers Assigned</h3>
            <p className="text-muted-foreground">Teachers will appear here once assigned by admin.</p>
          </div>
        )}
      </div>
    </AdminLayout>
  );
};

export default StudentTeachers;
