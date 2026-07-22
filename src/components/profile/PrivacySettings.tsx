import React, { useState } from 'react';
import { Save, ArrowLeft, Loader2, Shield } from 'lucide-react';
import { useAuthStore } from '../../store/authStore';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';

export default function PrivacySettings({ onBack }: { onBack: () => void }) {
  const { t } = useTranslation();
  const { user, profile, updateProfile } = useAuthStore();
  
  const [profilePicturePrivacy, setProfilePicturePrivacy] = useState(profile?.privacySettings?.profilePicture || 'everyone');
  const [lastSeenPrivacy, setLastSeenPrivacy] = useState(profile?.privacySettings?.lastSeen || 'everyone');

  const [isSaving, setIsSaving] = useState(false);

  const handleSavePrivacy = async () => {
    if (!user) return;

    try {
      setIsSaving(true);
      await updateProfile({
        privacySettings: {
          profilePicture: profilePicturePrivacy as any,
          lastSeen: lastSeenPrivacy as any
        }
      });
      toast.success(t('privacySettings.success'));
      onBack();
    } catch (error) {
      console.error("Save error:", error);
      toast.error(t('privacySettings.failed'));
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
        <h1 className="text-lg font-semibold ml-4 text-content2 font-serif">{t('privacySettings.title')}</h1>
      </header>

      <div className="flex-1 overflow-y-auto p-6 space-y-6">
        <div className="space-y-6 bg-surface2 p-6 rounded-3xl border border-content2/5 shadow-xl">
          <div className="flex items-center space-x-2 mb-4">
            <Shield className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            <h2 className="text-sm font-semibold tracking-wider text-indigo-600 dark:text-indigo-400 uppercase">{t('privacySettings.controls')}</h2>
          </div>

          <div className="flex flex-col space-y-6">
            <div className="space-y-2">
              <label className="text-xs font-medium text-content2/60 ml-2">{t('privacySettings.profilePicture')}</label>
              <select
                value={profilePicturePrivacy}
                onChange={(e) => setProfilePicturePrivacy(e.target.value as any)}
                className="w-full bg-surface4 border border-content2/10 rounded-xl px-4 py-3 text-content2 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all appearance-none cursor-pointer"
              >
                <option value="everyone">{t('privacySettings.everyone')}</option>
                <option value="contacts">{t('privacySettings.myContacts')}</option>
                <option value="nobody">{t('privacySettings.nobody')}</option>
              </select>
              <p className="text-[11px] text-content2/30 ml-2 mt-1">{t('privacySettings.profilePictureDesc')}</p>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-medium text-content2/60 ml-2">{t('privacySettings.lastSeen')}</label>
              <select
                value={lastSeenPrivacy}
                onChange={(e) => setLastSeenPrivacy(e.target.value as any)}
                className="w-full bg-surface4 border border-content2/10 rounded-xl px-4 py-3 text-content2 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all appearance-none cursor-pointer"
              >
                <option value="everyone">{t('privacySettings.everyone')}</option>
                <option value="contacts">{t('privacySettings.myContacts')}</option>
                <option value="nobody">{t('privacySettings.nobody')}</option>
              </select>
              <p className="text-[11px] text-content2/30 ml-2 mt-1">{t('privacySettings.lastSeenDesc')}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="p-6 bg-app border-t border-content2/5 mt-auto shrink-0">
        <button
          onClick={handleSavePrivacy}
          disabled={isSaving}
          className="w-full h-14 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl shadow-lg shadow-indigo-600/20 font-medium flex items-center justify-center space-x-2 transition-all disabled:opacity-50 disabled:hover:scale-100 transform hover:scale-[1.02]"
        >
          {isSaving ? (
            <Loader2 className="w-5 h-5 animate-spin" />
          ) : (
            <>
              <Save className="w-5 h-5" />
              <span>{t('privacySettings.save')}</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
