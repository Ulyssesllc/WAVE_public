import express, { Request, Response } from 'express';
import * as admin from 'firebase-admin';
import crypto from 'crypto';

const router = express.Router();
const db = admin.firestore();

/**
 * 1. Generate Unique Link
 * POST /api/invites/generate
 */
router.post('/generate', async (req: Request, res: Response) => {
  const myUid = req.user.uid; 
  
  // Create a 16-character cryptographically secure token
  const token = crypto.randomBytes(8).toString('hex');
  
  // Set expiration for 48 hours for security
  const expiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000);

  try {
    await db.collection('invites').doc(token).set({
      tokenId: token,
      uid: myUid,
      expiresAt: admin.firestore.Timestamp.fromDate(expiresAt),
      createdAt: admin.firestore.FieldValue.serverTimestamp()
    });

    // In production, this domain is matched to your Deep Link configuration
    const inviteUrl = `https://wavemessenger.app/invite/${token}`;
    
    res.status(200).json({ url: inviteUrl, token });
  } catch (error) {
    res.status(500).json({ error: "Failed to generate invite link" });
  }
});

/**
 * 2. Resolve Invite
 * GET /api/invites/:token
 * Validates the token and returns the inviter's basic profile details.
 */
router.get('/:token', async (req: Request, res: Response) => {
  const { token } = req.params;

  try {
    const inviteSnap = await db.collection('invites').doc(token).get();
    
    if (!inviteSnap.exists) {
      return res.status(404).json({ error: "Invite link not found or invalid." });
    }

    const inviteData = inviteSnap.data();
    
    // Check if token expired
    if (inviteData?.expiresAt.toDate() < new Date()) {
      return res.status(400).json({ error: "This invite link has expired." });
    }

    const { uid } = inviteData!;
    
    // Fetch user details
    const userSnap = await db.collection('users').doc(uid).get();
    if (!userSnap.exists) {
        return res.status(404).json({ error: "User no longer exists." });
    }

    const userData = userSnap.data();
    
    // Return sanitized data
    res.status(200).json({
      uid: uid,
      displayName: userData?.displayName,
      avatarUrl: userData?.avatarUrl,
      about: userData?.about
    });

  } catch (error) {
    res.status(500).json({ error: "Server error resolving invite." });
  }
});

export default router;
