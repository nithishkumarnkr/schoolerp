// Dynamic Class & Section Select Components - NO STATIC DATA
import React from 'react';
import { useClasses, useSections } from '@/hooks/useClassSections';

interface ClassSelectProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  required?: boolean;
  className?: string;
  showAll?: boolean;
}

interface SectionSelectProps {
  classId: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  required?: boolean;
  className?: string;
  showAll?: boolean;
}

// Dynamic Class Select - Fetches from Firebase
export const ClassSelect: React.FC<ClassSelectProps> = ({
  value,
  onChange,
  placeholder = 'Select Class',
  disabled = false,
  required = false,
  className = 'form-select',
  showAll = false,
}) => {
  const { classes, loading } = useClasses();

  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={className}
      disabled={disabled || loading}
      required={required}
    >
      <option value="">{loading ? 'Loading...' : placeholder}</option>
      {showAll && <option value="all">All Classes</option>}
      {classes.map((cls) => (
        <option key={cls.id} value={cls.id}>
          {cls.name}
        </option>
      ))}
    </select>
  );
};

// Dynamic Section Select - Fetches from Firebase filtered by classId
export const SectionSelect: React.FC<SectionSelectProps> = ({
  classId,
  value,
  onChange,
  placeholder = 'Select Section',
  disabled = false,
  required = false,
  className = 'form-select',
  showAll = false,
}) => {
  const { sections, loading } = useSections(classId);

  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={className}
      disabled={disabled || loading || !classId}
      required={required}
    >
      <option value="">
        {!classId ? 'Select class first' : loading ? 'Loading...' : placeholder}
      </option>
      {showAll && classId && <option value="all">All Sections</option>}
      {sections.map((sec) => (
        <option key={sec.id} value={sec.id}>
          {sec.name}
        </option>
      ))}
    </select>
  );
};

// Combined Class-Section Select Row
interface ClassSectionRowProps {
  classId: string;
  sectionId: string;
  onClassChange: (value: string) => void;
  onSectionChange: (value: string) => void;
  disabled?: boolean;
  required?: boolean;
  showAll?: boolean;
}

export const ClassSectionRow: React.FC<ClassSectionRowProps> = ({
  classId,
  sectionId,
  onClassChange,
  onSectionChange,
  disabled = false,
  required = false,
  showAll = false,
}) => {
  const handleClassChange = (newClassId: string) => {
    onClassChange(newClassId);
    onSectionChange(''); // Reset section when class changes
  };

  return (
    <div className="grid grid-cols-2 gap-4">
      <div className="form-group">
        <label className="form-label">Class {required && '*'}</label>
        <ClassSelect
          value={classId}
          onChange={handleClassChange}
          disabled={disabled}
          required={required}
          showAll={showAll}
        />
      </div>
      <div className="form-group">
        <label className="form-label">Section {required && '*'}</label>
        <SectionSelect
          classId={classId}
          value={sectionId}
          onChange={onSectionChange}
          disabled={disabled}
          required={required}
          showAll={showAll}
        />
      </div>
    </div>
  );
};

export default ClassSectionRow;
