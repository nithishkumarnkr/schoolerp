import React, { useState, useEffect, useMemo } from 'react';
import AdminLayout from '@/layouts/AdminLayout';
import { dbGet, dbPush, dbUpdate, dbSoftDelete, uploadToCloudinary } from '@/services/firebase';
import { useAuth } from '@/contexts/AuthContext';
import { useMasterClasses, useMasterGroups } from '@/hooks/useMasterData';
import toast from 'react-hot-toast';
import {
  Plus, Search, Filter, FileText, Video, Link as LinkIcon, File,
  Download, Eye, Edit2, Trash2, Upload, X, Play, ExternalLink
} from 'lucide-react';
import { EmptyState } from '@/components/Loader';

interface StudyMaterial {
  id: string;
  title: string;
  description: string;
  type: 'PDF' | 'Video' | 'Document' | 'Link';
  fileUrl: string;
  thumbnailUrl?: string;
  classId: string;
  groupId?: string;
  subjectId: string;
  uploadedBy: string;
  uploadedByRole: 'admin' | 'teacher';
  academicYear: string;
  status: 'Active' | 'Inactive';
  viewCount: number;
  createdAt: string;
  isDeleted?: boolean;
}

const getTypeIcon = (type: string) => {
  switch (type) {
    case 'PDF': return <FileText className="w-8 h-8 text-red-500" />;
    case 'Video': return <Video className="w-8 h-8 text-blue-500" />;
    case 'Document': return <File className="w-8 h-8 text-green-500" />;
    case 'Link': return <LinkIcon className="w-8 h-8 text-purple-500" />;
    default: return <File className="w-8 h-8 text-muted-foreground" />;
  }
};

const getTypeBadgeColor = (type: string) => {
  switch (type) {
    case 'PDF': return 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400';
    case 'Video': return 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400';
    case 'Document': return 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400';
    case 'Link': return 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400';
    default: return 'bg-muted text-muted-foreground';
  }
};

