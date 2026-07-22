import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { ArrowLeft, Phone, Video, MoreVertical, Search, X, Trash2 } from 'lucide-react';
import { useState, useEffect, useRef, Fragment } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import ChatInput from '../components/chat/ChatInput';
import MessageBubble from '../components/chat/MessageBubble';
import CallOverlay from '../components/chat/CallOverlay';
import SecureChatInput from '../components/chat/SecureChatInput';
import ChatSettingsModal from '../components/chat/ChatSettingsModal';
import UserProfileModal from '../components/profile/UserProfileModal';
import { useAuthStore } from '../store/authStore';
import { useWebRTC } from '../hooks/useWebRTC';
import { collection, query, orderBy, onSnapshot, setDoc, addDoc, serverTimestamp, doc, updateDoc, arrayUnion, where, getDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { getOrCreateDirectChat } from '../utils/chatUtils';
import { uploadMedia } from '../lib/storage';
import { checkUserStatus } from '../lib/utils';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
// Encryption removed: messages stored and transmitted as plaintext

export default function ChatRoom() {
  const { t } = useTranslation();
  const { chatId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuthStore();
  
  const [messages, setMessages] = useState<any[]>([]);
  const bottomRef = useRef<HTMLDivElement>(null);

  const [replyToContext, setReplyToContext] = useState<{id: string, text: string, senderId?: string} | null>(null);
  const [editContext, setEditContext] = useState<{id: string, text: string} | null>(null);
  
  const [otherUser, setOtherUser] = useState<{id: string, name: string, status: string, initials: string, avatarUrl?: string, isOnline?: boolean} | null>(null);
  const [chatInfo, setChatInfo] = useState<{ type: string, name?: string, avatar?: string, participants: string[], admins?: string[], createdBy?: string, clearedAt?: any } | null>(null);
  
  const [incomingCall, setIncomingCall] = useState<{ id: string; callerId: string; isVideoCall: boolean } | null>(null);

  const [isSearching, setIsSearching] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchSenderId, setSearchSenderId] = useState('ALL');
  const [searchStartDate, setSearchStartDate] = useState('');
  const [searchEndDate, setSearchEndDate] = useState('');
  
  const [uploadsProgress, setUploadsProgress] = useState<{ [id: string]: { name: string, progress: number, type: string } }>({});
  const [typingUsers, setTypingUsers] = useState<{ [uid: string]: number }>({});
  const [activeTypers, setActiveTypers] = useState<string[]>([]);
  
  const [isGroupSettingsOpen, setIsGroupSettingsOpen] = useState(false);
  const [participantProfiles, setParticipantProfiles] = useState<{[uid: string]: { name: string, avatarUrl?: string }}>({});
  const [selectedUserProfile, setSelectedUserProfile] = useState<string | null>(null);

  const displayedMessages = messages.filter(m => {
    if (chatInfo?.clearedAt?.[user!.uid]) {
      const clearedTime = chatInfo.clearedAt[user!.uid].toMillis?.() || 0;
      const msgTime = m.createdAt?.toMillis?.() || 0;
      // Also check if m.createdAt is completely missing (local optimistic message without server time yet),
      // we usually allow optimistic messages if they are newer.
      if (msgTime > 0 && msgTime <= clearedTime) return false;
    }

    if (!isSearching) return true;
    
    // Check text
      if (searchQuery) {
      const actualText = m.text;
      if (!actualText || !actualText.toLowerCase().includes(searchQuery.toLowerCase())) {
        return false;
      }
    }

    if (searchSenderId !== 'ALL' && m.senderId !== searchSenderId) {
      return false;
    }

    if (searchStartDate) {
      const date = m.createdAt?.toDate();
      if (!date || date < new Date(searchStartDate)) return false;
    }
    
    if (searchEndDate) {
      const date = m.createdAt?.toDate();
      const end = new Date(searchEndDate);
      end.setHours(23, 59, 59, 999);
      if (!date || date > end) return false;
    }

    return true;
  });

  useEffect(() => {
    const updateActiveTypers = () => {
      if (!user) return;
      const now = Date.now();
      const active = Object.keys(typingUsers).filter(uid => 
        uid !== user.uid && now - typingUsers[uid] < 3000
      );
      setActiveTypers(active);
    };
    updateActiveTypers();
    const interval = setInterval(updateActiveTypers, 1000);
    return () => clearInterval(interval);
  }, [typingUsers, user]);

  const webRTC = useWebRTC();

  useEffect(() => {
    if (!chatId || !user) return;

    // Fetch Chat & Other User Status Check
    let unsubUser: any;
    let unsubChat: any;

    const loadChat = async () => {
      unsubChat = onSnapshot(doc(db, 'chats', chatId), (chatSnap) => {
        if (!chatSnap.exists()) return navigate('/app');
        const cData = chatSnap.data();
        
        setChatInfo({
          type: cData.type,
          name: cData.groupName,
          avatar: cData.groupAvatar,
          participants: cData.participants || [],
          admins: cData.admins || [],
          createdBy: cData.createdBy,
          clearedAt: cData.clearedAt
        });

        // No E2EE: ignore encryptedKeys

        if (cData.participants) {
          const profiles: { [uid: string]: { name: string; avatarUrl?: string } } = { 
            [user.uid]: { name: t('chatRoom.you') || 'You', avatarUrl: user.photoURL || undefined } 
          };
          Promise.all(cData.participants.map(async (uid: string) => {
            if (uid !== user.uid) {
               const uSnap = await getDoc(doc(db, 'users', uid));
               if (uSnap.exists()) {
                 profiles[uid] = {
                   name: uSnap.data().displayName,
                   avatarUrl: uSnap.data().avatarUrl
                 };
               }
            }
          })).then(() => setParticipantProfiles(profiles as any));
        }

        if (cData.typingStatuses) {
          setTypingUsers(cData.typingStatuses);
        }

        if (cData.type === 'direct') {
          const outherUid = (cData.participants || []).find((p: string) => p !== user!.uid);
          if (outherUid) {
            unsubUser = onSnapshot(doc(db, 'users', outherUid), (uSnap) => {
              if (uSnap.exists()) {
                 const uDat = uSnap.data();
                 const isActuallyOnline = checkUserStatus(uDat);
                 setOtherUser({
                   id: outherUid,
                   name: uDat.displayName,
                   status: isActuallyOnline ? t('chatRoom.online') : (uDat.lastSeen ? `${t('chatRoom.lastSeen')} ${uDat.lastSeen.toDate?.().toLocaleDateString() || t('chatRoom.recently')}` : t('chatRoom.offline')),
                   initials: uDat.displayName.substring(0, 2).toUpperCase(),
                   avatarUrl: uDat.avatarUrl,
                   isOnline: isActuallyOnline
                 });
              }
            });
          }
        }
      });
    };
    
    loadChat();

    const q = query(
      collection(db, 'chats', chatId, 'messages'),
      orderBy('createdAt', 'asc')
    );

    const unsubscribeMessages = onSnapshot(q, (snapshot) => {
      const msgs = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      setMessages(msgs);
      setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 100);

      msgs.forEach((msg: any) => {
        if (msg.senderId !== user.uid) {
          const reads = msg.readBy || [];
          const delivers = msg.deliveredTo || [];
          if (!reads.includes(user.uid)) {
            updateDoc(doc(db, 'chats', chatId, 'messages', msg.id), {
              readBy: arrayUnion(user.uid),
              deliveredTo: arrayUnion(user.uid)
            }).catch(() => {});
          } else if (!delivers.includes(user.uid)) {
            updateDoc(doc(db, 'chats', chatId, 'messages', msg.id), {
              deliveredTo: arrayUnion(user.uid)
            }).catch(() => {});
          }
        }
      });
    });

    return () => {
       unsubscribeMessages();
       if (unsubUser) unsubUser();
       if (unsubChat) unsubChat();
    };
  }, [chatId, user, navigate]); // Removed chatKey from deps to avoid re-triggering listen

  // Whenever we have a chatKey and some messages are encrypted, decrypt them
  // No E2EE: do not attempt to decrypt messages.

  // Listen for Incoming Calls
  useEffect(() => {
    if (!user) return;
    const callsRef = collection(db, 'calls');
    const q = query(callsRef, where('receiverId', '==', user.uid), where('status', '==', 'ringing'));
    
    const unsubscribe = onSnapshot(q, (snapshot) => {
      let activeCall = null;
      for (const d of snapshot.docs) {
        const callData = d.data();
        const callCreatedAt = callData.createdAt?.toMillis ? callData.createdAt.toMillis() : 0;
        const callAge = Date.now() - callCreatedAt;
        
        // Ignore calls older than 60 seconds (or if missing timestamp, also ignore)
        if (callAge < 60000 && callData.createdAt) {
          activeCall = { 
            id: d.id, 
            callerId: callData.callerId, 
            isVideoCall: callData.isVideoCall 
          };
          break;
        }
      }
      setIncomingCall(activeCall);
    });

    return unsubscribe;
  }, [user]);

  const handleStartCall = async (isVideo: boolean) => {
    if (!user || webRTC.callStatus !== 'idle' || !otherUser) return;
    try {
      await webRTC.setupMedia(isVideo, true);
      await webRTC.createCall(user.uid, otherUser.id, isVideo);
    } catch (e) {
      toast.error('Failed to start call. Ensure microphone/camera permissions are granted.');
    }
  };

  useEffect(() => {
    if (location.state?.autoCall && otherUser && webRTC.callStatus === 'idle') {
      const isVideo = location.state.autoCall === 'video';
      handleStartCall(isVideo);
      // Clear state so it doesn't run again if component re-renders
      navigate(`/chat/${chatId}`, { replace: true, state: {} });
    }
  }, [location.state, otherUser, webRTC.callStatus, chatId, navigate]);

  const handleSendMessage = async (text: string, mediaFiles?: File[], mediaType?: 'image' | 'audio' | 'document') => {
    if (!chatId || !user || !otherUser) return;

    try {
      // E2EE removed: send plaintext messages and skip key management
      if (editContext) {
        if (!text.trim()) return setEditContext(null);
        const editText = text.trim();
        await updateDoc(doc(db, 'chats', chatId, 'messages', editContext.id), {
          text: editText,
          isEdited: true,
          isEncrypted: false,
          updatedAt: serverTimestamp()
        });
        setEditContext(null);
        return;
      }
      
      const filesToProcess = (mediaFiles && mediaFiles.length > 0) ? mediaFiles : [null];
      
      for (let i = 0; i < filesToProcess.length; i++) {
        const mediaFile = filesToProcess[i];
        const currentText = i === 0 ? text : ''; // Attach text only to first message
        if (!mediaFile && !currentText.trim()) continue;
        
        let mediaUrl = '';
        if (mediaFile && mediaType) {
          const path = `chats/${chatId}/${mediaType}s`;
          const uploadId = `${Date.now()}-${mediaFile.name}`;
          setUploadsProgress(prev => ({ 
            ...prev, 
            [uploadId]: { name: mediaFile.name, progress: 0, type: mediaType } 
          }));
          
          try {
             mediaUrl = await uploadMedia(mediaFile, path, (progress) => {
               setUploadsProgress(prev => ({
                 ...prev,
                 [uploadId]: { ...prev[uploadId], progress }
               }));
             });
          } catch (uploadErr: any) {
             if (uploadErr?.message?.includes('permission-denied') || uploadErr?.code === 'storage/unauthorized') {
               toast.error("Firebase Storage Access Denied. Go to Firebase Console -> Storage -> Rules, and set them to: allow read, write: if request.auth != null; You might also need to enable Storage first.", { duration: 8000 });
             } else {
               toast.error(`${t('chatRoom.failedUpload')} ${mediaType}: ${uploadErr.message || 'Unknown error'}`);
             }
             setUploadsProgress(prev => { const next = { ...prev }; delete next[uploadId]; return next; });
             continue;
          }
          
          setUploadsProgress(prev => { const next = { ...prev }; delete next[uploadId]; return next; });
        }

        const messageRef = doc(collection(db, 'chats', chatId, 'messages'));
        const msgId = messageRef.id;

          let msgText = currentText || '';
          let isEncrypted = false; // E2EE disabled; store plaintext

        try {
          await setDoc(messageRef, {
            id: msgId,
            senderId: user.uid,
            text: msgText,
            isEncrypted,
            mediaUrl,
            type: (mediaFile && mediaType) ? mediaType : 'text',
            createdAt: serverTimestamp(),
            readBy: [user.uid],
            deliveredTo: [user.uid],
            replyTo: replyToContext ? { 
              id: replyToContext.id, 
              text: replyToContext.text, 
              senderId: replyToContext.senderId || '' 
            } : null
          });

          await updateDoc(doc(db, 'chats', chatId), {
            lastMessage: currentText ? currentText : t('chatRoom.attachment'),
            lastMessageSnippet: currentText ? currentText : t('chatRoom.attachment'),
            lastMessageTime: serverTimestamp(),
            updatedAt: serverTimestamp(),
            deletedFor: []
          });
        } catch (addError: any) {
          if (addError?.message?.includes('permission')) {
             toast.error(t('chatRoom.messageBlocked'));
          } else {
             throw addError;
          }
        }
      }

      setReplyToContext(null);

    } catch (error: any) {
      console.error('Send message error:', error);
      if (error?.message?.includes('permission')) {
        toast.error(t('chatRoom.chatUpdateFailed'));
      } else {
        toast.error(t('chatRoom.failedSend'));
      }
    }
  };

  const [lastTypingUpdate, setLastTypingUpdate] = useState(0);

  const handleTyping = () => {
    if (!chatId || !user) return;
    const now = Date.now();
    if (now - lastTypingUpdate > 2000) {
      setLastTypingUpdate(now);
      updateDoc(doc(db, 'chats', chatId), {
        [`typingStatuses.${user.uid}`]: now,
        updatedAt: serverTimestamp()
      }).catch(err => {
        // ignore typing status errors silently
      });
    }
  };

  // ... (Other handlers unchanged)
  const handleReply = (id: string, text: string) => {
    const msg = messages.find(m => m.id === id);
    const resolvedText = msg?.text || text;
    setReplyToContext({ id, text: resolvedText || 'Attachment', senderId: msg?.senderId });
    setEditContext(null);
  };

  const handleScrollToMessage = (id: string) => {
    const element = document.getElementById(`message-${id}`);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'center' });
      // Add highlight pulse
      element.classList.add('ring-2', 'ring-indigo-500', 'ring-offset-2', 'ring-offset-[#161618]', 'bg-indigo-500/10');
      setTimeout(() => {
        element.classList.remove('ring-2', 'ring-indigo-500', 'ring-offset-2', 'ring-offset-[#161618]', 'bg-indigo-500/10');
      }, 2000);
    }
  };

  const handleEdit = (id: string, text: string) => {
    setEditContext({ id, text });
    setReplyToContext(null);
  };

  const [messageToDelete, setMessageToDelete] = useState<string | null>(null);

  const confirmDeleteMessage = async (id: string) => {
    if (!chatId) return;
    try {
      await updateDoc(doc(db, 'chats', chatId, 'messages', id), {
        isDeleted: true,
        text: '',
        mediaUrl: '',
        updatedAt: serverTimestamp()
      });
      setMessageToDelete(null);
    } catch(e) {}
  };

  const handleDelete = (id: string) => {
    setMessageToDelete(id);
  };


  const handleReact = async (id: string, emoji: string) => {
    if (!chatId || !user) return;
    const msg = messages.find(m => m.id === id);
    if (!msg) return;

    try {
      const currentReactions = msg.reactions || {};
      const emojiUids = currentReactions[emoji] || [];
      if (emojiUids.includes(user.uid)) {
        currentReactions[emoji] = emojiUids.filter((uid: string) => uid !== user.uid);
      } else {
        currentReactions[emoji] = [...emojiUids, user.uid];
      }
      await updateDoc(doc(db, 'chats', chatId, 'messages', id), { reactions: currentReactions });
    } catch (e) {}
  };

  const getDateLabel = (date: Date) => {
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    if (date.toDateString() === today.toDateString()) return t('chatRoom.today') || "Today";
    if (date.toDateString() === yesterday.toDateString()) return t('chatRoom.yesterday') || "Yesterday";
    
    return date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
  };

  return (
    <div className="flex h-full flex-col bg-app relative text-content1 overflow-hidden">
      
      {/* Absolute Call UI Layer */}
      <CallOverlay 
        rtcLayer={webRTC}
        incomingCall={incomingCall}
        onReject={() => setIncomingCall(null)}
        otherUserName={chatInfo?.type === 'group' ? chatInfo?.name || t('chatRoom.group') : otherUser?.name || t('chatRoom.user')}
      />

      <header className="flex min-h-[72px] pt-[env(safe-area-inset-top)] items-center justify-between border-b border-content2/5 bg-app/80 backdrop-blur-md px-4 md:px-8 py-3 z-10 shrink-0">
        <div className="flex items-center space-x-4">
          <button 
            onClick={() => navigate('/app')}
            className="-ml-2 p-2 text-content2/40 hover:text-content2 transition-colors md:hidden"
          >
            <ArrowLeft className="h-6 w-6" />
          </button>
          
          <div className="flex items-center cursor-pointer hover:bg-content2/5 p-2 -ml-2 rounded-xl transition-colors" onClick={() => setIsGroupSettingsOpen(true)}>
            {chatInfo?.type === 'group' ? (
              <>
                <div className="w-10 h-10 rounded-lg bg-indigo-500/10 flex items-center justify-center text-indigo-600 dark:text-indigo-400 border border-indigo-500/20 font-bold mr-3 overflow-hidden">
                  {chatInfo.avatar ? (
                     <img src={chatInfo.avatar} alt="Group" className="w-full h-full object-cover" />
                  ) : (
                     chatInfo.name?.substring(0, 2).toUpperCase() || 'GR'
                  )}
                </div>
                <div>
                  <h2 className="text-sm font-bold text-content2">{chatInfo.name}</h2>
                  {activeTypers.length > 0 ? (
                    <p className="text-[11px] text-indigo-600 dark:text-indigo-400 font-medium uppercase tracking-widest animate-pulse">
                      {activeTypers.length === 1 ? participantProfiles[activeTypers[0]]?.name || t('chatRoom.someone') : `${activeTypers.length}`} {activeTypers.length === 1 ? t('chatRoom.isTyping') : t('chatRoom.peopleAreTyping')}
                    </p>
                  ) : (
                    <p className="text-[11px] text-content2/50 font-medium uppercase tracking-widest">{chatInfo.participants.length} {t('chatRoom.members')} &middot; {(t('chatRoom.tapForSettings') || 'Tap for details')}</p>
                  )}
                </div>
              </>
            ) : (
              <>
                <div className="relative mr-3">
                  <div className="w-10 h-10 rounded-lg bg-indigo-500/10 flex items-center justify-center text-indigo-600 dark:text-indigo-400 border border-indigo-500/20 font-bold overflow-hidden">
                    {otherUser?.avatarUrl ? (
                       <img src={otherUser.avatarUrl} alt="User" className="w-full h-full object-cover" />
                    ) : (
                       otherUser?.initials || ''
                    )}
                  </div>
                  {otherUser?.isOnline && (
                    <div className="absolute -bottom-1 -right-1 w-3.5 h-3.5 bg-emerald-500 rounded-full border-2 border-app shadow-sm shadow-emerald-500/20" />
                  )}
                </div>
                <div>
                  <h2 className="text-sm font-bold text-content2">{otherUser?.name || t('chatRoom.loading')}</h2>
                  {activeTypers.length > 0 ? (
                    <p className="text-[11px] text-indigo-600 dark:text-indigo-400 font-medium uppercase tracking-widest animate-pulse">
                      {t('chatRoom.isTyping')}
                    </p>
                  ) : (
                    <p className="text-[11px] text-content2/50 font-medium uppercase tracking-widest">{(t('chatRoom.tapForSettings') || 'Tap for details')}</p>
                  )}
                </div>
              </>
            )}
          </div>
        </div>

        <div className="flex items-center space-x-2">
          <button onClick={() => { setIsSearching(!isSearching); if (isSearching) setSearchQuery(''); }} className={`p-2 transition-colors ${isSearching ? 'text-indigo-600 dark:text-indigo-400 bg-content2/5 rounded-lg' : 'text-content2/40 hover:text-content2'}`}>
            <Search className="h-5 w-5" />
          </button>
          <div className="h-6 w-px bg-content2/10 mx-1"></div>
          {chatInfo?.type === 'direct' && (
            <>
              <button onClick={() => handleStartCall(false)} className="p-2 text-content2/40 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors">
                <Phone className="h-5 w-5" />
              </button>
              <button onClick={() => handleStartCall(true)} className="p-2 text-content2/40 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors">
                <Video className="h-5 w-5" />
              </button>
              <div className="h-6 w-px bg-content2/10 mx-1"></div>
            </>
          )}
          <button onClick={() => setIsGroupSettingsOpen(true)} className="p-2 text-content2/40 hover:text-content2 transition-colors" title={t('chatRoom.settings') || 'Settings'}>
            <MoreVertical className="h-5 w-5" />
          </button>
        </div>
      </header>
      
      {isGroupSettingsOpen && (
        <ChatSettingsModal 
          chatId={chatId!} 
          chatInfo={chatInfo} 
          participantProfiles={participantProfiles}
          onClose={() => setIsGroupSettingsOpen(false)} 
        />
      )}

      {selectedUserProfile && (
        <UserProfileModal 
          uid={selectedUserProfile}
          onClose={() => setSelectedUserProfile(null)}
          onNavigateToChat={async (targetUid) => {
             if (targetUid === user?.uid) return;
             try {
                const newChatId = await getOrCreateDirectChat(user!.uid, targetUid);
                setSelectedUserProfile(null);
                navigate(`/chat/${newChatId}`);
             } catch (err) {
                toast.error(t('chatRoom.error') || 'Error starting chat');
             }
          }}
        />
      )}

      {/* Search Input Banner */}
      {isSearching && (
        <div className="bg-surface1 p-3 border-b border-content2/5 flex flex-col space-y-2 z-10 shrink-0 shadow-lg top-[72px] absolute w-full transition-all">
          <div className="flex items-center space-x-3">
             <Search className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
             <input 
               type="text" 
               autoFocus
               placeholder={t('chatRoom.searchMessages')}
               value={searchQuery}
               onChange={(e) => setSearchQuery(e.target.value)}
               className="flex-1 bg-transparent border-none outline-none text-sm text-content2 placeholder-content2/40 focus:ring-0"
             />
             <button onClick={() => { setIsSearching(false); setSearchQuery(''); setSearchSenderId('ALL'); setSearchStartDate(''); setSearchEndDate(''); }} className="p-1 px-2 text-xs font-semibold uppercase tracking-widest text-content2/40 hover:text-content2 bg-content2/5 rounded-md transition-colors">
               {t('chatRoom.close')}
             </button>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs pl-7">
            <select value={searchSenderId} onChange={(e) => setSearchSenderId(e.target.value)} className="bg-surface3 border border-content2/10 rounded-lg px-2 py-1 text-content2 focus:outline-none focus:border-indigo-500">
               <option value="ALL">{t('chatRoom.allSenders') || 'All Senders'}</option>
               {Object.entries(participantProfiles).map(([uid, info]) => (
                  <option key={uid} value={uid}>{info?.name}</option>
               ))}
            </select>
            <div className="flex items-center space-x-2">
              <input type="date" value={searchStartDate} onChange={(e) => setSearchStartDate(e.target.value)} className="bg-surface3 border border-content2/10 rounded-lg px-2 py-1 text-content2 [color-scheme:dark] focus:outline-none focus:border-indigo-500" />
              <span className="text-content2/40">-</span>
              <input type="date" value={searchEndDate} onChange={(e) => setSearchEndDate(e.target.value)} className="bg-surface3 border border-content2/10 rounded-lg px-2 py-1 text-content2 [color-scheme:dark] focus:outline-none focus:border-indigo-500" />
            </div>
            {(searchSenderId !== 'ALL' || searchStartDate || searchEndDate) && (
              <button 
                onClick={() => { setSearchSenderId('ALL'); setSearchStartDate(''); setSearchEndDate(''); }}
                className="ml-auto p-1 px-2 text-[10px] font-semibold uppercase tracking-widest text-indigo-600/80 dark:text-indigo-400/80 hover:text-indigo-500 dark:hover:text-indigo-300 bg-indigo-500/10 hover:bg-indigo-500/20 rounded-md transition-colors"
              >
                {t('chatRoom.clearFilters')}
              </button>
            )}
          </div>
        </div>
      )}

      <main className={`flex-1 overflow-y-auto p-4 md:p-8 space-y-2 flex flex-col bg-transparent isolate ${isSearching ? 'pt-24' : ''}`}>
        {!isSearching && (
          <div className="flex justify-center mt-4 mb-4">
            <span className="px-3 py-1 bg-content2/5 rounded-full text-[10px] text-content2/40 uppercase tracking-widest">{t('chatRoom.startOfConversation')}</span>
          </div>
        )}
        
        {displayedMessages.length === 0 && isSearching && (searchQuery || searchSenderId !== 'ALL' || searchStartDate || searchEndDate) ? (
          <div className="flex flex-col items-center justify-center flex-1 text-content2/30 space-y-2 mt-10">
             <Search className="w-10 h-10 opacity-20 mb-2" />
             <p className="text-sm text-center px-4">{t('chatRoom.noMessagesFound')} {searchQuery ? `"${searchQuery}"` : ''}</p>
          </div>
        ) : (
          displayedMessages.map((msg, index) => {
            const msgDate = msg.createdAt?.toDate() || new Date();
            const prevMsg = index > 0 ? displayedMessages[index - 1] : null;
            const prevDate = prevMsg?.createdAt?.toDate() || new Date(0);
            const showDateDivider = !prevMsg || msgDate.toDateString() !== prevDate.toDateString();

            return (
              <Fragment key={msg.id}>
                {showDateDivider && (
                  <div className="flex justify-center my-6">
                    <span className="px-3 py-1 bg-content2/5 rounded-full text-[10px] font-medium text-content2/40 uppercase tracking-widest shadow-sm">
                      {getDateLabel(msgDate)}
                    </span>
                  </div>
                )}
                <MessageBubble
                  id={msg.id}
                  isOwn={msg.senderId === user?.uid}
                  senderId={msg.senderId}
                  senderName={participantProfiles[msg.senderId]?.name}
                  senderAvatar={participantProfiles[msg.senderId]?.avatarUrl}
                  showAvatar={chatInfo?.type === 'group'}
                  onUserClick={(uid) => setSelectedUserProfile(uid)}
                  type={msg.type || 'text'}
                  text={msg.text}
                  mediaUrl={msg.mediaUrl}
                  timestamp={msg.createdAt?.toDate() || new Date()}
                  isEdited={msg.isEdited}
                  isDeleted={msg.isDeleted}
                  replyTo={msg.replyTo}
                  reactions={msg.reactions}
                  readBy={msg.readBy}
                  deliveredTo={msg.deliveredTo}
                  otherParticipants={chatInfo?.type === 'group' ? chatInfo.participants.filter(p => p !== user?.uid) : (otherUser ? [otherUser.id] : [])}
                  currentUserId={user?.uid || ''}
                  onReply={handleReply}
                  onReplyClick={handleScrollToMessage}
                  onEdit={handleEdit}
                  onDelete={handleDelete}
                  onReact={handleReact}
                  openUpwards={index >= displayedMessages.length - 2}
                />
              </Fragment>
            );
          })
        )}
        
        <div ref={bottomRef} className="h-32" />
      </main>

      <footer className="px-4 py-4 md:p-6 pb-[calc(1rem+env(safe-area-inset-bottom))] bg-app border-t border-content2/5 md:border-none shrink-0 relative z-20">

        
        {Object.keys(uploadsProgress).length > 0 && (
          <div className="max-w-4xl mx-auto mb-3 space-y-2">
            {Object.values(uploadsProgress).map((upload, idx) => (
              <div key={idx} className="bg-surface2 rounded-xl p-3 border border-content2/10 flex items-center space-x-3 shadow-sm">
                <div className="flex-1">
                  <div className="flex justify-between text-xs font-medium text-content2/70 mb-2">
                    <span className="truncate max-w-[200px]">{upload.name}</span>
                    <span>{Math.round(upload.progress)}%</span>
                  </div>
                  <div className="h-1.5 bg-black/50 rounded-full overflow-hidden">
                    <div className="h-full bg-indigo-500 transition-all duration-300 rounded-full" style={{ width: `${upload.progress}%` }} />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        <AnimatePresence>
        {messageToDelete && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/60 backdrop-blur-md flex items-center justify-center p-4 z-50"
          >
            <motion.div 
               initial={{ scale: 0.95, opacity: 0, y: 10 }}
               animate={{ scale: 1, opacity: 1, y: 0 }}
               exit={{ scale: 0.95, opacity: 0, y: 10 }}
               className="bg-surface4 rounded-2xl p-6 max-w-sm w-full border border-content2/10 shadow-2xl overflow-hidden relative"
            >
              <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-red-500/50 to-orange-500/50" />
              <div className="flex items-center space-x-4 mb-4">
                <div className="w-12 h-12 rounded-full bg-red-500/10 flex items-center justify-center flex-shrink-0">
                  <Trash2 className="w-6 h-6 text-red-500" />
                </div>
                <div>
                  <h3 className="text-xl font-semibold text-content2 tracking-tight">{t('chatRoom.deleteMessage')}</h3>
                </div>
              </div>
              <p className="text-content2/60 text-sm mb-8 leading-relaxed">{t('chatRoom.deleteConfirm')}</p>
              <div className="flex justify-end space-x-3">
                <button onClick={() => setMessageToDelete(null)} className="px-5 py-2.5 text-sm font-medium text-content2/70 hover:text-content2 hover:bg-content2/5 rounded-xl transition-all">{t('chatRoom.cancel')}</button>
                <button 
                  onClick={() => confirmDeleteMessage(messageToDelete)} 
                  className="px-5 py-2.5 text-sm font-medium bg-red-500 hover:bg-red-600 text-white rounded-xl transition-all shadow-lg shadow-red-500/20 active:scale-95 flex items-center"
                >
                  {t('chatRoom.delete')}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
        </AnimatePresence>

        <SecureChatInput 
          isFriend={true} // In production, evaluate: connectionStatus === 'friends'
          otherUserName={otherUser?.name || t('chatRoom.user')}
          onSendFriendRequest={() => toast.success(`Request sent to ${otherUser?.name || t('chatRoom.user')}`)}
        >
          <ChatInput 
            onSendMessage={handleSendMessage} 
            replyToContext={replyToContext}
            editContext={editContext}
            onCancelAction={() => { setReplyToContext(null); setEditContext(null); }}
            onTyping={handleTyping}
            participants={participantProfiles}
          />
        </SecureChatInput>
      </footer>
    </div>
  );
}
