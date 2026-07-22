import { doc, getDoc, setDoc, updateDoc, arrayUnion, arrayRemove, serverTimestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';
import toast from 'react-hot-toast';

/**
 * Deterministically generates a unique 1-on-1 Chat ID.
 * Sorting the UIDs guarantees that User A calling User B 
 * yields the exact same ID as User B calling User A.
 */
export const generateDirectChatId = (uid1: string, uid2: string) => {
  return [uid1, uid2].sort().join('_');
};

/**
 * Initializes or fetches a 1-on-1 chat.
 */
export const getOrCreateDirectChat = async (myUid: string, otherUid: string) => {
  if (!myUid || !otherUid) throw new Error("Missing parameters");

  const chatId = generateDirectChatId(myUid, otherUid);
  const chatRef = doc(db, 'chats', chatId);
  
  const chatSnap = await getDoc(chatRef);

  if (chatSnap.exists()) {
    // Chat already exists, return the ID
    return chatId;
  } else {
    // Create new chat document footprint
    await setDoc(chatRef, {
      id: chatId,
      createdBy: myUid,
      type: 'direct',
      participants: [myUid, otherUid],
      lastMessageSnippet: '',
      lastMessageTime: serverTimestamp(),
      unreadCount: {
        [myUid]: 0,
        [otherUid]: 0
      },
      typingStatuses: {
        [myUid]: false,
        [otherUid]: false
      },
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
    
    return chatId;
  }
};

/**
 * Blocks a user by adding their UID to the blocker's user document
 */
export const blockUser = async (myUid: string, userToBlock: string) => {
  try {
    const userRef = doc(db, 'users', myUid);
    await updateDoc(userRef, {
      blockedContacts: arrayUnion(userToBlock)
    });
    toast.success('User blocked successfully.');
  } catch (error) {
    console.error("Blocking failed", error);
    toast.error('Failed to block user.');
    throw error;
  }
};

/**
 * Unblocks a user by removing their UID from the blocker's user document
 */
export const unblockUser = async (myUid: string, userToUnblock: string) => {
  try {
    const userRef = doc(db, 'users', myUid);
    await updateDoc(userRef, {
      blockedContacts: arrayRemove(userToUnblock)
    });
    toast.success('User unblocked successfully.');
  } catch (error) {
    console.error("Unblocking failed", error);
    toast.error('Failed to unblock user.');
    throw error;
  }
};
