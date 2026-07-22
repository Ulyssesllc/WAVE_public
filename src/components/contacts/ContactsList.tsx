import React, { useEffect, useState } from 'react';
import { collection, onSnapshot, doc, getDoc, query } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useAuthStore } from '../../store/authStore';
import { useNavigate } from 'react-router-dom';
import { User, UserPlus, Check, X, MessageSquare, Search, ShieldAlert, Loader2, Slash, MoreVertical, UserMinus } from 'lucide-react';
import { getOrCreateDirectChat, blockUser, unblockUser } from '../../utils/chatUtils';
import { acceptFriendRequest, declineOrUnfriend } from '../../utils/contactsUtils';
import { checkUserStatus } from '../../lib/utils';
import SearchUsersModal from './SearchUsersModal';
import UserProfileModal from '../profile/UserProfileModal';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';

function ContactCard({ connectionId, connectionMap, onStartChat, isBlocked, onBlockToggle, onAvatarClick, searchQuery = '' }: any) {
  const { t } = useTranslation();
  const { user } = useAuthStore();
  const [targetUser, setTargetUser] = useState<any>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [isActuallyOnline, setIsActuallyOnline] = useState(false);
  
  // Connection mapping status evaluates how they map locally
  const status = connectionMap?.status;

  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  useEffect(() => {
    if (!showMenu) setShowDeleteConfirm(false);
  }, [showMenu]);

  useEffect(() => {
    const unsub = onSnapshot(doc(db, 'users', connectionId), (snap) => {
      if (snap.exists()) {
        const uDat = snap.data();
        setTargetUser(uDat);
        setIsActuallyOnline(checkUserStatus(uDat));
      }
    });
    return unsub;
  }, [connectionId]);

  if (!targetUser || !user) return null;

  // Filter out if it doesn't match the search query (by name or email)
  const qLower = searchQuery.toLowerCase();
  const matchesSearch = !qLower || 
    (targetUser.displayName && targetUser.displayName.toLowerCase().includes(qLower)) ||
    (targetUser.email && targetUser.email.toLowerCase().includes(qLower));

  if (!matchesSearch) return null;

  const handleAccept = async (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsProcessing(true);
    try {
      await acceptFriendRequest(user.uid, connectionId);
      toast.success(`You are now friends with ${targetUser.displayName}!`);
    } catch (err: any) {
      toast.error(err.message || 'Failed to accept request.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDecline = async (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsProcessing(true);
    try {
      await declineOrUnfriend(user.uid, connectionId);
      toast.success("Request declined.");
    } catch (err: any) {
      toast.error(err.message || 'Failed to decline request.');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div 
      onClick={() => status === 'friends' && !isBlocked && onStartChat(connectionId)}
      className={`flex items-center p-4 bg-surface4 border border-content2/5 rounded-2xl shadow-lg transition-all ${status === 'friends' && !isBlocked ? 'cursor-pointer hover:border-indigo-500/50 hover:bg-content2/5 group' : ''} ${isBlocked ? 'opacity-50 grayscale bg-surface1' : ''}`}
      onMouseLeave={() => setShowMenu(false)}
    >
      <div 
        className="relative shrink-0" 
        onClick={(e) => { e.stopPropagation(); if (onAvatarClick) onAvatarClick(connectionId); }}
      >
        <div className="w-12 h-12 rounded-full bg-indigo-500/10 flex items-center justify-center border border-indigo-500/20 overflow-hidden">
          {targetUser.avatarUrl ? (
             <img src={targetUser.avatarUrl} alt="Avatar" className="w-full h-full object-cover" />
          ) : (
             <User className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
          )}
        </div>
        {status === 'friends' && !isBlocked && isActuallyOnline && (
          <div className="absolute bottom-0 right-0 w-3.5 h-3.5 bg-emerald-500 rounded-full border-2 border-surface4 shadow-sm shadow-emerald-500/20" />
        )}
      </div>

      <div className="flex-1 min-w-0 ml-4 relative">
        <h3 className={`text-sm font-semibold text-content2 truncate ${status === 'friends' && !isBlocked ? 'group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors' : ''}`}>
          {targetUser.displayName} 
        </h3>
        <p className={`text-xs truncate ${isBlocked ? 'text-red-500/80 dark:text-red-400/80 font-medium tracking-wide' : 'text-content2/50'}`}>
          {isBlocked ? t('contacts.blockedUser') : (status === 'friends' ? targetUser.about || 'Available' : status.replace('_', ' ').toUpperCase())}
        </p>
      </div>

      <div className="flex items-center space-x-2 pl-2 relative">
        {status === 'friends' && !isBlocked && (
           <div className="p-2 bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 rounded-full group-hover:bg-indigo-600 group-hover:text-white transition-all shadow-md">
             <MessageSquare className="w-4 h-4" />
           </div>
        )}
        {status === 'pending_received' && !isBlocked && (
          isProcessing ? (
            <Loader2 className="w-5 h-5 text-content2/40 animate-spin mr-2" />
          ) : (
            <>
              <button onClick={handleDecline} className="p-2 bg-red-500/10 text-red-500 dark:text-red-400 hover:bg-red-500 hover:text-white rounded-full transition-colors"><X className="w-4 h-4" /></button>
              <button onClick={handleAccept} className="p-2 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500 hover:text-white rounded-full transition-colors"><Check className="w-4 h-4" /></button>
            </>
          )
        )}
        {status === 'pending_sent' && !isBlocked && (
           <span className="text-[10px] font-bold tracking-widest uppercase text-content2/30 mr-2">{t('contacts.sent')}</span>
        )}
        
        {/* Block Menu Dropdown for established connections (Friends) or if they are currently blocked */}
        {(status === 'friends' || isBlocked) && (
          <div className="relative">
            <button 
              onClick={(e) => { e.stopPropagation(); setShowMenu(!showMenu); }} 
              className="p-2 text-content2/40 hover:text-content2 transition-colors ml-1 focus:outline-none"
            >
              <MoreVertical className="w-4 h-4" />
            </button>
            {showMenu && (
              <div className="absolute right-0 top-full mt-1 w-32 bg-surface2 border border-content2/10 rounded-xl shadow-xl overflow-hidden z-50">
                <button 
                  onClick={(e) => {
                    e.stopPropagation();
                    setShowMenu(false);
                    onBlockToggle(connectionId, isBlocked);
                  }}
                  className={`w-full text-left px-4 py-2 text-xs font-medium transition-colors flex items-center space-x-2 ${isBlocked ? 'text-content2/70 hover:bg-content2/10 hover:text-content2' : 'text-red-500 dark:text-red-400 hover:bg-red-500/10'}`}
                >
                  <Slash className="w-3.5 h-3.5" />
                  <span>{isBlocked ? t('contacts.unblockUser') : t('contacts.blockUser')}</span>
                </button>
                {status === 'friends' && !isBlocked && (
                  <button 
                    onClick={async (e) => {
                      e.stopPropagation();
                      if (!showDeleteConfirm) {
                        setShowDeleteConfirm(true);
                        return;
                      }
                      setShowMenu(false);
                      try { 
                        await declineOrUnfriend(user!.uid, connectionId); 
                        toast.success(t('contacts.removeContact') || "Contact removed");
                      } catch(err: any){
                        toast.error(err.message);
                      }
                    }}
                    className={`w-full text-left px-4 py-2 text-xs font-medium transition-colors flex items-center space-x-2 text-red-500 dark:text-red-400 hover:bg-red-500/10`}
                  >
                    <UserMinus className="w-3.5 h-3.5" />
                    <span>{showDeleteConfirm ? t('chatList.confirm') || 'Confirm?' : t('contacts.removeContact') || 'Remove Contact'}</span>
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default function ContactsList() {
  const { t } = useTranslation();
  const { user, profile } = useAuthStore();
  const navigate = useNavigate();
  const [connections, setConnections] = useState<any[]>([]);
  const [blockedUIDs, setBlockedUIDs] = useState<string[]>([]);
  const [activeTab, setActiveTab] = useState<'friends' | 'pending' | 'blocked'>('friends');
  const [isSearchModalOpen, setIsSearchModalOpen] = useState(false);
  const [localSearchQuery, setLocalSearchQuery] = useState('');
  const [selectedProfileId, setSelectedProfileId] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    
    // We bind to the subcollection natively for absolute real-time connections
    const q = query(collection(db, 'users', user.uid, 'connections'));
    const unsubscribeConns = onSnapshot(q, (snapshot) => {
      const connData = snapshot.docs.map(doc => ({ targetUid: doc.id, ...doc.data() }));
      setConnections(connData);
    });

    // We also bind to the user's primary document to watch for 'blockedContacts' changes efficiently
    const userDocRef = doc(db, 'users', user.uid);
    const unsubscribeUser = onSnapshot(userDocRef, (docSnap) => {
      if (docSnap.exists()) {
         const data = docSnap.data();
         setBlockedUIDs(data.blockedContacts || []);
      }
    });

    return () => {
      unsubscribeConns();
      unsubscribeUser();
    };
  }, [user]);

  const friends = connections.filter(c => c.status === 'friends' && !blockedUIDs.includes(c.targetUid));
  const pending = connections.filter(c => (c.status === 'pending_sent' || c.status === 'pending_received') && !blockedUIDs.includes(c.targetUid));
  const blocked = connections.filter(c => blockedUIDs.includes(c.targetUid)); // Only track connections that are blocked for the UI right now

  const activeSet = activeTab === 'friends' ? friends : activeTab === 'pending' ? pending : blocked;
  const pendingCount = pending.filter(c => c.status === 'pending_received').length;

  const handleStartChat = async (targetUid: string) => {
    if (!user) return;
    if (blockedUIDs.includes(targetUid)) {
      toast.error(t('contacts.cannotMessageBlocked'));
      return;
    }
    try {
      const chatId = await getOrCreateDirectChat(user.uid, targetUid);
      navigate(`/chat/${chatId}`);
    } catch (err: any) {
      toast.error(err.message || 'Failed to start conversation');
    }
  };

  const handleBlockToggle = async (targetUid: string, currentlyBlocked: boolean) => {
    if (!user) return;
    try {
      if (currentlyBlocked) {
        await unblockUser(user.uid, targetUid);
      } else {
        await blockUser(user.uid, targetUid);
      }
    } catch (e) {}
  };

  return (
    <div className="flex flex-col h-full bg-transparent relative">
      {isSearchModalOpen && <SearchUsersModal onClose={() => setIsSearchModalOpen(false)} />}
      
      {/* Header */}
      <div className="p-4 pt-[calc(1rem+env(safe-area-inset-top))] md:p-6 md:pt-6 space-y-4 pb-4 z-10 sticky top-0 bg-surface2 border-b border-content2/5">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-serif font-semibold text-content2 tracking-wide">{t('contacts.title')}</h1>
          <div className="flex items-center space-x-2">
            <button 
              onClick={() => setIsSearchModalOpen(true)}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl shadow-lg shadow-indigo-600/20 transition-all font-medium flex items-center space-x-2 text-sm"
            >
              <UserPlus className="w-4 h-4" />
              <span>{t('contacts.addFriend')}</span>
            </button>
            <div 
              onClick={() => navigate('/app/settings')} 
              className="md:hidden ml-2 flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-gradient-to-br from-indigo-500/20 to-violet-500/20 text-indigo-600 dark:text-indigo-400 border border-content2/10 text-sm font-bold shadow-sm transition-opacity hover:opacity-80 overflow-hidden"
            >
              {profile?.avatarUrl ? (
                <img src={profile.avatarUrl} alt="Avatar" className="w-full h-full object-cover" />
              ) : (
                profile?.displayName?.charAt(0).toUpperCase() || user?.email?.charAt(0).toUpperCase() || 'U'
              )}
            </div>
          </div>
        </div>

        {/* Local Search Bar */}
        <div className="relative">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
            <Search className="h-4 w-4 text-content2/40" />
          </div>
          <input
            type="text"
            placeholder={t('contacts.searchPlaceholder')}
            value={localSearchQuery}
            onChange={(e) => setLocalSearchQuery(e.target.value)}
            className="w-full bg-surface4 border border-content2/5 text-content2 text-sm rounded-xl pl-10 pr-4 py-2.5 focus:outline-none focus:ring-1 focus:ring-indigo-500/50 focus:border-indigo-500/50 transition-all placeholder:text-content2/20"
          />
        </div>

        {/* Tab Pills */}
        <div className="flex space-x-2 bg-surface4 p-1.5 rounded-2xl border border-content2/5 shadow-inner">
           <button 
             onClick={() => setActiveTab('friends')}
             className={`flex-1 py-2 text-sm font-medium rounded-xl transition-all ${activeTab === 'friends' ? 'bg-surface6 text-content2 shadow-md' : 'text-content2/40 hover:text-content2/70'}`}
           >
             {t('contacts.friends')} ({friends.length})
           </button>
           <button 
             onClick={() => setActiveTab('pending')}
             className={`flex-1 py-2 text-sm font-medium rounded-xl transition-all relative ${activeTab === 'pending' ? 'bg-surface6 text-content2 shadow-md' : 'text-content2/40 hover:text-content2/70'}`}
           >
             {t('contacts.pending')}
             {pendingCount > 0 && (
                <span className="absolute top-1/2 -translate-y-1/2 right-2 w-5 h-5 bg-red-500 rounded-full text-[10px] font-bold text-white flex items-center justify-center border-2 border-surface4">
                  {pendingCount}
                </span>
             )}
           </button>
           {blocked.length > 0 && (
             <button 
               onClick={() => setActiveTab('blocked')}
               className={`py-2 px-3 text-sm font-medium rounded-xl transition-all ${activeTab === 'blocked' ? 'bg-red-500/10 text-red-500 dark:text-red-400' : 'text-content2/40 hover:text-content2/70'}`}
             >
               <Slash className="w-4 h-4" />
             </button>
           )}
        </div>
      </div>

      {/* Roster Area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {(activeSet.length === 0 && !localSearchQuery) ? (
          <div className="flex flex-col items-center justify-center h-64 text-center">
            {activeTab === 'friends' ? (
              <>
                <div className="w-16 h-16 rounded-full bg-content2/5 flex items-center justify-center mb-4 border border-content2/10">
                  <UserPlus className="w-8 h-8 text-content2/20" />
                </div>
                <h3 className="text-content2 font-medium text-lg mb-1">{t('contacts.noFriends')}</h3>
                <p className="text-content2/40 text-sm max-w-[200px]">{t('contacts.noFriendsDesc')}</p>
              </>
            ) : activeTab === 'pending' ? (
              <>
                <ShieldAlert className="w-12 h-12 text-content2/20 mb-4" />
                <p className="text-content2/40 text-sm font-medium">{t('contacts.noPending')}</p>
              </>
            ) : (
              <p className="text-content2/40 text-sm font-medium">{t('contacts.noBlocked')}</p>
            )}
          </div>
        ) : (
          activeSet.map(conn => (
            <ContactCard 
              key={conn.targetUid} 
              connectionId={conn.targetUid} 
              connectionMap={conn} 
              isBlocked={blockedUIDs.includes(conn.targetUid)}
              onBlockToggle={handleBlockToggle}
              onStartChat={handleStartChat} 
              onAvatarClick={setSelectedProfileId}
              searchQuery={localSearchQuery}
            />
          ))
        )}
      </div>

      {selectedProfileId && (
        <UserProfileModal 
          uid={selectedProfileId}
          onClose={() => setSelectedProfileId(null)}
          onNavigateToChat={(uid) => {
             setSelectedProfileId(null);
             handleStartChat(uid);
          }}
        />
      )}
    </div>
  );
}
