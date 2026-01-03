import React, { useEffect, useState } from 'react';
import { Save, Upload } from 'lucide-react';
import AdminLayout from '@/layouts/AdminLayout';
import ImageUpload from '@/components/ImageUpload';
import { dbOnValue, dbSet } from '@/services/firebase';
import { getCurrentAcademicYear } from '@/utils/helpers';
import toast from 'react-hot-toast';

interface SchoolSettings { name: string; address: string; phone: string; email: string; website: string; logo: string; academicYear: string; principalName: string; }

const Settings: React.FC = () => {
  const [settings, setSettings] = useState<SchoolSettings>({ name: 'SchoolSync Academy', address: '', phone: '', email: '', website: '', logo: '', academicYear: getCurrentAcademicYear(), principalName: '' });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    dbOnValue('settings', (data) => { if (data) setSettings(data); });
  }, []);

  const handleSave = async () => {
    setSaving(true);
    try { await dbSet('settings', settings); toast.success('Settings saved'); }
    catch { toast.error('Failed'); }
    finally { setSaving(false); }
  };

  return (
    <AdminLayout>
      <div className="space-y-6 animate-fade-in">
        <div className="page-header"><div><h1 className="page-title">Settings</h1><p className="page-subtitle">School profile and configuration</p></div>
          <button onClick={handleSave} className="btn-primary" disabled={saving}><Save className="w-4 h-4" />{saving ? 'Saving...' : 'Save Settings'}</button></div>
        <div className="content-card max-w-3xl">
          <h3 className="text-lg font-semibold mb-4">School Profile</h3>
          <div className="space-y-4">
            <div className="flex items-start gap-6">
              <div><label className="form-label mb-2 block">School Logo</label><ImageUpload value={settings.logo} onChange={(url) => setSettings({...settings, logo: url})} placeholder="Upload Logo" /></div>
              <div className="flex-1 space-y-4">
                <div className="form-group"><label className="form-label">School Name</label><input type="text" value={settings.name} onChange={(e) => setSettings({...settings, name: e.target.value})} className="form-input" /></div>
                <div className="form-group"><label className="form-label">Principal Name</label><input type="text" value={settings.principalName} onChange={(e) => setSettings({...settings, principalName: e.target.value})} className="form-input" /></div>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="form-group"><label className="form-label">Phone</label><input type="tel" value={settings.phone} onChange={(e) => setSettings({...settings, phone: e.target.value})} className="form-input" /></div>
              <div className="form-group"><label className="form-label">Email</label><input type="email" value={settings.email} onChange={(e) => setSettings({...settings, email: e.target.value})} className="form-input" /></div>
              <div className="form-group"><label className="form-label">Website</label><input type="url" value={settings.website} onChange={(e) => setSettings({...settings, website: e.target.value})} className="form-input" /></div>
              <div className="form-group"><label className="form-label">Academic Year</label><input type="text" value={settings.academicYear} onChange={(e) => setSettings({...settings, academicYear: e.target.value})} className="form-input" /></div>
            </div>
            <div className="form-group"><label className="form-label">Address</label><textarea value={settings.address} onChange={(e) => setSettings({...settings, address: e.target.value})} className="form-input min-h-[80px]" /></div>
          </div>
        </div>
      </div>
    </AdminLayout>
  );
};

export default Settings;
