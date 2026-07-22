import React, { useState, useEffect } from 'react';
import { Camera, X, Users, UserPlus, Slash, ShieldAlert, LogOut, Loader2, ArrowUp, Edit2, Check, Trash2, User, Image as ImageIcon, Volume2, VolumeX, FileText, Video as VideoIcon, Download, CircleSlash, Pin } from 'lucide-react';
import { doc, getDoc, updateDoc, serverTimestamp, arrayUnion, arrayRemove, collection, query, where, getDocs, orderBy, limit } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useAuthStore } from '../../store/authStore';
import { uploadMedia } from '../../lib/storage';
import { removeParticipant, addParticipant } from '../../utils/groupUtils';
import { blockUser, unblockUser } from '../../utils/chatUtils';
import { checkUserStatus } from '../../lib/utils';
import SearchUsersModal from '../contacts/SearchUsersModal';
import UserProfileModal from '../profile/UserProfileModal';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
// E2EE removed: no crypto operations

import { declineOrUnfriend } from '../../utils/contactsUtils';
import { UserMinus } from 'lucide-react';

export default function ChatSettingsModal({ chatId, chatInfo, participantProfiles, onClose }: { chatId: string, chatInfo: any, participantProfiles: any, onClose: () => void }) {
  const { t } = useTranslation();
  const { user, profile } = useAuthStore();
  const navigate = useNavigate();
  const [participantsInfo, setParticipantsInfo] = useState<any[]>([]);
  const [isUpdating, setIsUpdating] = useState(false);
  const [isAddMemberOpen, setIsAddMemberOpen] = useState(false);
  const [isEditingName, setIsEditingName] = useState(false);
  const [newGroupName, setNewGroupName] = useState(chatInfo.name || '');
  const [selectedUserProfile, setSelectedUserProfile] = useState<string | null>(null);
  
  const [activeTab, setActiveTab] = useState<'details' | 'media'>('details');
  const [sharedMedia, setSharedMedia] = useState<any[]>([]);
  const [isLoadingMedia, setIsLoadingMedia] = useState(false);

  const isAdmin = chatInfo.admins?.includes(user?.uid) || chatInfo.createdBy === user?.uid;
  const isOwner = chatInfo.createdBy === user?.uid;
  const isGroup = chatInfo.type === 'group';
  const isMuted = chatInfo.mutedBy?.includes(user?.uid);

  // Find the other user if it's a direct chat
  const otherUserId = !isGroup ? chatInfo.participants?.find((uid: string) => uid !== user?.uid) : null;
  const otherUser = participantsInfo.find(p => p.uid === otherUserId);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showContactRemoveConfirm, setShowContactRemoveConfirm] = useState(false);
  const [removeConfirmUid, setRemoveConfirmUid] = useState<string | null>(null);

  useEffect(() => {
    const fetchParticipants = async () => {
      const uInfos = await Promise.all(
        (chatInfo.participants || []).map(async (uid: string) => {
          const s = await getDoc(doc(db, 'users', uid));
          if (s.exists()) {
             const data = s.data();
             return { uid, ...data, isOnline: checkUserStatus(data) };
          }
          return { uid, displayName: participantProfiles[uid]?.name || 'Unknown User' };
        })
      );
      setParticipantsInfo(uInfos);
    };
    fetchParticipants();
  }, [chatInfo.participants]);

  // Load shared media when switching to media tab
  useEffect(() => {
    if (activeTab === 'media' && sharedMedia.length === 0) {
      loadSharedMedia();
    }
  }, [activeTab]);

  const loadSharedMedia = async () => {
    if (!user) return;
    setIsLoadingMedia(true);
    try {
      const q = query(
        collection(db, 'chats', chatId, 'messages'),
        where('mediaUrl', '!=', null),
        orderBy('mediaUrl', 'desc'), // Firestore restriction requires ordering by same field as !=
        limit(50)
      );
      const querySnapshot = await getDocs(q);
      
      const mediaItems = [];
      for (const d of querySnapshot.docs) {
        const data = d.data();
        let decryptedText = data.text;
        
        // E2EE removed: treat text as plaintext

        mediaItems.push({
          id: d.id,
          ...data,
          text: decryptedText
        });
      }
      
      // Sort by creation date descending
      mediaItems.sort((a,b) => (b.createdAt?.toMillis() || Date.now()) - (a.createdAt?.toMillis() || Date.now()));
      setSharedMedia(mediaItems);
    } catch (err) {
      console.error('Failed to load media', err);
    } finally {
      setIsLoadingMedia(false);
    }
  };

  const handleAvatarUpdate = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files?.[0] || !user || !isAdmin || !isGroup) return;
    try {
      setIsUpdating(true);
      const file = e.target.files[0];
      const toastId = toast.loading(t('groupSettings.updatingAvatar') || 'Updating avatar...');
      const url = await uploadMedia(file, `groups/${chatId}/avatar`);
      await updateDoc(doc(db, 'chats', chatId), { 
        avatar: url,
        updatedAt: serverTimestamp() 
      });
      toast.success(t('groupSettings.avatarUpdated') || 'Avatar updated', { id: toastId });
    } catch (err) {
      toast.error(t('groupSettings.failedAvatar') || 'Failed to update avatar');
    } finally {
      setIsUpdating(false);
    }
  };

  const handleNameUpdate = async () => {
    if (!user || !isAdmin || !isGroup || !newGroupName.trim() || newGroupName === chatInfo.name) {
      setIsEditingName(false);
      return;
    }
    try {
      setIsUpdating(true);
      await updateDoc(doc(db, 'chats', chatId), {
        name: newGroupName.trim(),
        updatedAt: serverTimestamp()
      });
      setIsEditingName(false);
      toast.success('Group name updated');
    } catch (err) {
      toast.error('Failed to update name');
    } finally {
      setIsUpdating(false);
    }
  };

  const handleBlockToggle = async () => {
    if (!user || !otherUserId) return;
    try {
      setIsUpdating(true);
      if (profile?.blockedUsers?.includes(otherUserId)) {
        await unblockUser(user.uid, otherUserId);
        toast.success(t('contacts.unblockUser') || 'Unblocked User');
      } else {
        await blockUser(user.uid, otherUserId);
        toast.success(t('contacts.blockUser') || 'Blocked User');
      }
    } catch (err) {
      toast.error('Failed to update block status');
    } finally {
      setIsUpdating(false);
    }
  };

  const handleMuteToggle = async () => {
    if (!user) return;
    try {
      setIsUpdating(true);
      await updateDoc(doc(db, 'chats', chatId), {
        mutedBy: isMuted ? arrayRemove(user.uid) : arrayUnion(user.uid),
        updatedAt: serverTimestamp()
      });
      toast.success(isMuted ? 'Notifications unmuted' : 'Notifications muted');
    } catch (err) {
      toast.error('Failed to update mute settings');
    } finally {
      setIsUpdating(false);
    }
  };

  const handleRemoveMember = async (uidToRemove: string, name: string) => {
    if (!user || (!isAdmin && user.uid !== uidToRemove)) return; 
    
    if (removeConfirmUid !== uidToRemove) {
      setRemoveConfirmUid(uidToRemove);
      return;
    }

    try {
      setIsUpdating(true);
      await removeParticipant(chatId, user.uid, uidToRemove, name, user.displayName || 'Someone');
      if (user.uid === uidToRemove) {
        onClose(); 
      }
    } catch (err) {
      console.error(err);
      toast.error('Failed to remove member');
    } finally {
      setIsUpdating(false);
      setRemoveConfirmUid(null);
    }
  };

  const handleAddMember = async (selectedUser: any) => {
    if (!user || !isAdmin) return;
    if (chatInfo.participants.includes(selectedUser.uid)) {
      toast.error(t('groupSettings.userAlreadyInGroup') || 'User is already in the group');
      return;
    }
    try {
      setIsUpdating(true);
      setIsAddMemberOpen(false);
      await addParticipant(chatId, user.uid, selectedUser.uid, selectedUser.displayName, user.displayName || 'Admin');
    } catch (e) {
      console.error(e);
      toast.error('Failed to add member');
    } finally {
        setIsUpdating(false);
    }
  };

  const handleToggleAdmin = async (uid: string, makeAdmin: boolean) => {
    if (!user || !isAdmin) return;
    try {
      setIsUpdating(true);
      const newAdmins = makeAdmin 
        ? [...(chatInfo.admins || []), uid]
        : (chatInfo.admins || []).filter((id: string) => id !== uid);
        
      await updateDoc(doc(db, 'chats', chatId), {
        admins: newAdmins,
        updatedAt: serverTimestamp()
      });
      toast.success(makeAdmin ? 'Promoted to admin' : 'Removed admin role');
    } catch (err) {
      toast.error('Failed to update roles');
    } finally {
      setIsUpdating(false);
    }
  };

  const handleDeleteChat = async () => {
    if (!user) return;
    
    if (!showDeleteConfirm) {
      setShowDeleteConfirm(true);
      return;
    }
    
    try {
      setIsUpdating(true);
      await updateDoc(doc(db, 'chats', chatId), {
        deletedFor: arrayUnion(user.uid),
        [`clearedAt.${user.uid}`]: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
      onClose();
      navigate('/app', { replace: true });
    } catch (err) {
      toast.error('Failed to delete chat: ' + (err instanceof Error ? err.message : String(err)));
    } finally {
      setIsUpdating(false);
    }
  };

  const renderMediaTab = () => {
    if (isLoadingMedia) {
      return (
        <div className="flex justify-center py-8">
          <Loader2 className="w-6 h-6 animate-spin text-indigo-500" />
        </div>
      );
    }

    if (sharedMedia.length === 0) {
      return (
        <div className="flex flex-col items-center justify-center py-12 text-content2/50 text-center">
          <ImageIcon className="w-12 h-12 mb-4 opacity-50" />
          <p className="text-sm">No shared media</p>
        </div>
      );
    }

    return (
      <div className="grid grid-cols-3 gap-2">
        {sharedMedia.map(item => {
          const isImage = item.type === 'image' || item.type?.startsWith('image/');
          const isVideo = item.type === 'video' || item.type?.startsWith('video/');
          const isFile = !isImage && !isVideo;
          
          return (
            <div key={item.id} className="relative aspect-square group rounded-xl overflow-hidden bg-surface2 border border-content2/10">
              {isImage && (
                <img src={item.mediaUrl} alt={item.text || 'Shared Image'} className="w-full h-full object-cover" />
              )}
              {isVideo && (
                <div className="w-full h-full flex flex-col items-center justify-center bg-black/50 text-white">
                   <VideoIcon className="w-8 h-8 opacity-70 mb-2" />
                   <span className="text-[10px] uppercase font-bold truncate px-2 w-full text-center">{item.text || 'Video'}</span>
                </div>
              )}
              {isFile && (
                <div className="w-full h-full flex flex-col items-center justify-center bg-indigo-500/10 text-indigo-500">
                  <FileText className="w-8 h-8 opacity-70 mb-2" />
                  <span className="text-[10px] uppercase font-bold truncate px-2 w-full text-center">{item.text || 'Document'}</span>
                </div>
              )}
              <a 
                href={item.mediaUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity"
              >
                <Download className="w-6 h-6 text-white" />
              </a>
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-sm animate-in fade-in">
      <div className="w-[400px] max-w-full h-full bg-surface1 border-l border-content2/10 shadow-2xl flex flex-col slide-in-from-right">
        
        {/* Header */}
        <div className="h-[72px] flex items-center justify-between px-6 border-b border-content2/5 shrink-0 bg-app">
          <h2 className="text-lg font-serif font-bold text-content2">{isGroup ? (t('groupSettings.groupInfo') || 'Group Info') : 'Chat Details'}</h2>
          <button onClick={onClose} className="p-2 text-content2/40 hover:text-content2 transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b border-content2/5 shrink-0">
          <button 
            onClick={() => setActiveTab('details')}
            className={`flex-1 py-3 text-sm font-bold uppercase tracking-wider transition-colors border-b-2 ${activeTab === 'details' ? 'border-indigo-500 text-indigo-600 dark:text-indigo-400' : 'border-transparent text-content2/50 hover:text-content2'}`}
          >
            Details
          </button>
          <button 
            onClick={() => setActiveTab('media')}
            className={`flex-1 py-3 text-sm font-bold uppercase tracking-wider transition-colors border-b-2 ${activeTab === 'media' ? 'border-indigo-500 text-indigo-600 dark:text-indigo-400' : 'border-transparent text-content2/50 hover:text-content2'}`}
          >
            Media
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-8 pb-20">
          
          {activeTab === 'details' ? (
            <>
              {/* Avatar & Name */}
              <div className="flex flex-col items-center space-y-4">
                <div className="relative group cursor-pointer w-24 h-24 rounded-full bg-indigo-500/10 border-2 border-indigo-500/20 flex items-center justify-center overflow-hidden">
                   {isGroup ? (
                     chatInfo.avatar ? (
                       <img src={chatInfo.avatar} alt="Group Avatar" className="w-full h-full object-cover" />
                     ) : (
                       <Users className="w-10 h-10 text-indigo-600 dark:text-indigo-400 opacity-50" />
                     )
                   ) : (
                     otherUser?.avatarUrl ? (
                       <img src={otherUser.avatarUrl} alt="User Avatar" className="w-full h-full object-cover" />
                     ) : (
                       <User className="w-10 h-10 text-indigo-600 dark:text-indigo-400 opacity-50" />
                     )
                   )}
                   {isAdmin && isGroup && (
                     <>
                       <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-all">
                         <Camera className="w-6 h-6 text-content2" />
                       </div>
                       <input type="file" className="hidden" accept="image/*" onChange={handleAvatarUpdate} />
                     </>
                   )}
                </div>
                
                <div className="text-center w-full px-4">
                  {isGroup ? (
                    isEditingName ? (
                      <div className="flex items-center justify-center space-x-2">
                        <input 
                          type="text" 
                          value={newGroupName} 
                          onChange={(e) => setNewGroupName(e.target.value)}
                          className="bg-surface3 border border-indigo-500/50 rounded-lg px-3 py-1.5 text-content2 text-center focus:outline-none"
                          autoFocus
                          onKeyDown={(e) => e.key === 'Enter' && handleNameUpdate()}
                        />
                        <button onClick={handleNameUpdate} className="p-1.5 bg-indigo-500 text-white rounded-lg hover:bg-indigo-600 transition-colors">
                          <Check className="w-4 h-4" />
                        </button>
                        <button onClick={() => {setIsEditingName(false); setNewGroupName(chatInfo.name);}} className="p-1.5 bg-content2/10 text-content2 rounded-lg hover:bg-content2/20 transition-colors">
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <div className="group relative flex items-center justify-center space-x-2">
                        <h3 className="text-xl font-bold text-content2 tracking-wide">{chatInfo.name}</h3>
                        {isAdmin && (
                          <button onClick={() => setIsEditingName(true)} className="opacity-0 group-hover:opacity-100 p-1 text-content2/50 hover:text-content2 transition-all">
                            <Edit2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    )
                  ) : (
                    <>
                      <h3 className="text-xl font-bold text-content2 tracking-wide">{otherUser?.displayName || "Loading..."}</h3>
                      {otherUser && (
                         <p className="text-sm text-content2/50 mt-1">
                            {otherUser.isOnline ? t('chatRoom.online') : otherUser.lastSeen?.toDate ? `${t('chatRoom.lastSeen')} ${otherUser.lastSeen.toDate().toLocaleDateString()}` : t('chatRoom.offline')}
                         </p>
                      )}
                      {otherUser?.about && (
                        <div className="mt-4 p-3 bg-content2/5 rounded-xl">
                           <p className="text-sm text-content2/80 italic">{otherUser.about}</p>
                        </div>
                      )}
                    </>
                  )}
                  {isGroup && <p className="text-sm text-content2/40 mt-1">{chatInfo.participants.length} {t('chatRoom.members') || 'members'}</p>}
                </div>
              </div>

              {/* Chat Actions */}
              <div className="flex flex-col space-y-2">
                 <button 
                   onClick={async () => {
                     if(!user) return;
                     setIsUpdating(true);
                     const isPinned = chatInfo.pinnedBy?.includes(user.uid);
                     try {
                        await updateDoc(doc(db, 'chats', chatId), {
                           pinnedBy: isPinned ? arrayRemove(user.uid) : arrayUnion(user.uid),
                           updatedAt: serverTimestamp()
                        });
                        toast.success(isPinned ? 'Chat unpinned' : 'Chat pinned');
                     } catch(err) {} finally { setIsUpdating(false); }
                   }}
                   disabled={isUpdating}
                   className="w-full flex items-center justify-between p-3 rounded-xl bg-surface2 border border-content2/5 hover:bg-content2/5 transition-colors"
                 >
                   <div className="flex items-center space-x-3">
                     <div className={`w-8 h-8 rounded-full flex items-center justify-center ${chatInfo.pinnedBy?.includes(user?.uid) ? 'bg-indigo-500 text-white' : 'bg-indigo-500/10 text-indigo-500'}`}>
                       <Pin className="w-4 h-4" />
                     </div>
                     <span className="text-sm font-medium text-content2">{chatInfo.pinnedBy?.includes(user?.uid) ? 'Unpin Chat' : 'Pin Chat'}</span>
                   </div>
                 </button>

                 <button 
                   onClick={handleMuteToggle}
                   disabled={isUpdating}
                   className="w-full flex items-center justify-between p-3 rounded-xl bg-surface2 border border-content2/5 hover:bg-content2/5 transition-colors"
                 >
                   <div className="flex items-center space-x-3">
                     <div className={`w-8 h-8 rounded-full flex items-center justify-center ${isMuted ? 'bg-red-500/10 text-red-500' : 'bg-indigo-500/10 text-indigo-500'}`}>
                       {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                     </div>
                     <span className="text-sm font-medium text-content2">{isMuted ? 'Unmute Notifications' : 'Mute Notifications'}</span>
                   </div>
                 </button>
                 {!isGroup && otherUserId && (
                   <>
                     <button 
                       onClick={async () => {
                         if (!user || !otherUserId) return;
                         if (!showContactRemoveConfirm) {
                            setShowContactRemoveConfirm(true);
                            setTimeout(() => setShowContactRemoveConfirm(false), 3000);
                            return;
                          }
                          try {
                            await declineOrUnfriend(user.uid, otherUserId);
                            toast.success(t('contacts.removeContact') || 'Contact removed');
                          } catch (err: any) {
                            toast.error('Failed to remove contact: ' + err.message);
                          }
                       }}
                       className="w-full flex items-center justify-between p-3 rounded-xl bg-surface2 border border-content2/5 hover:bg-content2/5 transition-colors"
                     >
                       <div className="flex items-center space-x-3">
                         <div className="w-8 h-8 rounded-full flex items-center justify-center bg-red-500/10 text-red-500">
                           <UserMinus className="w-4 h-4" />
                         </div>
                         <span className="text-sm font-medium text-red-500">{showContactRemoveConfirm ? (t('chatList.confirm') || 'Confirm?') : (t('contacts.removeContact') || 'Remove Contact')}</span>
                       </div>
                     </button>
                     <button 
                       onClick={handleBlockToggle}
                     disabled={isUpdating}
                     className="w-full flex items-center justify-between p-3 rounded-xl bg-surface2 border border-content2/5 hover:bg-content2/5 transition-colors"
                   >
                     <div className="flex items-center space-x-3">
                       <div className={`w-8 h-8 rounded-full flex items-center justify-center ${profile?.blockedUsers?.includes(otherUserId) ? 'bg-red-500/10 text-red-500' : 'bg-content2/10 text-content2/50'}`}>
                         <CircleSlash className="w-4 h-4" />
                       </div>
                       <span className={`text-sm font-medium ${profile?.blockedUsers?.includes(otherUserId) ? 'text-red-500' : 'text-content2'}`}>
                         {profile?.blockedUsers?.includes(otherUserId) ? (t('contacts.unblockUser') || 'Unblock User') : (t('contacts.blockUser') || 'Block User')}
                       </span>
                     </div>
                   </button>
                  </>
                 )}
              </div>
              
              {/* Members List (Group only) */}
              {isGroup && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold text-content2/40 uppercase tracking-widest">{t('groupSettings.members') || 'Members'}</h4>
                    {isAdmin && (
                      <button 
                        onClick={() => setIsAddMemberOpen(true)}
                        className="flex items-center space-x-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400 hover:text-emerald-300 transition-colors p-1"
                      >
                        <UserPlus className="w-3.5 h-3.5" />
                        <span>{t('groupSettings.add') || 'Add'}</span>
                      </button>
                    )}
                  </div>

                  <div className="space-y-2">
                    {participantsInfo.map((p) => {
                      const isUserAdmin = chatInfo.admins?.includes(p.uid) || chatInfo.createdBy === p.uid;
                      const isUserOwner = chatInfo.createdBy === p.uid;
                      const isMe = p.uid === user?.uid;
                      
                      return (
                        <div key={p.uid} className="flex items-center justify-between p-3 rounded-xl bg-content2/5 border border-content2/5">
                          <div className="flex items-center space-x-3 truncate cursor-pointer hover:opacity-80 transition-opacity" onClick={() => setSelectedUserProfile(p.uid)}>
                            <div className="w-8 h-8 rounded-full bg-content2/10 flex items-center justify-center shrink-0 overflow-hidden">
                              {p.avatarUrl ? (
                                <img src={p.avatarUrl} alt="avatar" className="w-full h-full object-cover" />
                              ) : (
                                <span className="text-xs font-bold text-content2/50">{p.displayName?.substring(0,2).toUpperCase()}</span>
                              )}
                            </div>
                            <div className="truncate flex flex-col">
                              <p className="text-sm font-medium text-content2 truncate flex items-center space-x-1">
                                <span>{p.displayName}</span>
                                {isMe && <span className="text-content2/40 text-xs">({t('groupSettings.you') || 'You'})</span>}
                              </p>
                              {isUserOwner ? (
                                <p className="text-[10px] text-fuchsia-400 font-bold uppercase tracking-wider mt-0.5">{t('groupSettings.owner') || 'Owner'}</p>
                              ) : isUserAdmin ? (
                                <p className="text-[10px] text-indigo-600 dark:text-indigo-400 font-bold uppercase tracking-wider mt-0.5">{t('groupSettings.admin') || 'Admin'}</p>
                              ) : null}
                            </div>
                          </div>
                          
                          {/* Actions */}
                          <div className="flex items-center space-x-1 shrink-0">
                            {isAdmin && !isMe && !isUserOwner && (
                              <button 
                                onClick={() => handleToggleAdmin(p.uid, !isUserAdmin)}
                                className={`p-1.5 rounded-lg transition-colors ${isUserAdmin ? 'text-indigo-600/50 dark:text-indigo-400/50 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-500/10' : 'text-emerald-600/50 dark:text-emerald-400/50 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-emerald-500/10'}`}
                                title={isUserAdmin ? 'Demote Admin' : 'Make Admin'}
                              >
                                {isUserAdmin ? <ShieldAlert className="w-4 h-4" /> : <ArrowUp className="w-4 h-4" />}
                              </button>
                            )}
                            {isAdmin && !isMe && (!isUserAdmin || isOwner) && (
                              <button 
                                onClick={() => handleRemoveMember(p.uid, p.displayName)}
                                className={`p-1.5 rounded-lg transition-colors ml-1 ${removeConfirmUid === p.uid ? 'bg-red-500 text-white' : 'text-red-500/50 dark:text-red-400/50 hover:text-red-500 dark:hover:text-red-400 hover:bg-red-500/10'}`}
                                title={removeConfirmUid === p.uid ? (t('chatList.confirm') || 'Confirm') : (t('groupSettings.removeUser') || 'Remove')}
                              >
                                <Slash className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Danger Zone */}
              <div className="pt-6 border-t border-content2/5 space-y-4">
                 {isGroup ? (
                   <>
                     <button 
                        onClick={() => handleRemoveMember(user!.uid, user!.displayName || '')}
                        className="w-full py-3 px-4 rounded-xl flex items-center justify-center space-x-2 text-red-500 dark:text-red-400 bg-red-500/10 hover:bg-red-500/20 transition-colors font-semibold shadow-inner"
                     >
                        <LogOut className="w-5 h-5" />
                        <span>{removeConfirmUid === user!.uid ? (t('chatList.confirm') || 'Confirm Leave') : (t('groupSettings.leaveGroup') || 'Leave Group')}</span>
                     </button>
                     {isOwner && (
                       <button 
                          onClick={handleDeleteChat}
                          className="w-full py-3 px-4 rounded-xl flex items-center justify-center space-x-2 text-red-500 dark:text-red-400 bg-red-500/10 hover:bg-red-500/20 transition-colors font-semibold shadow-inner"
                       >
                          <Trash2 className="w-5 h-5" />
                          <span>{showDeleteConfirm ? (t('chatList.confirm') || 'Confirm Delete') : (t('groupSettings.deleteGroup') || 'Delete Group')}</span>
                       </button>
                     )}
                   </>
                 ) : (
                   <button 
                      onClick={handleDeleteChat}
                      className="w-full py-3 px-4 rounded-xl flex items-center justify-center space-x-2 text-red-500 dark:text-red-400 bg-red-500/10 hover:bg-red-500/20 transition-colors font-semibold shadow-inner"
                   >
                      <Trash2 className="w-5 h-5" />
                      <span>{showDeleteConfirm ? (t('chatList.confirm') || 'Confirm Delete') : 'Delete Conversation'}</span>
                   </button>
                 )}
              </div>
            </>
          ) : (
             renderMediaTab()
          )}

        </div>

      </div>
      
      {/* Search Modal for Adding Members */}
      {isAddMemberOpen && (
        <SearchUsersModal 
          onClose={() => setIsAddMemberOpen(false)} 
          onSelect={(u) => handleAddMember(u)}
        />
      )}

      {selectedUserProfile && (
        <UserProfileModal
           uid={selectedUserProfile}
           onClose={() => setSelectedUserProfile(null)}
        />
      )}
    </div>
  );
}
