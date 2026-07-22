import React, { useState } from 'react';
import { Bell, ArrowLeft, Volume2, Vibrate, Check } from 'lucide-react';
import { useAuthStore } from '../../store/authStore';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';

export default function NotificationsSettings({ onBack }: { onBack: () => void }) {
  const { t } = useTranslation();
  const { profile, updateProfile } = useAuthStore();
  const [isSaving, setIsSaving] = useState(false);

  const [pushEnabled, setPushEnabled] = useState(profile?.notificationSettings?.pushEnabled ?? true);
  const [sound, setSound] = useState(profile?.notificationSettings?.sound || 'default');
  const [vibration, setVibration] = useState(profile?.notificationSettings?.vibration ?? true);

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await updateProfile({
        notificationSettings: {
          pushEnabled,
          sound,
          vibration
        }
      });
      
      // Request browser permission if toggled ON
      if (pushEnabled && 'Notification' in window && Notification.permission !== 'granted') {
          await Notification.requestPermission();
      }

      toast.success(t('notificationsSettings.success'));
      onBack();
    } catch (err) {
      toast.error(t('notificationsSettings.failed'));
    } finally {
      setIsSaving(false);
    }
  };

  const soundOptions = [
    { id: 'default', label: t('notificationsSettings.soundDefault') },
    { id: 'chime', label: t('notificationsSettings.soundChime') },
    { id: 'pop', label: t('notificationsSettings.soundPop') },
    { id: 'none', label: t('notificationsSettings.soundNone') },
  ];

  return (
    <div className="flex flex-col h-full bg-app text-content1 w-full max-w-3xl mx-auto overflow-y-auto">
      <header className="flex h-[72px] shrink-0 items-center justify-between px-4 lg:px-8 border-b border-content2/5 bg-app/80 backdrop-blur-md sticky top-0 z-10">
        <div className="flex items-center">
          <button onClick={onBack} className="p-2 -ml-2 text-content2/40 hover:text-content2 transition-colors">
            <ArrowLeft className="w-6 h-6" />
          </button>
          <h1 className="text-lg font-semibold ml-4 text-content2 font-serif">{t('notificationsSettings.title')}</h1>
        </div>
        <button 
          onClick={handleSave}
          disabled={isSaving}
          className="text-sm font-semibold text-indigo-600 dark:text-indigo-400 hover:text-indigo-500 dark:hover:text-indigo-300 disabled:opacity-50"
        >
          {isSaving ? t('notificationsSettings.saving') : t('notificationsSettings.save')}
        </button>
      </header>

      <div className="flex-1 p-4 lg:p-8 space-y-8">
        
        <div className="space-y-6">
          <h2 className="text-xs font-bold tracking-widest text-indigo-600 dark:text-indigo-400 uppercase">{t('notificationsSettings.globalPreferences')}</h2>
          
          <div className="bg-surface2 border border-content2/5 rounded-2xl overflow-hidden shadow-lg">
             <div className="p-5 flex items-center justify-between">
                <div className="flex items-start space-x-4">
                  <div className="mt-1 p-2 bg-indigo-500/10 rounded-xl text-indigo-600 dark:text-indigo-400">
                    <Bell className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-content2 font-medium">{t('notificationsSettings.pushNotifications')}</h3>
                    <p className="text-xs text-content2/40 mt-1 max-w-[200px]">{t('notificationsSettings.pushDesc')}</p>
                  </div>
                </div>
                {/* Toggle */}
                <button 
                  onClick={() => setPushEnabled(!pushEnabled)}
                  className={`w-12 h-6 rounded-full p-1 transition-colors relative flex items-center ${pushEnabled ? 'bg-indigo-500' : 'bg-surface6'}`}
                >
                  <div className={`w-4 h-4 bg-white rounded-full transition-transform ${pushEnabled ? 'translate-x-6' : 'translate-x-0'}`} />
                </button>
             </div>
          </div>
        </div>

        <div className={`space-y-6 transition-all duration-300 ${!pushEnabled ? 'opacity-30 pointer-events-none' : ''}`}>
           <h2 className="text-xs font-bold tracking-widest text-indigo-600 dark:text-indigo-400 uppercase">{t('notificationsSettings.alertTypes')}</h2>
           
           <div className="bg-surface2 border border-content2/5 rounded-2xl overflow-hidden shadow-lg divide-y divide-white/5">
              
              <div className="p-5">
                 <div className="flex flex-col space-y-4">
                    <div className="flex items-center space-x-4">
                      <div className="p-2 bg-indigo-500/10 rounded-xl text-indigo-600 dark:text-indigo-400">
                        <Volume2 className="w-5 h-5" />
                      </div>
                      <h3 className="text-content2 font-medium">{t('notificationsSettings.sound')}</h3>
                    </div>
                    
                    <div className="grid grid-cols-2 gap-2 mt-2">
                       {soundOptions.map(opt => (
                         <div 
                           key={opt.id}
                           onClick={() => setSound(opt.id)}
                           className={`p-3 rounded-xl border flex items-center justify-between cursor-pointer transition-all ${sound === opt.id ? 'border-indigo-500/50 bg-indigo-500/10' : 'border-content2/5 bg-surface1 hover:bg-content2/5'}`}
                         >
                           <span className={`text-sm ${sound === opt.id ? 'text-indigo-500 dark:text-indigo-300' : 'text-content2/60'}`}>{opt.label}</span>
                           {sound === opt.id && <Check className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />}
                         </div>
                       ))}
                    </div>
                 </div>
              </div>

              <div className="p-5 flex items-center justify-between">
                <div className="flex items-center space-x-4">
                  <div className="p-2 bg-indigo-500/10 rounded-xl text-indigo-600 dark:text-indigo-400">
                    <Vibrate className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-content2 font-medium">{t('notificationsSettings.vibrate')}</h3>
                  </div>
                </div>
                {/* Toggle */}
                <button 
                  onClick={() => setVibration(!vibration)}
                  className={`w-12 h-6 rounded-full p-1 transition-colors relative flex items-center ${vibration ? 'bg-indigo-500' : 'bg-surface6'}`}
                >
                  <div className={`w-4 h-4 bg-white rounded-full transition-transform ${vibration ? 'translate-x-6' : 'translate-x-0'}`} />
                </button>
             </div>

           </div>
        </div>

      </div>
    </div>
  );
}
