import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { Camera } from 'lucide-react';
import toast from 'react-hot-toast';
import { serverTimestamp } from 'firebase/firestore';
import { useTranslation } from 'react-i18next';

export default function ProfileSetup() {
  const { user, profile, updateProfile, loading } = useAuthStore();
  const navigate = useNavigate();
  const { t } = useTranslation();
  
  const [displayName, setDisplayName] = useState('');
  const [about, setAbout] = useState("Hey there! I am using Wave.");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!loading) {
      if (!user) navigate('/', { replace: true });
      else if (profile) navigate('/app', { replace: true });
    }
  }, [user, profile, loading, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!displayName.trim()) return;
    
    setSaving(true);
    try {
      await updateProfile({
        displayName: displayName.trim(),
        about: about.trim(),
        createdAt: serverTimestamp(),
        lastSeen: serverTimestamp(),
        isOnline: true,
      });
      toast.success(t('profileSetup.success'), {
        style: { background: '#1c1c1f', color: '#e4e4e7', border: '1px solid rgba(255,255,255,0.05)' }
      });
      navigate('/app', { replace: true });
    } catch (error: any) {
      console.error('Setup error:', error);
      if (error?.message?.includes('permission')) {
        toast.error(t('profileSetup.permissionDenied'), {
          style: { background: '#1c1c1f', color: '#e4e4e7', border: '1px solid rgba(255,255,255,0.05)' }
        });
      } else {
        toast.error(t('profileSetup.networkError'), {
          style: { background: '#1c1c1f', color: '#e4e4e7', border: '1px solid rgba(255,255,255,0.05)' }
        });
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex h-[100dvh] w-full flex-col bg-root">
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-6">
        <h1 className="mb-2 text-3xl font-display font-bold tracking-tight text-content1 text-center">
          {t('profileSetup.title')}
        </h1>
        <p className="mb-8 text-center text-content2/40">
          {t('profileSetup.desc')}
        </p>

        <form onSubmit={handleSubmit} className="space-y-6 bg-surface1 p-6 sm:p-8 rounded-2xl shadow-xl ring-1 ring-content2/5">
          
          <div className="flex justify-center">
            <div className="relative group cursor-pointer">
              <div className="flex h-24 w-24 items-center justify-center rounded-full bg-surface4 border border-content2/10 overflow-hidden ring-4 ring-root">
                <Camera className="h-8 w-8 text-content2/40 group-hover:scale-110 transition-transform" />
              </div>
              <div className="absolute inset-x-0 bottom-0 top-0 flex items-center justify-center rounded-full bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity">
                <span className="text-xs font-medium text-content2">{t('profileSetup.upload')}</span>
              </div>
            </div>
          </div>

          <div>
            <label htmlFor="name" className="block text-sm font-medium leading-6 text-content2/80">
              {t('profileSetup.displayName')}
            </label>
            <input
              type="text"
              id="name"
              required
              maxLength={50}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder={t('profileSetup.displayNamePlaceholder')}
              className="mt-2 block w-full rounded-xl border-none bg-surface4 py-3 px-4 text-content1 ring-1 ring-content2/5 placeholder:text-content2/20 focus:ring-1 focus:ring-indigo-500/50 sm:text-sm sm:leading-6"
            />
          </div>

          <div>
            <label htmlFor="about" className="block text-sm font-medium leading-6 text-content2/80">
              {t('profileSetup.about')}
            </label>
            <input
              type="text"
              id="about"
              maxLength={150}
              value={about}
              onChange={(e) => setAbout(e.target.value)}
              placeholder={t('profileSetup.aboutPlaceholder')}
              className="mt-2 block w-full rounded-xl border-none bg-surface4 py-3 px-4 text-content1 ring-1 ring-content2/5 placeholder:text-content2/20 focus:ring-1 focus:ring-indigo-500/50 sm:text-sm sm:leading-6"
            />
          </div>

          <button
            type="submit"
            disabled={saving || !displayName.trim()}
            className="flex w-full justify-center rounded-xl bg-gradient-to-tr from-indigo-600 to-violet-500 px-3 py-3 text-sm font-semibold leading-6 text-content2 shadow-lg shadow-indigo-500/20 hover:opacity-90 disabled:opacity-70 disabled:cursor-not-allowed transition-all"
          >
            {saving ? t('profileSetup.saving') : t('profileSetup.finish')}
          </button>
        </form>
      </div>
    </div>
  );
}
