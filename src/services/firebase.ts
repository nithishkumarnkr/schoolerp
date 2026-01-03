import { initializeApp } from "firebase/app";
import { getDatabase, ref, set, get, push, remove, update, onValue, query, orderByChild, equalTo } from "firebase/database";

const firebaseConfig = {
  apiKey: "AIzaSyBqmRZmcXmi-g021P8ZcJM77cwReon9rEY",
  authDomain: "school123-a6178.firebaseapp.com",
  databaseURL: "https://school123-a6178-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "school123-a6178",
  storageBucket: "school123-a6178.firebasestorage.app",
  messagingSenderId: "73669053768",
  appId: "1:73669053768:web:4173a95c4455db6928377d"
};

export const app = initializeApp(firebaseConfig);
export const database = getDatabase(app);

// Generic CRUD operations
export const dbRef = (path: string) => ref(database, path);

export const dbSet = async (path: string, data: any) => {
  await set(ref(database, path), data);
};

export const dbPush = async (path: string, data: any) => {
  const newRef = push(ref(database, path));
  const user = JSON.parse(localStorage.getItem('user') || '{}');
  const now = new Date().toISOString();
  await set(newRef, { 
    ...data, 
    id: newRef.key,
    createdAt: now,
    updatedAt: now,
    createdBy: user.username || 'system',
    updatedBy: user.username || 'system',
    isDeleted: false
  });
  // Log activity
  await logActivity('create', path, newRef.key!, data.name || data.studentId || data.id || 'record');
  return newRef.key;
};

export const dbGet = async (path: string) => {
  const snapshot = await get(ref(database, path));
  return snapshot.exists() ? snapshot.val() : null;
};

export const dbUpdate = async (path: string, data: any) => {
  const user = JSON.parse(localStorage.getItem('user') || '{}');
  await update(ref(database, path), {
    ...data,
    updatedAt: new Date().toISOString(),
    updatedBy: user.username || 'system'
  });
  const pathParts = path.split('/');
  await logActivity('update', pathParts[0], pathParts[1] || '', data.name || 'record');
};

export const dbRemove = async (path: string) => {
  await remove(ref(database, path));
  const pathParts = path.split('/');
  await logActivity('delete', pathParts[0], pathParts[1] || '', 'record');
};

// Soft delete
export const dbSoftDelete = async (path: string) => {
  const user = JSON.parse(localStorage.getItem('user') || '{}');
  await update(ref(database, path), {
    isDeleted: true,
    deletedAt: new Date().toISOString(),
    deletedBy: user.username || 'system'
  });
  const pathParts = path.split('/');
  await logActivity('soft_delete', pathParts[0], pathParts[1] || '', 'record');
};

// Restore soft deleted
export const dbRestore = async (path: string) => {
  const user = JSON.parse(localStorage.getItem('user') || '{}');
  await update(ref(database, path), {
    isDeleted: false,
    restoredAt: new Date().toISOString(),
    restoredBy: user.username || 'system'
  });
  const pathParts = path.split('/');
  await logActivity('restore', pathParts[0], pathParts[1] || '', 'record');
};

export const dbOnValue = (path: string, callback: (data: any) => void) => {
  return onValue(ref(database, path), (snapshot) => {
    callback(snapshot.exists() ? snapshot.val() : null);
  });
};

export const dbQuery = (path: string, field: string, value: any) => {
  return query(ref(database, path), orderByChild(field), equalTo(value));
};

// Activity logging
export const logActivity = async (action: string, module: string, recordId: string, recordName: string) => {
  const user = JSON.parse(localStorage.getItem('user') || '{}');
  const activityRef = push(ref(database, 'activityLog'));
  await set(activityRef, {
    id: activityRef.key,
    action,
    module,
    recordId,
    recordName,
    user: user.username || 'system',
    timestamp: new Date().toISOString()
  });
};

// Data integrity checks
export const checkCanDeleteClass = async (classId: string): Promise<{ canDelete: boolean; reason?: string }> => {
  const students = await dbGet('students');
  if (students) {
    const hasStudents = Object.values(students).some((s: any) => s.classId === classId && !s.isDeleted);
    if (hasStudents) return { canDelete: false, reason: 'Cannot delete class: Students are enrolled in this class' };
  }
  return { canDelete: true };
};

