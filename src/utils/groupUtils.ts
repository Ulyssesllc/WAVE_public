import { doc, setDoc, updateDoc, arrayUnion, arrayRemove, serverTimestamp, collection, addDoc, writeBatch } from 'firebase/firestore';
import { db } from '../lib/firebase';
import toast from 'react-hot-toast';

export const createGroupChat = async (creatorUid: string, participantUids: string[], groupName: string, groupAvatarUrl: string = '') => {
  try {
    const allParticipants = [creatorUid, ...participantUids];
    
    const batch = writeBatch(db);
    
    // Auto-generate ID for group
    const chatRef = doc(collection(db, 'chats'));
    
    batch.set(chatRef, {
      id: chatRef.id,
      createdBy: creatorUid,
      type: 'group',
      groupName: groupName.trim(),
      groupAvatar: groupAvatarUrl,
      participants: allParticipants,
      admins: [creatorUid], // Creator is default Admin
      lastMessageSnippet: `Group created by you`,
      lastMessageTime: serverTimestamp(),
      unreadCount: allParticipants.reduce((acc, uid) => ({ ...acc, [uid]: 0 }), {}),
      typingStatuses: allParticipants.reduce((acc, uid) => ({ ...acc, [uid]: false }), {}),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });

    // Send system initialization message atomically
    const msgRef = doc(collection(db, 'chats', chatRef.id, 'messages'));
    batch.set(msgRef, {
      id: msgRef.id,
      senderId: 'bot_system',
      text: "Group was created",
      type: 'system',
      createdAt: serverTimestamp(),
      readBy: [],
      deliveredTo: []
    });

    await batch.commit();

    return chatRef.id;
  } catch (err) {
    console.error("Failed to create group", err);
    throw err;
  }
};

export const addParticipant = async (chatId: string, adminUid: string, userToAddUid: string, userNameToAdd: string, adminName: string) => {
  try {
    const chatRef = doc(db, 'chats', chatId);
    const msgRef = doc(collection(db, 'chats', chatId, 'messages'));
    const text = `${adminName} added ${userNameToAdd}`;
    
    const batch = writeBatch(db);
    batch.update(chatRef, {
      participants: arrayUnion(userToAddUid),
      [`unreadCount.${userToAddUid}`]: 0,
      [`typingStatuses.${userToAddUid}`]: false,
      updatedAt: serverTimestamp(),
      lastMessageSnippet: text,
      lastMessageTime: serverTimestamp()
    });

    batch.set(msgRef, {
      id: msgRef.id,
      senderId: 'bot_system',
      text: text,
      type: 'system',
      createdAt: serverTimestamp(),
      readBy: [],
      deliveredTo: []
    });

    await batch.commit();
    toast.success("User added to group");
  } catch (err) {
    console.error(err);
    toast.error("Failed to add participant");
  }
};

export const removeParticipant = async (chatId: string, adminUid: string, userToRemoveUid: string, userNameToRemove: string, adminName: string) => {
  try {
    const chatRef = doc(db, 'chats', chatId);
    const msgRef = doc(collection(db, 'chats', chatId, 'messages'));
    const text = `${adminName} removed ${userNameToRemove}`;

    const batch = writeBatch(db);
    batch.update(chatRef, {
      participants: arrayRemove(userToRemoveUid),
      admins: arrayRemove(userToRemoveUid), // Safely remove from admins if they were one
      updatedAt: serverTimestamp(),
      lastMessageSnippet: text,
      lastMessageTime: serverTimestamp()
    });

    batch.set(msgRef, {
      id: msgRef.id,
      senderId: 'bot_system',
      text: text,
      type: 'system',
      createdAt: serverTimestamp(),
      readBy: [],
      deliveredTo: []
    });

    await batch.commit();
    toast.success("User removed from group");
  } catch (err) {
    console.error(err);
    toast.error("Failed to remove participant");
  }
};

export const sendSystemMessage = async (chatId: string, text: string) => {
  const batch = writeBatch(db);
  const chatRef = doc(db, 'chats', chatId);
  const msgRef = doc(collection(db, 'chats', chatId, 'messages'));
  
  batch.set(msgRef, {
    id: msgRef.id,
    senderId: 'bot_system',
    text: text,
    type: 'system',
    createdAt: serverTimestamp(),
    readBy: [],
    deliveredTo: []
  });
  
  batch.update(chatRef, {
    lastMessageSnippet: text,
    lastMessageTime: serverTimestamp(),
    updatedAt: serverTimestamp()
  });

  await batch.commit();
};
