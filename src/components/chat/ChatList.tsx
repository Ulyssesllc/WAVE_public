import React, { useEffect, useState } from 'react';
import { collection, query, where, onSnapshot, doc, getDoc, orderBy, updateDoc, arrayUnion, arrayRemove, serverTimestamp } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useAuthStore } from '../../store/authStore';
import { useNavigate, useLocation } from 'react-router-dom';
import { Users, Search, Plus, MessageSquarePlus, MoreVertical, Pin, BellOff, Bell, Trash2 } from 'lucide-react';
import { formatTime, checkUserStatus } from '../../lib/utils';
import { useTranslation } from 'react-i18next';

// Helper component to resolve other user's profile for direct chats
function ChatListItem({ chat, myUid }: { chat: any, myUid: string }) {
  const navigate = useNavigate();
  const [targetUser, setTargetUser] = useState<any>(null);
  const [showMenu, setShowMenu] = useState(false);

  useEffect(() => {
    let unsubUser = () => {};
    if (chat.type === 'direct') {
      const otherUid = chat.participants.find((p: string) => p !== myUid);
      if (otherUid) {
        unsubUser = onSnapshot(doc(db, 'users', otherUid), snap => {
          if (snap.exists()) setTargetUser(snap.data());
        });
      }
    }
    return unsubUser;
  }, [chat, myUid]);

  const { t } = useTranslation();
  const displayName = chat.type === 'group' ? chat.groupName : (targetUser?.displayName || t('chatList.unknownUser'));
  const avatarUrl = chat.type === 'group' ? chat.groupAvatar : targetUser?.avatarUrl;
  const unreadCount = chat.unreadCount?.[myUid] || 0;
  
  // Format the last message time
  let timeString = '';
  if (chat.lastMessageTime) {
    const d = chat.lastMessageTime.toDate();
    timeString = formatTime(d);
  }

  const isOnline = chat.type === 'direct' ? checkUserStatus(targetUser) : false;
  const isPinned = chat.pinnedBy?.includes(myUid);
  const isMuted = chat.mutedBy?.includes(myUid);

  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  useEffect(() => {
    // If not showing menu, reset confirm
    if (!showMenu) setShowDeleteConfirm(false);
  }, [showMenu]);

  const handlePinChat = async (e: React.MouseEvent) => {
    e.stopPropagation();
    setShowMenu(false);
    try {
      await updateDoc(doc(db, 'chats', chat.id), {
        pinnedBy: isPinned ? arrayRemove(myUid) : arrayUnion(myUid),
        updatedAt: serverTimestamp()
      });
    } catch (error) { console.error(error); }
  };

  const handleMuteChat = async (e: React.MouseEvent) => {
    e.stopPropagation();
    setShowMenu(false);
    try {
      await updateDoc(doc(db, 'chats', chat.id), {
        mutedBy: isMuted ? arrayRemove(myUid) : arrayUnion(myUid),
        updatedAt: serverTimestamp()
      });
    } catch (error) { console.error(error); }
  };

  const handleDeleteChat = async (e: React.MouseEvent) => {
    e.stopPropagation();
    
    // Instead of browser confirm, we use inline confirm state
    if (!showDeleteConfirm) {
      setShowDeleteConfirm(true);
      return;
    }
    
    setShowMenu(false);
    try {
      await updateDoc(doc(db, 'chats', chat.id), {
        deletedFor: arrayUnion(myUid),
        [`clearedAt.${myUid}`]: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
    } catch (error) {
      console.error("Error deleting chat:", error);
      alert("Failed to delete chat: " + (error instanceof Error ? error.message : String(error)));
    }
  };

  return (
    <div 
      onClick={() => navigate(`/chat/${chat.id}`)}
      onMouseLeave={() => setShowMenu(false)}
      className={`relative flex items-center p-3 rounded-2xl cursor-pointer transition-all bg-transparent hover:bg-content2/5 border border-transparent hover:border-content2/10 group ${isPinned ? 'bg-indigo-500/5' : ''} ${showMenu ? 'z-50' : 'z-0'}`}
    >
      {/* Avatar */}
      <div className="relative">
        <div className="w-14 h-14 rounded-full flex-shrink-0 flex items-center justify-center bg-indigo-500/10 border border-indigo-500/20 overflow-hidden">
          {avatarUrl ? (
             <img src={avatarUrl} alt="Avatar" className="w-full h-full object-cover" />
          ) : (
             chat.type === 'group' ? <Users className="w-6 h-6 text-indigo-600 dark:text-indigo-400 opacity-50" /> : <span className="text-xl text-indigo-600 dark:text-indigo-400 font-bold">{displayName.charAt(0).toUpperCase()}</span>
          )}
        </div>
        {isOnline && (
          <div className="absolute bottom-0 right-0 w-4 h-4 bg-emerald-500 rounded-full border-2 border-root shadow-sm shadow-emerald-500/20" />
        )}
      </div>

      <div className="flex-1 min-w-0 ml-4 relative">
        <div className="flex items-center justify-between mb-1">
          <div className="flex items-center min-w-0 mr-2 flex-1">
            <h3 className="text-[15px] font-semibold text-content2 truncate group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
              {displayName}
            </h3>
            {isMuted && <BellOff className="w-3.5 h-3.5 text-content2/40 ml-1.5 flex-shrink-0" />}
            {unreadCount > 0 && !isMuted ? (
              <span className="ml-2 flex-shrink-0 w-5 h-5 bg-indigo-500 rounded-full text-[10px] flex items-center justify-center font-bold text-white">
                {unreadCount}
              </span>
            ) : unreadCount > 0 && isMuted ? (
              <span className="ml-2 flex-shrink-0 w-5 h-5 bg-content2/20 rounded-full text-[10px] flex items-center justify-center font-bold text-content2">
                {unreadCount}
              </span>
            ) : null}
          </div>
          <span className="text-xs text-content2/40 whitespace-nowrap flex-shrink-0 flex items-center">
            {isPinned && <Pin className="w-3 h-3 text-indigo-600 dark:text-indigo-400 mr-1" />}
            {timeString}
          </span>
        </div>
        <p className={`text-sm truncate ${unreadCount > 0 ? 'text-content2 font-medium' : 'text-content2/50'}`}>
          {chat.lastMessageSnippet || chat.lastMessage || t('chatList.drafting')}
        </p>

        {/* Dropdown Menu */}
        <div className={`absolute right-2 top-1/2 -translate-y-1/2 flex items-center transition-opacity ${showMenu ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`}>
          <div className="relative">
            <button 
              onClick={(e) => { e.stopPropagation(); setShowMenu(!showMenu); }}
              className="p-1.5 bg-surface2 hover:bg-surface3 rounded-full text-content2/70 hover:text-content2 transition-colors border border-content2/10 shadow-lg"
            >
              <MoreVertical className="w-4 h-4" />
            </button>
            {showMenu && (
              <div className="absolute right-0 top-full mt-1 w-56 bg-surface2 border border-content2/10 rounded-xl shadow-xl z-[100] overflow-hidden py-1 divide-y divide-content2/5">
                <button 
                  onClick={handlePinChat}
                  className="w-full flex items-center px-4 py-3 text-sm text-left text-content2/80 hover:text-content2 hover:bg-content2/5 transition-colors"
                >
                  <Pin className="w-4 h-4 mr-3 text-indigo-600 dark:text-indigo-400" />
                  {isPinned ? (t('chatList.unpinChat') || 'Unpin Chat') : (t('chatList.pinChat') || 'Pin Chat')}
                </button>
                <button 
                  onClick={handleMuteChat}
                  className="w-full flex items-center px-4 py-3 text-sm text-left text-content2/80 hover:text-content2 hover:bg-content2/5 transition-colors"
                >
                  {isMuted ? <Bell className="w-4 h-4 mr-3 text-emerald-600 dark:text-emerald-400" /> : <BellOff className="w-4 h-4 mr-3 text-amber-600 dark:text-amber-400" />}
                  {isMuted ? (t('chatList.unmuteChat') || 'Unmute Notifications') : (t('chatList.muteChat') || 'Mute Notifications')}
                </button>
                <button 
                  onClick={handleDeleteChat}
                  className="w-full flex items-center px-4 py-3 text-sm text-left text-red-500 dark:text-red-400 hover:text-red-300 hover:bg-red-500/10 transition-colors"
                >
                  <Trash2 className="w-4 h-4 mr-3" />
                  {showDeleteConfirm ? (t('chatList.confirm') || 'Confirm Delete') : (t('chatList.deleteChat') || 'Delete Conversation')}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function ChatList() {
  const { t } = useTranslation();
    const { user, profile } = useAuthStore();
  const navigate = useNavigate();
  const location = useLocation();
  const [chats, setChats] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'direct' | 'group' | 'unread'>(location.state?.filter || 'all');

  useEffect(() => {
    if (!user) return;

    // We do not use orderBy('updatedAt') directly here to avoid requiring composite indexes immediately from the user.
    // Instead we query by participants, and then sort client-side. Realistically limit logic to 100 recent chats.
    const q = query(
      collection(db, 'chats'), 
      where('participants', 'array-contains', user.uid)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const fetchedChats = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }))
        .filter((chat: any) => !chat.deletedFor?.includes(user.uid));
      
      // Sort client-side by updated timestamp
      fetchedChats.sort((a: any, b: any) => {
        const aPinned = a.pinnedBy?.includes(user?.uid) ? 1 : 0;
        const bPinned = b.pinnedBy?.includes(user?.uid) ? 1 : 0;
        if (aPinned !== bPinned) {
          return bPinned - aPinned;
        }
        
        const timeA = a.lastMessageTime?.toMillis() || 0;
        const timeB = b.lastMessageTime?.toMillis() || 0;
        return timeB - timeA;
      });

      setChats(fetchedChats);
    });

    return () => unsubscribe();
  }, [user]);

  const filteredChats = chats.filter(chat => {
      if (chat.deletedFor?.includes(user?.uid)) return false;
      
      // Filter by type
      if (filter === 'direct' && chat.type !== 'direct') return false;
      if (filter === 'group' && chat.type !== 'group') return false;
      if (filter === 'unread' && (chat.unreadCount?.[user?.uid!] || 0) === 0) return false;

      if (!search.trim()) return true;
      // Note: Full searching across all direct message user names requires the resolved data, 
      // but for structural simplicity we allow rough searching of group names or latest snippets.
      const term = search.toLowerCase();
      if (chat.type === 'group' && chat.groupName?.toLowerCase().includes(term)) return true;
      if (chat.lastMessageSnippet?.toLowerCase().includes(term)) return true;
      if (chat.lastMessage?.toLowerCase().includes(term)) return true;
      return false;
  });

  return (
    <div className="flex flex-col h-full bg-transparent">
      {/* Top Header Actions */}
      <div className="p-4 pt-[calc(1rem+env(safe-area-inset-top))] md:p-6 md:pt-6 space-y-4 pb-2 z-10 sticky top-0 bg-surface2 border-b border-content2/5">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-serif font-semibold text-content2 tracking-wide">{t('nav.chats')}</h1>
          <div className="flex items-center space-x-2">
            <button 
              onClick={() => navigate('/create-group')}
              className="p-2.5 bg-content2/5 hover:bg-content2/10 text-content2/70 hover:text-content2 rounded-xl transition-all"
              title={t('chatList.createNewGroup')}
            >
              <Users className="w-5 h-5" />
            </button>
            <button 
              onClick={() => navigate('/app/contacts')} // Go to contacts to start new DM
              className="p-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl shadow-lg shadow-indigo-600/20 transition-all font-medium"
              title={t('chatList.newMessage')}
            >
              <MessageSquarePlus className="w-5 h-5" />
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

        <div className="relative group">
          <input 
            type="text" 
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('chatList.searchMessages')}
            className="w-full bg-surface4 border border-content2/5 rounded-xl py-3 pl-11 pr-4 text-sm focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 text-content2 placeholder-content2/40 transition-all shadow-inner" 
          />
          <Search className="w-4 h-4 absolute left-4 top-3.5 text-content2/30 group-focus-within:text-indigo-600 dark:group-focus-within:text-indigo-400 transition-colors" />
        </div>

        {/* Filter Chips */}
        <div className="flex space-x-2 overflow-x-auto pb-1 scrollbar-hide">
          {(['all', 'direct', 'group', 'unread'] as const).map(f => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors ${filter === f ? 'bg-indigo-500 text-white shadow-md' : 'bg-surface3 text-content2/70 hover:bg-content2/10 hover:text-content2'}`}
            >
              {f === 'all' && (t('chatList.filterAll') || 'All')}
              {f === 'direct' && (t('chatList.filterDirect') || 'Personal')}
              {f === 'group' && (t('chatList.filterGroup') || 'Group')}
              {f === 'unread' && (t('chatList.filterUnread') || 'Unread')}
            </button>
          ))}
        </div>
      </div>

      {/* Roster Area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-1">
        {chats.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-48 text-center text-content2/40">
            <button 
              onClick={() => navigate('/app/contacts')}
              className="p-4 bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 rounded-full transition-all mb-4"
            >
              <MessageSquarePlus className="w-8 h-8 opacity-80" />
            </button>
            <p className="text-sm font-medium">{t('chatList.noConversations')}</p>
            <p className="text-xs mt-1">{t('chatList.tapNewChat')}</p>
          </div>
        ) : (
          filteredChats.map(chat => (
            <ChatListItem key={chat.id} chat={chat} myUid={user!.uid} />
          ))
        )}
      </div>
    </div>
  );
}
