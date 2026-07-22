import React, { useEffect, useState } from 'react';
import { X, User, MessageSquare, Phone, MoreVertical } from 'lucide-react';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { checkUserStatus } from '../../lib/utils';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';

interface UserProfileModalProps {
  uid: string;
  onClose: () => void;
  onNavigateToChat?: (uid: string) => void;
}

export default function UserProfileModal({ uid, onClose, onNavigateToChat }: UserProfileModalProps) {
  const { t } = useTranslation();
  const [profile, setProfile] = useState<{ displayName: string, avatarUrl?: string, about?: string, lastSeen?: Date, isOnline?: boolean } | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;
    (async () => {
      try {
        const snap = await getDoc(doc(db, 'users', uid));
        if (snap.exists() && isMounted) {
          const data = snap.data();
          const isActuallyOnline = checkUserStatus(data);
          setProfile({
            displayName: data.displayName,
            avatarUrl: data.avatarUrl,
            about: data.about,
            lastSeen: data.lastSeen?.toDate?.(),
            isOnline: isActuallyOnline
          });
        }
      } catch (err) {
        console.error("Error fetching user profile", err);
      } finally {
        if (isMounted) setLoading(false);
      }
    })();

    return () => { isMounted = false; };
  }, [uid]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
      <div className="bg-surface4 rounded-3xl w-full max-w-sm overflow-hidden flex flex-col shadow-2xl border border-content2/5 animate-in slide-in-from-bottom-4 relative">
        <button onClick={onClose} className="absolute top-4 right-4 p-2 bg-black/20 hover:bg-black/40 text-content2 rounded-full z-10 transition-colors backdrop-blur-md cursor-pointer">
          <X className="w-5 h-5" />
        </button>

        {loading ? (
          <div className="p-8 flex flex-col items-center justify-center">
             <div className="w-24 h-24 rounded-full bg-content2/5 animate-pulse mb-4"></div>
             <div className="w-32 h-6 bg-content2/5 animate-pulse rounded-md mb-2"></div>
             <div className="w-48 h-4 bg-content2/5 animate-pulse rounded-md"></div>
          </div>
        ) : profile ? (
          <>
            <div className="relative h-32 bg-gradient-to-br from-indigo-600/40 to-purple-600/40">
               {/* Cover Image Placeholder */}
            </div>
            <div className="flex flex-col items-center px-6 pb-6 -mt-16">
              <div className="w-28 h-28 rounded-full bg-surface4 p-1.5 mb-3 relative">
                {profile.avatarUrl ? (
                  <img src={profile.avatarUrl} alt={profile.displayName} className="w-full h-full object-cover rounded-full bg-surface6" />
                ) : (
                  <div className="w-full h-full rounded-full bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 flex items-center justify-center text-3xl font-bold">
                    {profile.displayName?.substring(0,2).toUpperCase() || '?'}
                  </div>
                )}
                {profile.isOnline && (
                  <div className="absolute bottom-2 right-2 w-5 h-5 bg-green-500 border-4 border-surface4 rounded-full"></div>
                )}
              </div>
              
              <h2 className="text-2xl font-bold tracking-tight text-content2">{profile.displayName}</h2>
              <p className="text-sm text-content2/50 font-medium mt-1">
                {profile.isOnline ? t('chatRoom.online') : profile.lastSeen ? `${t('chatRoom.lastSeen')} ${profile.lastSeen.toLocaleDateString()}` : t('chatRoom.offline')}
              </p>
              
              {profile.about && (
                <div className="mt-6 w-full text-center">
                  <p className="text-content2/80 text-sm leading-relaxed p-4 bg-content2/5 rounded-2xl">
                    {profile.about}
                  </p>
                </div>
              )}
              
              {onNavigateToChat && (
                <div className="mt-6 flex space-x-3 w-full">
                  <button onClick={() => { onClose(); onNavigateToChat(uid); }} className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white font-medium py-3 rounded-xl transition-colors shadow-lg shadow-indigo-600/20 flex items-center justify-center">
                    <MessageSquare className="w-5 h-5 mr-2" />
                    {t('nav.chats') || 'Message'}
                  </button>
                  <button className="p-3 bg-content2/5 hover:bg-content2/10 rounded-xl transition-colors text-content2">
                    <Phone className="w-5 h-5" />
                  </button>
                </div>
              )}
            </div>
          </>
        ) : (
          <div className="p-8 text-center text-content2/50">User not found</div>
        )}
      </div>
    </div>
  );
}
