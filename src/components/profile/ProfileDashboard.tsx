import { useState, useEffect } from 'react';
import { Bug, ArrowLeft } from 'lucide-react';
import { useAuthStore } from '../../store/authStore';
import { useTranslation } from 'react-i18next';
import { generateDummyData } from '../../utils/dummyDataUtils';
import { collection, query, where, onSnapshot } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useNavigate } from 'react-router-dom';

export default function ProfileDashboard({ onBack }: { onBack?: () => void }) {
  const { t } = useTranslation();
  const { profile, user } = useAuthStore();
  const [isSeeding, setIsSeeding] = useState(false);
  const navigate = useNavigate();
  
  const [connectionsCount, setConnectionsCount] = useState(0);
  const [groupsCount, setGroupsCount] = useState(0);

  useEffect(() => {
    if (!user) return;

    // Listen to connections count (friends only)
    const unsubConnections = onSnapshot(collection(db, 'users', user.uid, 'connections'), (snap) => {
      let count = 0;
      snap.forEach(doc => {
        if (doc.data().status === 'friends') count++;
      });
      setConnectionsCount(count);
    });

    // Listen to groups count
    const qGroups = query(
      collection(db, 'chats'),
      where('type', '==', 'group'),
      where('participants', 'array-contains', user.uid)
    );
    const unsubGroups = onSnapshot(qGroups, (snap) => {
      const activeGroups = snap.docs.filter(doc => !doc.data().deletedFor?.includes(user.uid));
      setGroupsCount(activeGroups.length);
    });

    return () => {
      unsubConnections();
      unsubGroups();
    };
  }, [user]);

  const handleSeedData = async () => {
    if (!user) return;
    setIsSeeding(true);
    try {
      await generateDummyData(user.uid);
    } finally {
      setIsSeeding(false);
    }
  };

  return (
    <div className="flex flex-col h-full bg-app text-content1 w-full max-w-3xl mx-auto">
      <header className="flex min-h-[72px] items-center justify-between px-4 lg:px-8 bg-app/0 pt-[calc(2rem+env(safe-area-inset-top))] pb-4 z-10 w-full shrink-0">
        <div className="flex items-center">
          {onBack && (
            <button onClick={onBack} className="p-2 -ml-2 mr-2 md:hidden text-content2/40 hover:text-content2 transition-colors">
              <ArrowLeft className="w-6 h-6" />
            </button>
          )}
          <h1 className="text-2xl font-semibold text-content2 font-serif tracking-wide">{t('account.title')}</h1>
        </div>
        <button 
          onClick={handleSeedData}
          disabled={isSeeding}
          className="flex items-center space-x-2 text-xs font-medium text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 hover:bg-emerald-500/20 px-3 py-1.5 rounded-lg transition-colors border border-emerald-500/20 disabled:opacity-50"
        >
          <Bug className="w-3.5 h-3.5" />
          <span>{isSeeding ? 'Seeding...' : 'Seed Test Data'}</span>
        </button>
      </header>

      <div className="flex-1 overflow-y-auto p-4 lg:p-8 pb-[calc(2rem+env(safe-area-inset-bottom))] space-y-8">
        
        {/* Profile Identity Card */}
        <div className="bg-surface2 border border-content2/5 rounded-3xl p-6 shadow-2xl relative overflow-hidden isolate">
           <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-500/10 blur-[80px] -z-10 rounded-full pointer-events-none" />
           
           <div className="flex flex-col md:flex-row items-center md:items-start space-x-0 md:space-x-6">
              <div className="relative mb-6 md:mb-0">
                <div className="w-24 h-24 md:w-32 md:h-32 rounded-full border-2 border-indigo-500/30 overflow-hidden flex items-center justify-center bg-indigo-500/10">
                  {profile?.avatarUrl ? (
                    <img src={profile.avatarUrl} alt="Avatar" className="w-full h-full object-cover" />
                  ) : (
                    <span className="text-4xl text-indigo-600 dark:text-indigo-400 font-bold">{profile?.displayName?.charAt(0).toUpperCase()}</span>
                  )}
                </div>
              </div>
              
              <div className="flex-1 text-center md:text-left">
                 <h2 className="text-2xl md:text-3xl font-serif text-content2 mb-2">{profile?.displayName}</h2>
                 <p className="text-indigo-600 dark:text-indigo-400 font-medium mb-1 text-sm">{profile?.email}</p>
                 <p className="text-content2/50 text-sm mt-4 max-w-md">{profile?.about || 'Hey there! I am using Wave Messenger.'}</p>
                 
                 <div className="flex items-center justify-center md:justify-start space-x-2 mt-6">
                    <div 
                      onClick={() => navigate('/app/contacts')}
                      className="text-center md:text-left cursor-pointer hover:bg-content2/5 p-2 px-4 rounded-xl transition-colors"
                    >
                       <span className="block text-xl font-bold text-content2">{connectionsCount}</span>
                       <span className="text-[10px] uppercase tracking-widest text-content2/40">{t('account.connections')}</span>
                    </div>
                    <div className="h-8 w-px bg-content2/10" />
                    <div 
                      onClick={() => navigate('/app', { state: { filter: 'group' } })}
                      className="text-center md:text-left cursor-pointer hover:bg-content2/5 p-2 px-4 rounded-xl transition-colors"
                    >
                       <span className="block text-xl font-bold text-content2">{groupsCount}</span>
                       <span className="text-[10px] uppercase tracking-widest text-content2/40">{t('account.groups')}</span>
                    </div>
                 </div>
              </div>
           </div>
        </div>
      </div>
    </div>
  );
}
