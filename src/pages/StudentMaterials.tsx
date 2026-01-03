import React, { useEffect, useState } from 'react';
import { FileText, Video, Link as LinkIcon, File, Download, Eye, Play, ExternalLink, Search, X } from 'lucide-react';
import AdminLayout from '@/layouts/AdminLayout';
import Loader, { EmptyState } from '@/components/Loader';
import { useAuth } from '@/contexts/AuthContext';
import { dbOnValue, dbUpdate } from '@/services/firebase';
import { objectToArray } from '@/utils/helpers';

interface StudyMaterial {
  id: string;
  title: string;
  description: string;
  type: 'PDF' | 'Video' | 'Document' | 'Link';
  fileUrl: string;
  classId: string;
  sectionId: string;
  subjectId: string;
  status: string;
  viewCount: number;
  isDeleted?: boolean;
}

const StudentMaterials: React.FC = () => {
  const { user } = useAuth();
  const [materials, setMaterials] = useState<StudyMaterial[]>([]);
  const [subjects, setSubjects] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterSubject, setFilterSubject] = useState('');
  const [filterType, setFilterType] = useState('');
  const [previewMaterial, setPreviewMaterial] = useState<StudyMaterial | null>(null);

  useEffect(() => {
    if (!user?.classId || !user?.sectionId) {
      setLoading(false);
      return;
    }

    // Real-time listener for materials - filtered by class+section
    const unsubMaterials = dbOnValue('studyMaterials', (data) => {
      const allMaterials = objectToArray(data) as StudyMaterial[];
      // STRICT filtering - only student's class+section
      const myMaterials = allMaterials.filter(m => 
        m.classId === user.classId && 
        m.sectionId === user.sectionId && 
        m.status === 'Active' &&
        !m.isDeleted
      );
      setMaterials(myMaterials);
      setLoading(false);
    });

    const unsubSubjects = dbOnValue('subjects', (data) => {
      setSubjects(objectToArray(data));
    });

    return () => {
      unsubMaterials();
      unsubSubjects();
    };
  }, [user]);

  const getSubjectName = (id: string) => subjects.find(s => s.id === id)?.name || '-';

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
  };

  // Filter materials
  const filteredMaterials = materials.filter(m => {
    const matchesSearch = m.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         m.description?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesSubject = !filterSubject || m.subjectId === filterSubject;
    const matchesType = !filterType || m.type === filterType;
    return matchesSearch && matchesSubject && matchesType;
  });

  // Get unique subjects from materials
  const materialsSubjects = [...new Set(materials.map(m => m.subjectId))];

  if (loading) {
    return <AdminLayout><Loader text="Loading materials..." /></AdminLayout>;
  }

  if (!user?.classId || !user?.sectionId) {
    return (
      <AdminLayout>
        <div className="text-center py-12 text-muted-foreground">
          Please contact admin to assign your class and section.
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <div className="space-y-6 animate-fade-in">
        <div className="page-header">
          <div>
            <h1 className="page-title">Study Materials</h1>
            <p className="page-subtitle">Access PDFs, videos and resources for your class</p>
          </div>
        </div>

        {/* Filters - NO upload button for students */}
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
            value={filterSubject}
            onChange={(e) => setFilterSubject(e.target.value)}
            className="form-input md:w-40"
          >
            <option value="">All Subjects</option>
            {materialsSubjects.map(subId => (
              <option key={subId} value={subId}>{getSubjectName(subId)}</option>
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

        {/* Materials Grid - View only, no edit/delete */}
        {filteredMaterials.length === 0 ? (
          <EmptyState
            icon={FileText}
            title="No materials found"
            description={searchTerm || filterSubject || filterType 
              ? "Try adjusting your filters" 
              : "No study materials available for your class yet"}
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
                  {getTypeIcon(material.type)}
                  <span className={`absolute top-2 right-2 px-2 py-0.5 rounded-full text-xs font-medium ${getTypeBadgeColor(material.type)}`}>
                    {material.type}
                  </span>
                </div>

                {/* Content */}
                <div className="p-4">
                  <h3 className="font-semibold text-foreground truncate">{material.title}</h3>
                  <p className="text-sm text-muted-foreground line-clamp-2 mt-1">{material.description}</p>
                  
                  <div className="flex flex-wrap gap-1 mt-3">
                    <span className="px-2 py-0.5 bg-secondary text-secondary-foreground text-xs rounded-full">
                      {getSubjectName(material.subjectId)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between mt-4 pt-3 border-t border-border">
                    <div className="flex items-center gap-1 text-xs text-muted-foreground">
                      <Eye className="w-3 h-3" />
                      {material.viewCount || 0} views
                    </div>
                    <button
                      onClick={() => handleView(material)}
                      className="px-3 py-1.5 bg-primary text-primary-foreground text-sm rounded-lg hover:bg-primary/90 transition-colors flex items-center gap-1"
                    >
                      {material.type === 'Video' ? <Play className="w-4 h-4" /> : <ExternalLink className="w-4 h-4" />}
                      {material.type === 'Video' ? 'Watch' : 'View'}
                    </button>
                  </div>
                </div>
              </div>
            ))}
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

export default StudentMaterials;
