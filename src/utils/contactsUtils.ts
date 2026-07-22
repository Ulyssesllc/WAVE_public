import { db } from '../lib/firebase';
import { writeBatch, doc, serverTimestamp, getDoc } from 'firebase/firestore';

export async function sendFriendRequest(myUid: string, targetUid: string) {
  if (myUid === targetUid) throw new Error("Cannot add yourself.");

  const myConnRef = doc(db, 'users', myUid, 'connections', targetUid);
  const targetConnRef = doc(db, 'users', targetUid, 'connections', myUid);

  const snap = await getDoc(myConnRef);
  if (snap.exists()) {
    throw new Error("Connection already exists.");
  }

  const batch = writeBatch(db);
  batch.set(myConnRef, {
    status: 'pending_sent',
    timestamp: serverTimestamp()
  });
  batch.set(targetConnRef, {
    status: 'pending_received',
    timestamp: serverTimestamp()
  });

  await batch.commit();
}

export async function acceptFriendRequest(myUid: string, targetUid: string) {
  const myConnRef = doc(db, 'users', myUid, 'connections', targetUid);
  const targetConnRef = doc(db, 'users', targetUid, 'connections', myUid);

  const snap = await getDoc(myConnRef);
  if (!snap.exists() || snap.data()?.status !== 'pending_received') {
    throw new Error("No pending request to accept.");
  }

  const batch = writeBatch(db);
  batch.update(myConnRef, {
    status: 'friends',
    timestamp: serverTimestamp()
  });
  batch.update(targetConnRef, {
    status: 'friends',
    timestamp: serverTimestamp()
  });

  await batch.commit();
}

export async function declineOrUnfriend(myUid: string, targetUid: string) {
  const myConnRef = doc(db, 'users', myUid, 'connections', targetUid);
  const targetConnRef = doc(db, 'users', targetUid, 'connections', myUid);

  const batch = writeBatch(db);
  batch.delete(myConnRef);
  batch.delete(targetConnRef);

  await batch.commit();
}
