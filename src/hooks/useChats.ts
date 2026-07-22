import { useState, useEffect } from 'react';
import { collection, query, where, orderBy, onSnapshot, doc, getDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuthStore } from '../store/authStore';

export function useChats() {
  const { user } = useAuthStore();
  const [chats, setChats] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      setChats([]);
      setLoading(false);
      return;
    }

    const q = query(
      collection(db, 'chats'),
      where('participants', 'array-contains', user.uid),
      orderBy('updatedAt', 'desc')
    );

    const unsubscribe = onSnapshot(q, async (snapshot) => {
      const activeChats = await Promise.all(
        snapshot.docs.map(async (chatDoc) => {
          const chatData = chatDoc.data();
          
          // Resolve other participant details for direct chats
          let otherParticipant = null;
          if (chatData.type === 'direct') {
            const otherUid = chatData.participants.find((id: string) => id !== user.uid);
            if (otherUid) {
              const userSnap = await getDoc(doc(db, 'users', otherUid));
              if (userSnap.exists()) {
                otherParticipant = userSnap.data();
              }
            }
          }
          
          return {
            id: chatDoc.id,
            ...chatData,
            otherParticipant
          };
        })
      );
      setChats(activeChats);
      setLoading(false);
    }, (error) => {
      console.error("Chats listener error:", error);
      setLoading(false);
    });

    return unsubscribe;
  }, [user]);

  return { chats, loading };
}
