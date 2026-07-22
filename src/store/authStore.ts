import { create } from 'zustand';
import { User, onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword, sendPasswordResetEmail } from 'firebase/auth';
import { doc, getDoc, setDoc, serverTimestamp, arrayUnion, updateDoc } from 'firebase/firestore';
import { auth, db, messaging } from '../lib/firebase';
import { getToken } from 'firebase/messaging';
import toast from 'react-hot-toast';
// E2EE removed: crypto utilities unused

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  avatarUrl?: string;
  about?: string;
  isOnline: boolean;
  fcmTokens?: string[];
  publicKey?: string;
  lastSeen: any;
  createdAt: any;
  privacySettings?: {
    profilePicture: 'everyone' | 'contacts' | 'nobody';
    lastSeen: 'everyone' | 'contacts' | 'nobody';
  };
  notificationSettings?: {
    pushEnabled: boolean;
    sound: string;
    vibration: boolean;
  };
  blockedUsers?: string[];
}

interface AuthState {
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  initialize: () => void;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  signupWithEmail: (email: string, password: string) => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  updateProfile: (data: Partial<UserProfile>) => Promise<void>;
  requestPushPermissions: () => Promise<void>;
  verifyLoginLink: (url: string) => Promise<boolean>;
  logout: () => Promise<void>;
  
  // Presence Management
  setOnlineStatus: (status: boolean) => Promise<void>;
}

// Keep interval ID here to clear on logout
let heartbeatInterval: any;

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  profile: null,
  loading: true,

  setOnlineStatus: async (isOnline: boolean) => {
    const { user } = get();
    if (!user) return;
    try {
      await setDoc(doc(db, 'users', user.uid), {
        isOnline,
        lastSeen: serverTimestamp()
      }, { merge: true });
    } catch (e) {
      console.error("Failed to update status", e);
    }
  },

  initialize: () => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        const docRef = doc(db, 'users', firebaseUser.uid);
        try {
          const docSnap = await getDoc(docRef);
          let userProfile = null;
          
          if (docSnap.exists()) {
            userProfile = docSnap.data() as UserProfile;
            if (!userProfile.isOnline) {
              await setDoc(docRef, { isOnline: true, lastSeen: serverTimestamp() }, { merge: true });
            }

            // Check for encryption keys
            // E2EE disabled: do not generate or store keys
            // Ensure we don't accidentally write any crypto fields to the profile.
            if (userProfile.publicKey) {
              console.debug('E2EE disabled: server publicKey present but will be ignored on this client', { uid: firebaseUser.uid });
            }
          }
          
          set({ user: firebaseUser, profile: userProfile, loading: false });

          // Start Heartbeat
          if (heartbeatInterval) clearInterval(heartbeatInterval);
          heartbeatInterval = setInterval(() => {
             if (document.visibilityState === 'visible') {
                get().setOnlineStatus(true);
             }
          }, 3 * 60 * 1000); // 3 minutes

          // Auto-request push if they've enabled it before
          if (userProfile?.notificationSettings?.pushEnabled) {
            get().requestPushPermissions();
          }
        } catch (error) {
          console.error("Error fetching profile", error);
          set({ user: firebaseUser, profile: null, loading: false });
        }
      } else {
        if (heartbeatInterval) clearInterval(heartbeatInterval);
        set({ user: null, profile: null, loading: false });
      }
    });
    
    // Register powerful browser visibility listeners
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        // Provide 10 seconds leeway. If user switches app to read a text, stay online.
        setTimeout(() => {
           if (document.visibilityState === 'hidden' && get().user) {
              get().setOnlineStatus(false);
           }
        }, 10000);
      } else if (document.visibilityState === 'visible' && get().user) {
        get().setOnlineStatus(true);
      }
    };

    window.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('beforeunload', () => {
       if (get().user) get().setOnlineStatus(false);
    });

    return () => {
       unsubscribe();
       window.removeEventListener('visibilitychange', handleVisibilityChange);
       if (heartbeatInterval) clearInterval(heartbeatInterval);
    };
  },

  requestPushPermissions: async () => {
    // ... [existing logic]
    const { user } = get();
    if (!user) return;
    try {
      const permission = await Notification.requestPermission();
      if (permission === 'granted') {
        const msg = await messaging();
        if (msg) {
          const vapidKey = (import.meta as any).env.VITE_VAPID_KEY || undefined;
          const currentToken = await getToken(msg, { vapidKey });
          if (currentToken) {
            await setDoc(doc(db, 'users', user.uid), {
              fcmTokens: arrayUnion(currentToken)
            }, { merge: true });
          }
        }
      }
    } catch (error) {
      console.warn("Failed to get push permissions or token", error);
    }
  },

  loginWithEmail: async (email: string, password: string) => {
    try {
      await signInWithEmailAndPassword(auth, email, password);
    } catch (error: any) {
      console.error(error);
      throw error;
    }
  },

  signupWithEmail: async (email: string, password: string) => {
    try {
      await createUserWithEmailAndPassword(auth, email, password);
    } catch (error: any) {
      console.error(error);
      throw error;
    }
  },

  resetPassword: async (email: string) => {
    try {
      await sendPasswordResetEmail(auth, email);
    } catch (error: any) {
      console.error(error);
      throw error;
    }
  },
  
  verifyLoginLink: async (url: string) => {
    return false; // stub if not actually used yet, or remove VerifyEmail unused
  },

  updateProfile: async (data: Partial<UserProfile>) => {
    const { user, profile } = get();
    if (!user) return;
    
    const docRef = doc(db, 'users', user.uid);
    try {
      if (profile) {
        await updateDoc(docRef, data);
      } else {
        await setDoc(docRef, {
          uid: user.uid,
          email: user.email,
          ...data,
        });
      }
      
      const updatedSnap = await getDoc(docRef);
      set({ profile: updatedSnap.exists() ? (updatedSnap.data() as UserProfile) : null });
    } catch (error) {
      console.error(error);
      throw error;
    }
  },

  logout: async () => {
    const { user, setOnlineStatus } = get();
    if (user) {
      await setOnlineStatus(false);
    }
    if (heartbeatInterval) clearInterval(heartbeatInterval);
    await auth.signOut();
  }
}));
