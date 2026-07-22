import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { UserPlus, X, Loader2, Link } from 'lucide-react';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';

export default function InviteResolver() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { token: inviteToken } = useParams();

  const [isLoading, setIsLoading] = useState(true);
  const [inviter, setInviter] = useState<any>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!inviteToken) return;

    const resolveInvite = async () => {
      try {
        const { doc, getDoc } = await import('firebase/firestore');
        const { db } = await import('../../lib/firebase');

        let targetUid = inviteToken;

        // Try reading from invites
        const inviteRef = doc(db, 'invites', inviteToken);
        const inviteSnap = await getDoc(inviteRef);

        if (inviteSnap.exists()) {
          const inviteData = inviteSnap.data();
          if (inviteData.expiresAt && inviteData.expiresAt.toDate() < new Date()) {
            setError(t('inviteResolver.expired'));
            setIsLoading(false);
            return;
          }
          targetUid = inviteData.uid;
        }

        // Fetch user data
        const userRef = doc(db, 'users', targetUid);
        const userSnap = await getDoc(userRef);

        if (userSnap.exists()) {
          setInviter({
            uid: targetUid,
            ...userSnap.data()
          });
        } else {
          setError(t('inviteResolver.notFound'));
        }
      } catch (err) {
        console.error("Invite resolution error:", err);
        setError(t('inviteResolver.failed'));
      } finally {
        setIsLoading(false);
      }
    };

    resolveInvite();
  }, [inviteToken]);

  if (!inviteToken) return null;

  const handleSendRequest = async () => {
    if (!inviter || !inviter.uid) return;
    
    try {
      const { sendFriendRequest } = await import('../../utils/contactsUtils');
      const { useAuthStore } = await import('../../store/authStore');
      
      // need to get currentUser uid
      const currentUser = useAuthStore.getState().user;
      
      if (!currentUser) {
        toast.error(t('inviteResolver.notLoggedIn'));
        // navigate to login logic could go here
        return;
      }
      
      if (currentUser.uid === inviter.uid) {
        toast.error(t('inviteResolver.cannotSendSelf'));
        return;
      }

      await sendFriendRequest(currentUser.uid, inviter.uid);
      toast.success(t('inviteResolver.sent', { name: inviter.displayName }));
      navigate('/app/contacts'); // Navigate to contacts view
    } catch (err: any) {
      toast.error(err.message || t('inviteResolver.failedSend'));
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-root/90 backdrop-blur-md">
      <div className="w-full max-w-md bg-surface2 border border-content2/5 rounded-3xl p-6 shadow-2xl relative animate-in fade-in zoom-in duration-300">
        
        <button 
          onClick={() => navigate('/app')}
          className="absolute top-4 right-4 p-2 text-content2/40 hover:text-content2 bg-content2/5 hover:bg-content2/10 rounded-full transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-12">
            <Loader2 className="w-10 h-10 text-indigo-500 animate-spin mb-4" />
            <h2 className="text-xl font-serif text-content2 mb-1">{t('inviteResolver.resolving')}</h2>
            <p className="text-xs text-content2/50 tracking-widest uppercase">{t('inviteResolver.connecting')}</p>
          </div>
        ) : error ? (
          <div className="flex flex-col items-center justify-center py-8 text-center">
            <div className="w-16 h-16 bg-red-500/10 text-red-500 dark:text-red-400 rounded-full flex items-center justify-center mb-6">
              <Link className="w-8 h-8" />
            </div>
            <h2 className="text-xl font-bold text-content2 mb-2">{t('inviteResolver.invalidLink')}</h2>
            <p className="text-content2/50 text-sm">{error}</p>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center pt-8 pb-4 text-center">
            <div className="relative">
              <img 
                src={inviter?.avatarUrl} 
                alt="Avatar" 
                className="w-24 h-24 rounded-full object-cover border-4 border-surface2 shadow-2xl z-10 relative"
              />
              <div className="absolute -bottom-2 -right-2 w-10 h-10 bg-indigo-600 rounded-full border-4 border-surface2 flex items-center justify-center z-20">
                <UserPlus className="w-4 h-4 text-content2" />
              </div>
            </div>

            <h2 className="text-2xl font-serif text-content2 mt-6 mb-1">{inviter?.displayName}</h2>
            <p className="text-sm text-content2/50 mb-8">{inviter?.about}</p>

            <button 
              onClick={handleSendRequest}
              className="w-full h-14 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl shadow-lg shadow-indigo-600/20 font-medium transition-all"
            >
              {t('inviteResolver.addFriend')}
            </button>
            <button 
              onClick={() => navigate('/app')}
              className="w-full h-14 mt-3 bg-content2/5 hover:bg-content2/10 text-content2/80 rounded-xl font-medium transition-all"
            >
              {t('inviteResolver.cancel')}
            </button>
          </div>
        )}

      </div>
    </div>
  );
}