const StudyMaterials: React.FC = () => {
  const { user, isAdmin, isTeacher } = useAuth();
  const { classes } = useMasterClasses();
  const { groups } = useMasterGroups();
  
  const [materials, setMaterials] = useState<StudyMaterial[]>([]);
  const [subjects, setSubjects] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingMaterial, setEditingMaterial] = useState<StudyMaterial | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterClass, setFilterClass] = useState('');
  const [filterSubject, setFilterSubject] = useState('');
  const [filterType, setFilterType] = useState('');
  const [uploading, setUploading] = useState(false);
  const [previewMaterial, setPreviewMaterial] = useState<StudyMaterial | null>(null);

  const [formData, setFormData] = useState({
    title: '',
    description: '',
    type: 'PDF' as StudyMaterial['type'],
    fileUrl: '',
    classId: '',
    groupId: '',
    subjectId: '',
    academicYear: '2024-25',
    status: 'Active' as 'Active' | 'Inactive',
  });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [materialsData, subjectsData] = await Promise.all([
        dbGet('studyMaterials'),
        dbGet('subjects'),
      ]);

      if (materialsData) {
        let materialsList = Object.values(materialsData) as StudyMaterial[];
        materialsList = materialsList.filter(m => !m.isDeleted);
        
        // For teachers, filter to only their assigned classes/subjects
        if (isTeacher && user) {
          materialsList = materialsList.filter(m => 
            (user.assignedClasses?.includes(m.classId) && user.assignedSubjects?.includes(m.subjectId)) ||
            m.uploadedBy === user.id
          );
        }
        
        setMaterials(materialsList);
      }

      if (subjectsData) {
        setSubjects(Object.values(subjectsData).filter((s: any) => !s.isDeleted));
      }
    } catch (error) {
      toast.error('Failed to fetch data');
    } finally {
      setLoading(false);
    }
  };

  const filteredMaterials = useMemo(() => {
    return materials.filter(m => {
      const matchesSearch = m.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
                           m.description.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesClass = !filterClass || m.classId === filterClass;
      const matchesSubject = !filterSubject || m.subjectId === filterSubject;
      const matchesType = !filterType || m.type === filterType;
      return matchesSearch && matchesClass && matchesSubject && matchesType;
    });
  }, [materials, searchTerm, filterClass, filterSubject, filterType]);

  const getClassName = (classId: string) => {
    const cls = classes.find(c => c.id === classId);
    return cls?.name || classId;
  };

  const getSubjectName = (subjectId: string) => {
    const subject = subjects.find(s => s.id === subjectId);
    return subject?.name || subjectId;
  };

  const showGroup = (classId: string) => {
    const className = getClassName(classId);
    return className === 'Class 11' || className === 'Class 12';
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    try {
      const url = await uploadToCloudinary(file);
      setFormData(prev => ({ ...prev, fileUrl: url }));
      toast.success('File uploaded successfully');
    } catch (error) {
      toast.error('Failed to upload file');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.title || !formData.classId || !formData.subjectId || !formData.fileUrl) {
      toast.error('Please fill all required fields');
      return;
    }

    // Teachers can only upload to their assigned classes/subjects
    if (isTeacher && user) {
      if (!user.assignedClasses?.includes(formData.classId) || 
          !user.assignedSubjects?.includes(formData.subjectId)) {
        toast.error('You can only upload materials for your assigned classes and subjects');
        return;
      }
    }

    try {
      if (editingMaterial) {
        // Teachers can only edit their own materials
        if (isTeacher && editingMaterial.uploadedBy !== user?.id) {
          toast.error('You can only edit your own materials');
          return;
        }
        
        await dbUpdate(`studyMaterials/${editingMaterial.id}`, {
          ...formData,
          groupId: showGroup(formData.classId) ? formData.groupId : null,
        });
        toast.success('Material updated successfully');
      } else {
        await dbPush('studyMaterials', {
          ...formData,
          groupId: showGroup(formData.classId) ? formData.groupId : null,
          uploadedBy: user?.id,
          uploadedByRole: user?.role,
          viewCount: 0,
        });
        toast.success('Material uploaded successfully');
      }
      
      setShowModal(false);
      resetForm();
      fetchData();
    } catch (error) {
      toast.error('Operation failed');
    }
  };

  const handleDelete = async (material: StudyMaterial) => {
    // Teachers can only delete their own materials
    if (isTeacher && material.uploadedBy !== user?.id) {
      toast.error('You can only delete your own materials');
      return;
    }

    if (window.confirm('Are you sure you want to delete this material?')) {
      try {
        await dbSoftDelete(`studyMaterials/${material.id}`);
        toast.success('Material deleted');
        fetchData();
      } catch (error) {
        toast.error('Failed to delete material');
      }
    }
  };

  const handleView = async (material: StudyMaterial) => {
    // Increment view count
    await dbUpdate(`studyMaterials/${material.id}`, {
      viewCount: (material.viewCount || 0) + 1,
    });
    
    if (material.type === 'Link') {
      window.open(material.fileUrl, '_blank');
    } else if (material.type === 'Video') {
      setPreviewMaterial(material);
    } else {
      window.open(material.fileUrl, '_blank');
    }
    
    fetchData();
  };

  const resetForm = () => {
    setFormData({
      title: '',
      description: '',
      type: 'PDF',
      fileUrl: '',
      classId: '',
      groupId: '',
      subjectId: '',
      academicYear: '2024-25',
      status: 'Active',
    });
    setEditingMaterial(null);
  };

  const openEditModal = (material: StudyMaterial) => {
    // Teachers can only edit their own materials
    if (isTeacher && material.uploadedBy !== user?.id) {
      toast.error('You can only edit your own materials');
      return;
    }
    
    setEditingMaterial(material);
    setFormData({
      title: material.title,
      description: material.description,
      type: material.type,
      fileUrl: material.fileUrl,
      classId: material.classId,
      groupId: material.groupId || '',
      subjectId: material.subjectId,
      academicYear: material.academicYear,
      status: material.status,
    });
    setShowModal(true);
  };

  // Get available classes for teacher
  const availableClasses = isTeacher && user?.assignedClasses 
    ? classes.filter(c => user.assignedClasses?.includes(c.id))
    : classes;

  // Get available subjects for teacher
  const availableSubjects = isTeacher && user?.assignedSubjects
    ? subjects.filter(s => user.assignedSubjects?.includes(s.id))
    : subjects;

  if (loading) {
    return (
      <AdminLayout>
        <div className="flex items-center justify-center h-64">
          <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Study Materials</h1>
            <p className="text-muted-foreground mt-1">
              {isTeacher ? 'Upload and manage study materials for your classes' : 'Manage all study materials'}
            </p>
          </div>
          <button
            onClick={() => { resetForm(); setShowModal(true); }}
            className="btn-primary flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            Upload Material
          </button>
        </div>

        {/* Filters */}
        <div className="flex flex-col md:flex-row gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search materials..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="form-input pl-10"
            />
          </div>
          <select
            value={filterClass}
            onChange={(e) => setFilterClass(e.target.value)}
            className="form-input md:w-40"
          >
            <option value="">All Classes</option>
            {availableClasses.map(c => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
          <select
            value={filterSubject}
            onChange={(e) => setFilterSubject(e.target.value)}
            className="form-input md:w-40"
          >
            <option value="">All Subjects</option>
            {availableSubjects.map(s => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            className="form-input md:w-32"
          >
            <option value="">All Types</option>
            <option value="PDF">PDF</option>
            <option value="Video">Video</option>
            <option value="Document">Document</option>
            <option value="Link">Link</option>
          </select>
        </div>

        {/* Materials Grid */}
        {filteredMaterials.length === 0 ? (
          <EmptyState
            icon={FileText}
            title="No materials found"
            description={searchTerm || filterClass || filterSubject || filterType 
              ? "Try adjusting your filters" 
              : "Upload your first study material to get started"}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {filteredMaterials.map((material) => (
              <div
                key={material.id}
                className="bg-card border border-border rounded-xl overflow-hidden hover:shadow-lg transition-shadow"
              >
                {/* Thumbnail / Icon */}
                <div className="h-32 bg-muted/30 flex items-center justify-center relative">
                  {material.thumbnailUrl ? (
                    <img src={material.thumbnailUrl} alt="" className="w-full h-full object-cover" />
                  ) : (
                    getTypeIcon(material.type)
                  )}
                  <span className={`absolute top-2 right-2 px-2 py-0.5 rounded-full text-xs font-medium ${getTypeBadgeColor(material.type)}`}>
                    {material.type}
                  </span>
                  {material.status === 'Inactive' && (
                    <div className="absolute inset-0 bg-background/80 flex items-center justify-center">
                      <span className="text-sm font-medium text-muted-foreground">Inactive</span>
                    </div>
                  )}
                </div>

                {/* Content */}
                <div className="p-4">
                  <h3 className="font-semibold text-foreground truncate">{material.title}</h3>
                  <p className="text-sm text-muted-foreground line-clamp-2 mt-1">{material.description}</p>
                  
                  <div className="flex flex-wrap gap-1 mt-3">
                    <span className="px-2 py-0.5 bg-primary/10 text-primary text-xs rounded-full">
                      {getClassName(material.classId)}
                    </span>
                    <span className="px-2 py-0.5 bg-secondary text-secondary-foreground text-xs rounded-full">
                      {getSubjectName(material.subjectId)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between mt-4 pt-3 border-t border-border">
                    <div className="flex items-center gap-1 text-xs text-muted-foreground">
                      <Eye className="w-3 h-3" />
                      {material.viewCount || 0} views
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => handleView(material)}
                        className="p-1.5 rounded-lg hover:bg-primary/10 text-primary transition-colors"
                        title="View"
                      >
                        {material.type === 'Video' ? <Play className="w-4 h-4" /> : <ExternalLink className="w-4 h-4" />}
                      </button>
                      {(isAdmin || material.uploadedBy === user?.id) && (
                        <>
                          <button
                            onClick={() => openEditModal(material)}
                            className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground transition-colors"
                            title="Edit"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDelete(material)}
                            className="p-1.5 rounded-lg hover:bg-destructive/10 text-destructive transition-colors"
                            title="Delete"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Upload/Edit Modal */}
        {showModal && (
          <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
            <div className="bg-card rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between p-4 border-b border-border">
                <h2 className="text-lg font-semibold">
                  {editingMaterial ? 'Edit Material' : 'Upload Material'}
                </h2>
                <button onClick={() => { setShowModal(false); resetForm(); }} className="text-muted-foreground hover:text-foreground">
                  <X className="w-5 h-5" />
                </button>
              </div>
              
              <form onSubmit={handleSubmit} className="p-4 space-y-4">
                <div>
                  <label className="form-label">Title *</label>
                  <input
                    type="text"
                    value={formData.title}
                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                    className="form-input"
                    placeholder="Enter material title"
                    required
                  />
                </div>

                <div>
                  <label className="form-label">Description</label>
                  <textarea
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    className="form-input min-h-[80px]"
                    placeholder="Brief description of the material"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="form-label">Type *</label>
                    <select
                      value={formData.type}
                      onChange={(e) => setFormData({ ...formData, type: e.target.value as any })}
                      className="form-input"
                    >
                      <option value="PDF">PDF</option>
                      <option value="Video">Video</option>
                      <option value="Document">Document</option>
                      <option value="Link">External Link</option>
                    </select>
                  </div>
                  <div>
                    <label className="form-label">Status</label>
                    <select
                      value={formData.status}
                      onChange={(e) => setFormData({ ...formData, status: e.target.value as any })}
                      className="form-input"
                      disabled={isTeacher && !editingMaterial}
                    >
                      <option value="Active">Active</option>
                      <option value="Inactive">Inactive</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="form-label">Class *</label>
                    <select
                      value={formData.classId}
                      onChange={(e) => setFormData({ ...formData, classId: e.target.value, groupId: '' })}
                      className="form-input"
                      required
                    >
                      <option value="">Select Class</option>
                      {availableClasses.map(c => (
                        <option key={c.id} value={c.id}>{c.name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="form-label">Subject *</label>
                    <select
                      value={formData.subjectId}
                      onChange={(e) => setFormData({ ...formData, subjectId: e.target.value })}
                      className="form-input"
                      required
                    >
                      <option value="">Select Subject</option>
                      {availableSubjects.map(s => (
                        <option key={s.id} value={s.id}>{s.name}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {showGroup(formData.classId) && (
                  <div>
                    <label className="form-label">Group/Stream</label>
                    <select
                      value={formData.groupId}
                      onChange={(e) => setFormData({ ...formData, groupId: e.target.value })}
                      className="form-input"
                    >
                      <option value="">All Groups</option>
                      {groups.map(g => (
                        <option key={g.id} value={g.id}>{g.name}</option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <label className="form-label">
                    {formData.type === 'Link' ? 'URL *' : 'File *'}
                  </label>
                  {formData.type === 'Link' ? (
                    <input
                      type="url"
                      value={formData.fileUrl}
                      onChange={(e) => setFormData({ ...formData, fileUrl: e.target.value })}
                      className="form-input"
                      placeholder="https://example.com/resource"
                      required
                    />
                  ) : (
                    <div className="space-y-2">
                      {formData.fileUrl ? (
                        <div className="flex items-center gap-2 p-3 bg-muted/30 rounded-lg">
                          {getTypeIcon(formData.type)}
                          <span className="text-sm text-foreground truncate flex-1">File uploaded</span>
                          <button
                            type="button"
                            onClick={() => setFormData({ ...formData, fileUrl: '' })}
                            className="text-destructive hover:text-destructive/80"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      ) : (
                        <label className="flex flex-col items-center justify-center h-24 border-2 border-dashed border-border rounded-lg cursor-pointer hover:border-primary transition-colors">
                          {uploading ? (
                            <div className="flex items-center gap-2">
                              <div className="w-5 h-5 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                              <span className="text-sm text-muted-foreground">Uploading...</span>
                            </div>
                          ) : (
                            <>
                              <Upload className="w-6 h-6 text-muted-foreground mb-1" />
                              <span className="text-sm text-muted-foreground">Click to upload file</span>
                            </>
                          )}
                          <input
                            type="file"
                            onChange={handleFileUpload}
                            className="hidden"
                            accept={formData.type === 'PDF' ? '.pdf' : formData.type === 'Video' ? 'video/*' : '*'}
                          />
                        </label>
                      )}
                    </div>
                  )}
                </div>

                <div className="flex gap-3 pt-4">
                  <button
                    type="button"
                    onClick={() => { setShowModal(false); resetForm(); }}
                    className="flex-1 py-2.5 px-4 border border-border rounded-lg text-foreground hover:bg-muted transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={uploading}
                    className="flex-1 py-2.5 px-4 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors disabled:opacity-50"
                  >
                    {editingMaterial ? 'Update' : 'Upload'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Video Preview Modal */}
        {previewMaterial && previewMaterial.type === 'Video' && (
          <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
            <div className="relative w-full max-w-4xl">
              <button
                onClick={() => setPreviewMaterial(null)}
                className="absolute -top-10 right-0 text-white hover:text-white/80"
              >
                <X className="w-6 h-6" />
              </button>
              <video
                src={previewMaterial.fileUrl}
                controls
                autoPlay
                className="w-full rounded-lg"
              />
            </div>
          </div>
        )}
      </div>
    </AdminLayout>
  );
};

export default StudyMaterials;