export const checkCanDeleteSubject = async (subjectId: string): Promise<{ canDelete: boolean; reason?: string }> => {
  const teachers = await dbGet('teachers');
  if (teachers) {
    const isAssigned = Object.values(teachers).some((t: any) => t.subjects?.includes(subjectId) && !t.isDeleted);
    if (isAssigned) return { canDelete: false, reason: 'Cannot delete subject: It is assigned to teachers' };
  }
  const timetable = await dbGet('timetable');
  if (timetable) {
    const inTimetable = Object.values(timetable).some((t: any) => t.subjectId === subjectId);
    if (inTimetable) return { canDelete: false, reason: 'Cannot delete subject: It is used in timetable' };
  }
  return { canDelete: true };
};

export const checkCanDeleteTeacher = async (teacherId: string): Promise<{ canDelete: boolean; reason?: string }> => {
  const timetable = await dbGet('timetable');
  if (timetable) {
    const inTimetable = Object.values(timetable).some((t: any) => t.teacherId === teacherId);
    if (inTimetable) return { canDelete: false, reason: 'Cannot delete teacher: They have timetable entries' };
  }
  return { canDelete: true };
};

export const checkCanDeleteStudent = async (studentId: string): Promise<{ canDelete: boolean; reason?: string }> => {
  const payments = await dbGet('payments');
  if (payments) {
    const hasPayments = Object.values(payments).some((p: any) => p.studentId === studentId);
    if (hasPayments) return { canDelete: false, reason: 'Cannot delete student: They have payment records. Use soft delete instead.' };
  }
  return { canDelete: true };
};

export const checkCanDeleteSection = async (sectionId: string): Promise<{ canDelete: boolean; reason?: string }> => {
  const students = await dbGet('students');
  if (students) {
    const hasStudents = Object.values(students).some((s: any) => s.sectionId === sectionId && !s.isDeleted);
    if (hasStudents) return { canDelete: false, reason: 'Cannot delete section: Students are enrolled in this section' };
  }
  return { canDelete: true };
};

// Cloudinary config
export const CLOUDINARY_CLOUD_NAME = "dpgf1rkjl";
export const CLOUDINARY_UPLOAD_PRESET = "unsigned_preset";
export const CLOUDINARY_API_URL = `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`;

export const uploadToCloudinary = async (file: File): Promise<string> => {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('upload_preset', CLOUDINARY_UPLOAD_PRESET);

  const response = await fetch(CLOUDINARY_API_URL, {
    method: 'POST',
    body: formData,
  });

  if (!response.ok) {
    throw new Error('Failed to upload image');
  }

  const data = await response.json();
  return data.secure_url;
};

// Global search
export const globalSearch = async (searchTerm: string): Promise<any[]> => {
  const results: any[] = [];
  const term = searchTerm.toLowerCase();

  const students = await dbGet('students');
  if (students) {
    Object.values(students).forEach((s: any) => {
      if (!s.isDeleted && (s.name?.toLowerCase().includes(term) || s.studentId?.toLowerCase().includes(term) || s.phone?.includes(term))) {
        results.push({ type: 'student', ...s });
      }
    });
  }

  const teachers = await dbGet('teachers');
  if (teachers) {
    Object.values(teachers).forEach((t: any) => {
      if (!t.isDeleted && (t.name?.toLowerCase().includes(term) || t.teacherId?.toLowerCase().includes(term) || t.phone?.includes(term))) {
        results.push({ type: 'teacher', ...t });
      }
    });
  }

  const staff = await dbGet('staff');
  if (staff) {
    Object.values(staff).forEach((s: any) => {
      if (!s.isDeleted && (s.name?.toLowerCase().includes(term) || s.staffId?.toLowerCase().includes(term) || s.phone?.includes(term))) {
        results.push({ type: 'staff', ...s });
      }
    });
  }

  return results.slice(0, 20);
};
