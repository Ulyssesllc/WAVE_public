import express, { Request, Response } from 'express';
import * as admin from 'firebase-admin';

export const router = express.Router();
const db = admin.firestore();

// Mock requireAuth middleware
const requireAuth = (req: Request, res: Response, next: express.NextFunction) => {
  if (!req.user || !req.user.uid) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  next();
};

/**
 * Chat Initialization Guard
 * POST /api/chats/create
 */
router.post('/create', requireAuth, async (req: Request, res: Response) => {
  const myUid = req.user.uid;         
  const { targetUid } = req.body;     

  if (!targetUid || myUid === targetUid) {
    return res.status(400).json({ error: "Invalid target user." });
  }

  try {
    // 1. Cybersecurity Guard: Verify Friendship Status
    const connectionRef = db.collection('users').doc(myUid).collection('connections').doc(targetUid);
    const connectionSnap = await connectionRef.get();

    if (!connectionSnap.exists || connectionSnap.data()?.status !== 'friends') {
      return res.status(403).json({ 
        error: "Forbidden: You must be friends with this user to initialize a chat.",
        code: "FRIENDSHIP_REQUIRED"
      });
    }

    // 2. Deterministic Chat ID Generation
    const chatId = [myUid, targetUid].sort().join('_');
    const chatRef = db.collection('chats').doc(chatId);
    
    const chatSnap = await chatRef.get();

    if (!chatSnap.exists) {
      await chatRef.set({
        type: 'direct',
        participants: [myUid, targetUid],
        lastMessageSnippet: '',
        lastMessageTime: admin.firestore.FieldValue.serverTimestamp(),
        unreadCount: { [myUid]: 0, [targetUid]: 0 },
        typingStatuses: { [myUid]: false, [targetUid]: false },
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
      });
    }

    res.status(200).json({ chatId });
  } catch (error) {
    res.status(500).json({ error: "Internal Server Error during chat initialization." });
  }
});

export default router;
