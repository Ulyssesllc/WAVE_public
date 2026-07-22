import React, { useState, useEffect } from 'react';
import { collection, query, where, getDocs, limit } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useAuthStore } from '../../store/authStore';
import { sendFriendRequest } from '../../utils/contactsUtils';
import { Search, X, UserPlus, User, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';

export default function SearchUsersModal({ onClose, onSelect }: { onClose: () => void, onSelect?: (u: any) => void }) {
  const { t } = useTranslation();
  const { user } = useAuthStore();
  const [searchTerm, setSearchTerm] = useState('');
  const [results, setResults] = useState<any[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isSending, setIsSending] = useState<string | null>(null);

  useEffect(() => {
    const delayDebounceFn = setTimeout(async () => {
      if (searchTerm.trim().length < 3) {
        setResults([]);
        return;
      }

      setIsSearching(true);
      try {
        // Fetch by displayName
        const nameQ = query(
          collection(db, 'users'),
          where('displayName', '>=', searchTerm),
          where('displayName', '<=', searchTerm + '\uf8ff'),
          limit(10)
        );
        
        // Fetch by email
        const emailQ = query(
          collection(db, 'users'),
          where('email', '>=', searchTerm),
          where('email', '<=', searchTerm + '\uf8ff'),
          limit(10)
        );

        const [nameSnap, emailSnap] = await Promise.all([
          getDocs(nameQ),
          getDocs(emailQ)
        ]);

        const mergedMap = new Map<string, any>();
        nameSnap.forEach(doc => {
          if (doc.data().uid !== user?.uid) mergedMap.set(doc.id, doc.data());
        });
        emailSnap.forEach(doc => {
          if (doc.data().uid !== user?.uid) mergedMap.set(doc.id, doc.data());
        });

        const users = Array.from(mergedMap.values());
        setResults(users);
      } catch (err) {
        console.error("Search failed:", err);
      } finally {
        setIsSearching(false);
      }
    }, 500);

    return () => clearTimeout(delayDebounceFn);
  }, [searchTerm, user]);

  const handleAction = async (targetUser: any) => {
    if (onSelect) {
      onSelect(targetUser);
      return;
    }
    
    if (!user) return;
    setIsSending(targetUser.uid);
    try {
      await sendFriendRequest(user.uid, targetUser.uid);
      toast.success(t('contacts.friendRequestSent'));
      onClose();
    } catch (err: any) {
      toast.error(err.message || t('contacts.failedToRequest'));
    } finally {
      setIsSending(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="bg-surface2 border border-content2/10 rounded-2xl w-full max-w-md shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-content2/5">
          <h2 className="text-lg font-semibold text-content2">{t('contacts.addFriend')}</h2>
          <button onClick={onClose} className="p-1.5 text-content2/40 hover:text-content2 bg-content2/5 hover:bg-content2/10 rounded-full transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 space-y-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-content2/40" />
            <input
              type="text"
              placeholder={t('contacts.searchByName')}
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              className="w-full bg-surface4 text-content2 border border-content2/10 rounded-xl pl-10 pr-4 py-3 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all placeholder:text-content2/30"
              autoFocus
            />
          </div>

          <div className="min-h-[200px] max-h-[300px] overflow-y-auto space-y-2">
            {isSearching ? (
              <div className="flex flex-col items-center justify-center h-full space-y-3 mt-10">
                <Loader2 className="w-6 h-6 text-indigo-500 animate-spin" />
                <span className="text-content2/40 text-sm">Searching...</span>
              </div>
            ) : searchTerm.trim().length > 0 && searchTerm.trim().length < 3 ? (
               <div className="text-center text-content2/40 text-sm mt-8">{t('contacts.typing')}</div>
            ) : results.length > 0 ? (
              results.map(u => (
                <div key={u.uid} className="flex items-center p-3 bg-content2/5 rounded-xl border border-content2/5">
                   <div className="w-10 h-10 rounded-full bg-indigo-500/10 flex items-center justify-center border border-indigo-500/20 overflow-hidden mr-3">
                    {u.avatarUrl ? (
                      <img src={u.avatarUrl} alt="Avatar" className="w-full h-full object-cover" />
                    ) : (
                      <User className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-content2 font-medium text-sm truncate">{u.displayName}</div>
                    <div className="text-content2/40 text-[11px] truncate">{u.about || 'Available'}</div>
                  </div>
                  <button 
                    onClick={() => handleAction(u)}
                    disabled={isSending === u.uid}
                    className="ml-2 p-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white rounded-full transition-colors flex flex-shrink-0"
                  >
                    {isSending === u.uid ? <Loader2 className="w-4 h-4 animate-spin" /> : (onSelect ? <UserPlus className="w-4 h-4" /> : <UserPlus className="w-4 h-4" />)}
                  </button>
                </div>
              ))
            ) : searchTerm.length >= 3 && results.length === 0 ? (
              <div className="text-center text-content2/40 text-sm mt-8">{t('contacts.noUsersFound')}</div>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
