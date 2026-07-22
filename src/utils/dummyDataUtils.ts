import { doc, setDoc, getDoc, serverTimestamp, collection, addDoc, updateDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { generateDirectChatId } from './chatUtils';
import toast from 'react-hot-toast';

export const generateDummyData = async (currentUid: string) => {
  try {
    const bots = [
      {
        uid: 'bot_alpha',
        displayName: 'Alpha Bot',
        email: 'alpha@bot.com',
        about: 'I am a testing bot.',
        isOnline: true,
      },
      {
        uid: 'bot_beta',
        displayName: 'Beta Bot',
        email: 'beta@bot.com',
        about: 'Hello world.',
        isOnline: false,
      },
      {
        uid: 'bot_gamma',
        displayName: 'Gamma Bot',
        email: 'gamma@bot.com',
        about: 'Group chat enthusiast.',
        isOnline: true,
      }
    ];

    const batchPromises = bots.map(async (bot) => {
      try {
        // 1. Create Bot User Profile
        const botRef = doc(db, 'users', bot.uid);
        const botSnap = await getDoc(botRef);
        if (!botSnap.exists()) {
          await setDoc(botRef, {
            ...bot,
            createdAt: serverTimestamp(),
            lastSeen: serverTimestamp(),
          });
        } else {
          await updateDoc(botRef, {
            about: bot.about,
            isOnline: bot.isOnline,
            lastSeen: serverTimestamp()
          });
        }
      } catch (e) {
        console.error(`Step 1 failed for ${bot.uid}`, e);
        throw e;
      }

      try {
        // 2. Establish connection map for Current User -> Bot
        await setDoc(doc(db, 'users', currentUid, 'connections', bot.uid), {
          status: 'friends',
          updatedAt: serverTimestamp()
        }, { merge: true });
      } catch (e) {
        console.error(`Step 2 failed for ${bot.uid}`, e);
        throw e;
      }

      try {
        // 3. Establish connection map for Bot -> Current User
        await setDoc(doc(db, 'users', bot.uid, 'connections', currentUid), {
          status: 'friends',
          updatedAt: serverTimestamp()
        }, { merge: true });
      } catch (e) {
        console.error(`Step 3 failed for ${bot.uid}`, e);
        throw e;
      }

      try {
        // 4a. Create or update direct chat object
        const chatId = generateDirectChatId(currentUid, bot.uid);
        const chatRef = doc(db, 'chats', chatId);
        
        let chatSnap;
        try {
           chatSnap = await getDoc(chatRef);
        } catch (e) {
           console.error(`Step 4a (getDoc) failed for ${chatId}`, e);
           throw e;
        }
        
        if (!chatSnap.exists()) {
          try {
            await setDoc(chatRef, {
              id: chatId,
              type: 'direct',
              participants: [currentUid, bot.uid],
              createdBy: currentUid,
              lastMessageSnippet: 'Group created.',
              lastMessage: 'Let\'s start testing!',
              lastMessageTime: serverTimestamp(),
              updatedAt: serverTimestamp()
            });
          } catch (e) {
            console.error(`Step 4a (setDoc) failed for ${chatId}`, e);
            throw e;
          }
        } else {
          try {
            await updateDoc(chatRef, {
              lastMessageSnippet: 'Group created.',
              lastMessage: 'Let\'s start testing!',
              lastMessageTime: serverTimestamp(),
              updatedAt: serverTimestamp()
            });
          } catch (e) {
            console.error(`Step 4a (updateDoc) failed for ${chatId}`, e);
            throw e;
          }
        }
      } catch (e) {
        console.error(`Step 4a failed for ${bot.uid}`, e);
        throw e;
      }

      try {
        // 4b. Add a greeting message
        const chatId = generateDirectChatId(currentUid, bot.uid);
        const chatRef = doc(db, 'chats', chatId);
        const chatSnap = await getDoc(chatRef);  // Refresh to make sure it exists before message send logic block
        if (chatSnap.exists()) {
           const msgId = doc(collection(db, 'chats', chatId, 'messages')).id;
           await setDoc(doc(db, 'chats', chatId, 'messages', msgId), {
             id: msgId,
             senderId: bot.uid,
             text: `Hi! I am ${bot.displayName}.`,
             type: 'text',
             createdAt: serverTimestamp(),
             readBy: [bot.uid]
           });
        }
      } catch (e) {
        console.error(`Step 4b failed for ${bot.uid}`, e);
        throw e;
      }
    });

    await Promise.all(batchPromises);

    try {
      // Create a Dummy Group
      const groupChatRef = doc(collection(db, 'chats'));
      await setDoc(groupChatRef, {
        id: groupChatRef.id,
        type: 'group',
        groupName: 'Test Automation Group',
        participants: [currentUid, 'bot_alpha', 'bot_beta', 'bot_gamma'],
        createdBy: currentUid,
        lastMessageSnippet: 'Group created.',
              lastMessage: 'Group created.',
        lastMessageTime: serverTimestamp(),
        updatedAt: serverTimestamp()
      });

      const groupMsgId = doc(collection(db, 'chats', groupChatRef.id, 'messages')).id;
      await setDoc(doc(db, 'chats', groupChatRef.id, 'messages', groupMsgId), {
        id: groupMsgId,
        senderId: currentUid,
        text: `Let's test this group chat!`,
        type: 'text',
        createdAt: serverTimestamp(),
        readBy: [currentUid]
      });
    } catch (e) {
       console.error(`Step 5 (Group) failed`, e);
       throw e;
    }

    toast.success('Dummy users and groups created! Check your chats.');
  } catch (error) {
    console.error('Error seeding data:', error);
    toast.error('Failed to create dummy data.');
  }
};
