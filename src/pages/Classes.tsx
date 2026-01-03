import React, { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import AdminLayout from '@/layouts/AdminLayout';
import ConfirmDialog from '@/components/ConfirmDialog';
import { dbOnValue, dbPush, dbRemove } from '@/services/firebase';
import { objectToArray } from '@/utils/helpers';
import toast from 'react-hot-toast';

/* ================= TYPES ================= */

interface Teacher {
  id: string;
  name: string;
}

interface Section {
  id: string;
  name: string;
  capacity: number;
  classTeacherId: string;
}

interface ClassItem {
  id: string;
  name: string;
}

/* ================= CONSTANT ================= */

const CLASS_LIST = [
  '1st','2nd','3rd','4th','5th','6th',
  '7th','8th','9th','10th','11th','12th'
];

/* ================= COMPONENT ================= */

const Classes: React.FC = () => {
  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [activeClass, setActiveClass] = useState<ClassItem | null>(null);
  const [sections, setSections] = useState<Section[]>([]);
  const [deleteSection, setDeleteSection] = useState<Section | null>(null);

  const [sectionForm, setSectionForm] = useState({
    name: '',
    capacity: 20,
    classTeacherId: '',
  });

  /* ================= LOAD BASE DATA ================= */

  useEffect(() => {
    dbOnValue('classes', data => {
      setClasses(objectToArray<ClassItem>(data));
    });

    dbOnValue('teachers', data => {
      setTeachers(objectToArray<Teacher>(data));
    });
  }, []);

  /* ================= OPEN / CREATE CLASS ================= */

  const openClass = async (cls: string) => {
    // Always resolve from DB snapshot
    let foundClass =
      classes.find(c => c.name === cls) ?? null;

    // Auto-create if not exists
    if (!foundClass) {
      const payload = {
        name: cls,
        createdAt: new Date().toISOString(),
      };

      const ref = await dbPush('classes', payload);

      const classId = ref?.key ?? `${cls}-${Date.now()}`;

      foundClass = {
        id: classId,
        name: cls,
      };

      toast.success(`${cls} ready`);
    }

    setActiveClass(foundClass);

    dbOnValue(`classes/${foundClass.id}/sections`, data => {
      setSections(objectToArray<Section>(data));
    });
  };

  /* ================= ADD SECTION ================= */

  const addSection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeClass) return;

    if (!sectionForm.name.trim()) {
      toast.error('Enter section name');
      return;
    }

    if (!sectionForm.classTeacherId) {
      toast.error('Select class teacher');
      return;
    }

    await dbPush(`classes/${activeClass.id}/sections`, sectionForm);
    toast.success('Section added');

    setSectionForm({
      name: '',
      capacity: 20,
      classTeacherId: '',
    });
  };

  /* ================= DELETE SECTION ================= */

  const confirmDelete = async () => {
    if (!deleteSection || !activeClass) return;

    await dbRemove(
      `classes/${activeClass.id}/sections/${deleteSection.id}`
    );

    toast.success('Section removed');
    setDeleteSection(null);
  };

  /* ================= UI ================= */

  return (
    <AdminLayout>
      <div className="flex gap-6 h-full">

        {/* LEFT – CLASS LIST */}
        <div className="w-60 bg-white rounded-xl p-4 border">
          <h2 className="font-semibold mb-3">Classes</h2>

          <div className="space-y-1">
            {CLASS_LIST.map(cls => (
              <button
                key={cls}
                onClick={() => openClass(cls)}
                className={`w-full py-2 px-3 rounded-lg text-left transition
                  ${
                    activeClass?.name === cls
                      ? 'bg-primary text-white'
                      : 'hover:bg-secondary'
                  }
                `}
              >
                {cls}
              </button>
            ))}
          </div>
        </div>

        {/* RIGHT – CLASS DETAILS */}
        <div className="flex-1 bg-white rounded-xl p-6 border">

          {!activeClass ? (
            <div className="text-center text-muted-foreground mt-20">
              Select a class to manage sections
            </div>
          ) : (
            <>
              {/* HEADER */}
              <div className="mb-6">
                <h1 className="text-xl font-semibold">
                  {activeClass.name} Standard
                </h1>
                <p className="text-sm text-muted-foreground">
                  Students: Unlimited
                </p>
              </div>

              {/* SECTIONS TABLE */}
              <div className="border rounded-lg overflow-hidden mb-6">
                <div className="grid grid-cols-4 bg-secondary text-sm font-medium p-3">
                  <span>Section</span>
                  <span>Student Limit</span>
                  <span>Class Teacher</span>
                  <span></span>
                </div>

                {sections.map(sec => (
                  <div
                    key={sec.id}
                    className="grid grid-cols-4 items-center p-3 border-t text-sm"
                  >
                    <span>{sec.name}</span>
                    <span>{sec.capacity}</span>
                    <span>
                      {teachers.find(t => t.id === sec.classTeacherId)?.name ?? '-'}
                    </span>
                    <button
                      onClick={() => setDeleteSection(sec)}
                      className="text-destructive"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                ))}

                {sections.length === 0 && (
                  <div className="p-4 text-center text-muted-foreground">
                    No sections added yet
                  </div>
                )}
              </div>

              {/* ADD SECTION */}
              <form
                onSubmit={addSection}
                className="grid grid-cols-4 gap-4"
              >
                <input
                  className="form-input"
                  placeholder="Section (A / B / C)"
                  value={sectionForm.name}
                  onChange={e =>
                    setSectionForm({
                      ...sectionForm,
                      name: e.target.value.toUpperCase(),
                    })
                  }
                  required
                />

                <input
                  type="number"
                  className="form-input"
                  placeholder="Student Limit"
                  min={1}
                  value={sectionForm.capacity}
                  onChange={e =>
                    setSectionForm({
                      ...sectionForm,
                      capacity: Number(e.target.value),
                    })
                  }
                />

                <select
                  className="form-input"
                  value={sectionForm.classTeacherId}
                  onChange={e =>
                    setSectionForm({
                      ...sectionForm,
                      classTeacherId: e.target.value,
                    })
                  }
                  required
                >
                  <option value="">Class Teacher</option>
                  {teachers.map(t => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>

                <button className="btn-primary flex items-center gap-2">
                  <Plus size={16} />
                  Add
                </button>
              </form>
            </>
          )}
        </div>
      </div>

      {/* DELETE CONFIRM */}
      <ConfirmDialog
        isOpen={!!deleteSection}
        onClose={() => setDeleteSection(null)}
        onConfirm={confirmDelete}
        title="Delete Section"
        message="Are you sure you want to delete this section?"
        confirmText="Delete"
        type="danger"
      />
    </AdminLayout>
  );
};

export default Classes;