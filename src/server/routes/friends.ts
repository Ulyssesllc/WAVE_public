import express, { Request, Response } from 'express';
import * as admin from 'firebase-admin';

const router = express.Router();
const db = admin.firestore();

/**
 * Middleware: Assume requireAuth attaches `req.user.uid`
 */

// 1. Send Friend Request
router.post('/request', async (req: Request, res: Response) => {
  const myUid = req.user.uid;         // e.g. "USER_A"
  const { targetUid } = req.body;     // e.g. "USER_B"

  if (myUid === targetUid) return res.status(400).json({ error: "Cannot add yourself." });

  const batch = db.batch();

  const myConnectionRef = db.collection('users').doc(myUid).collection('connections').doc(targetUid);
  const targetConnectionRef = db.collection('users').doc(targetUid).collection('connections').doc(myUid);

  try {
    // Check if a relationship already exists (blocked, already friends etc.)
    const docSnap = await myConnectionRef.get();
    if (docSnap.exists) {
      return res.status(400).json({ error: "Connection already exists." });
    }

    // Set my UI to show "Pending (Sent)"
    batch.set(myConnectionRef, {
      targetUid,
      status: 'pending_sent',
      timestamp: admin.firestore.FieldValue.serverTimestamp()
    });

    // Set Target UI to show "Pending (Received)"
    batch.set(targetConnectionRef, {
      targetUid: myUid,
      status: 'pending_received',
      timestamp: admin.firestore.FieldValue.serverTimestamp()
    });

    await batch.commit();
    res.status(200).json({ message: "Friend request sent." });
  } catch (err) {
    res.status(500).json({ error: "Internal Server Error" });
  }
});

// 2. Accept Friend Request
router.post('/accept', async (req: Request, res: Response) => {
  const myUid = req.user.uid;
  const { targetUid } = req.body;

  const batch = db.batch();
  const myConnectionRef = db.collection('users').doc(myUid).collection('connections').doc(targetUid);
  const targetConnectionRef = db.collection('users').doc(targetUid).collection('connections').doc(myUid);

  try {
    const docSnap = await myConnectionRef.get();
    if (!docSnap.exists || docSnap.data()?.status !== 'pending_received') {
      return res.status(400).json({ error: "No pending request to accept." });
    }

    // Upgrade both documents to 'friends' atomically
    batch.update(myConnectionRef, {
      status: 'friends',
      timestamp: admin.firestore.FieldValue.serverTimestamp()
    });

    batch.update(targetConnectionRef, {
      status: 'friends',
      timestamp: admin.firestore.FieldValue.serverTimestamp()
    });

    await batch.commit();
    res.status(200).json({ message: "Friend request accepted!" });
  } catch (err) {
    res.status(500).json({ error: "Internal Server Error" });
  }
});

// 3. Decline / Unfriend Request
router.post('/decline', async (req: Request, res: Response) => {
  const myUid = req.user.uid;
  const { targetUid } = req.body;

  const batch = db.batch();
  const myConnectionRef = db.collection('users').doc(myUid).collection('connections').doc(targetUid);
  const targetConnectionRef = db.collection('users').doc(targetUid).collection('connections').doc(myUid);

  try {
    // Completely destroy the connection records for both users
    batch.delete(myConnectionRef);
    batch.delete(targetConnectionRef);

    await batch.commit();
    res.status(200).json({ message: "Request declined or Unfriended successfully." });
  } catch (err) {
    res.status(500).json({ error: "Internal Server Error" });
  }
});

export default router;
