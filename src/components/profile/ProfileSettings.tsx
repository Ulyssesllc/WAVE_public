import React, { useState, useRef } from 'react';
import { Camera, Save, ArrowLeft, Loader2, User as UserIcon } from 'lucide-react';
import { useAuthStore } from '../../store/authStore';
import { uploadMedia } from '../../lib/storage';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';

export default function ProfileSettings({ onBack }: { onBack: () => void }) {
  const { t } = useTranslation();
  const { user, profile, updateProfile } = useAuthStore();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [displayName, setDisplayName] = useState(profile?.displayName || '');
  const [about, setAbout] = useState(profile?.about || 'Hey there! I am using Wave Messenger.');
  const [avatarUrl, setAvatarUrl] = useState(profile?.avatarUrl || '');
  
  const [isUploading, setIsUploading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;

    try {
      setIsUploading(true);
      const toastId = toast.loading(t('profileSettings.uploading'));
      
      const url = await uploadMedia(file, `users/${user.uid}/avatar`);
      
      setAvatarUrl(url);
      
      await updateProfile({
        avatarUrl: url
      });
      
      toast.success(t('profileSettings.pictureUpdated'), { id: toastId });
    } catch (error) {
      console.error(error);
      toast.error(t('profileSettings.failedToUpload'));
    } finally {
      setIsUploading(false);
    }
  };

  const handleSaveProfile = async () => {
    if (!user) return;
    if (!displayName.trim()) {
      return toast.error(t('profileSettings.nameRequired'));
    }

    try {
      setIsSaving(true);
      await updateProfile({
        displayName: displayName.trim(),
        about: about.trim()
      });
      toast.success(t('profileSettings.profileSaved'));
      onBack();
    } catch (error: any) {
      console.error("Save error:", error);
      if (error?.message?.includes('permission')) {
        toast.error(t('profileSettings.missingPermissions'));
      } else {
        toast.error(t('profileSettings.networkError'));
      }
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="flex flex-col h-full bg-app text-content1 max-w-2xl mx-auto w-full">
      <header className="flex h-[72px] items-center px-4 lg:px-8 border-b border-content2/5 bg-app/80 backdrop-blur-md sticky top-0 z-10 shrink-0">
        <button onClick={onBack} className="p-2 -ml-2 text-content2/40 hover:text-content2 transition-colors">
          <ArrowLeft className="w-6 h-6" />
        </button>
        <h1 className="text-lg font-semibold ml-4 text-content2 font-serif">{t('profileSettings.editProfile')}</h1>
      </header>

      <div className="flex-1 overflow-y-auto p-6 space-y-12">
        {/* Avatar Section */}
        <div className="flex flex-col items-center space-y-6">
          <div className="relative group">
            <div className="w-32 h-32 rounded-full bg-indigo-500/10 border-2 border-indigo-500/20 overflow-hidden flex items-center justify-center">
              {avatarUrl ? (
                <img src={avatarUrl} alt="Avatar" className="w-full h-full object-cover" />
              ) : (
                <UserIcon className="w-12 h-12 text-indigo-600 dark:text-indigo-400 opacity-50" />
              )}
              {isUploading && (
                <div className="absolute inset-0 bg-black/60 flex items-center justify-center backdrop-blur-sm">
                  <Loader2 className="w-8 h-8 text-content2 animate-spin" />
                </div>
              )}
            </div>
            
            <button 
              onClick={() => fileInputRef.current?.click()}
              disabled={isUploading}
              className="absolute bottom-0 right-0 p-3 bg-indigo-600 text-white rounded-full shadow-xl shadow-indigo-600/20 hover:bg-indigo-500 transition-all transform hover:scale-110"
            >
              <Camera className="w-5 h-5" />
            </button>
            <input 
              type="file" 
              ref={fileInputRef} 
              className="hidden" 
              accept="image/*" 
              onChange={handleAvatarChange} 
            />
          </div>
          <p className="text-sm text-content2/40 max-w-[250px] text-center">
            {t('profileSettings.uploadHint')}
          </p>
        </div>

        {/* Form Fields Section */}
        <div className="space-y-6 bg-surface2 p-6 rounded-3xl border border-content2/5 shadow-xl mb-12">
          <h2 className="text-sm font-semibold tracking-wider text-indigo-600 dark:text-indigo-400 uppercase mb-4">{t('profileSettings.publicInfo')}</h2>
          
          <div className="space-y-2">
            <label className="text-xs font-medium text-content2/60 ml-2">{t('profileSettings.displayName')}</label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full bg-surface4 border border-content2/10 rounded-xl px-4 py-3 text-content2 placeholder-content2/30 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all font-medium"
              placeholder={t('profileSettings.yourNamePlaceholder')}
            />
          </div>

          <div className="space-y-2">
            <label className="text-xs font-medium text-content2/60 ml-2">{t('profileSettings.about')}</label>
            <textarea
              value={about}
              onChange={(e) => setAbout(e.target.value)}
              className="w-full bg-surface4 border border-content2/10 rounded-xl px-4 py-3 text-content2 placeholder-content2/30 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all resize-none"
              placeholder={t('profileSettings.availablePlaceholder')}
              rows={3}
            />
          </div>
        </div>
      </div>

      <div className="p-6 bg-app border-t border-content2/5 mt-auto shrink-0">
        <button
          onClick={handleSaveProfile}
          disabled={isSaving || isUploading}
          className="w-full h-14 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl shadow-lg shadow-indigo-600/20 font-medium flex items-center justify-center space-x-2 transition-all disabled:opacity-50 disabled:hover:scale-100 transform hover:scale-[1.02]"
        >
          {isSaving ? (
            <Loader2 className="w-5 h-5 animate-spin" />
          ) : (
            <>
              <Save className="w-5 h-5" />
              <span>{t('profileSettings.saveChanges')}</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
