import { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { useAuthStore } from './store/authStore';
import { useThemeStore } from './store/themeStore';
import { messaging } from './lib/firebase';
import { onMessage } from 'firebase/messaging';
import toast from 'react-hot-toast';

// Pages
import SplashLogin from './pages/SplashLogin';
import VerifyEmail from './pages/VerifyEmail';
import ProfileSetup from './pages/ProfileSetup';
import Dashboard from './pages/Dashboard';
import ChatRoom from './pages/ChatRoom';
import LoadingScreen from './components/LoadingScreen';
import CreateGroup from './components/chat/CreateGroup';
import InviteResolver from './components/profile/InviteResolver';

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, profile, loading } = useAuthStore();
  
  if (loading) return <LoadingScreen />;
  if (!user) return <Navigate to="/" replace />;
  if (user && !profile) return <Navigate to="/setup-profile" replace />;
  
  return <>{children}</>;
}

function CreateGroupRoute() {
  const navigate = useNavigate();
  return (
    <div className="w-screen h-[100dvh] bg-root flex items-center justify-center">
      <div className="w-full h-full md:max-w-md md:h-[80vh] md:rounded-3xl shadow-2xl overflow-hidden border border-content2/5">
         <CreateGroup onBack={() => navigate('/app')} />
      </div>
    </div>
  );
}

export default function App() {
  const initialize = useAuthStore((state) => state.initialize);
  const profile = useAuthStore((state) => state.profile);
  const isDarkMode = useThemeStore((state) => state.isDarkMode);
  
  useEffect(() => {
    initialize();
  }, [initialize]);

  // Apply theme class on mount
  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
      document.documentElement.classList.remove('light');
    } else {
      document.documentElement.classList.add('light');
      document.documentElement.classList.remove('dark');
    }
  }, [isDarkMode]);

  // Handle Foreground Messages
  useEffect(() => {
    let unsubscribe: any = null;
    const setupMessaging = async () => {
      const msg = await messaging();
      if (msg) {
        unsubscribe = onMessage(msg, (payload) => {
          console.log('[Foreground Message]', payload);
          
          // Play ringing tone if enabled
          if (profile?.notificationSettings?.sound !== 'none' && payload.notification) {
            const audio = new Audio('https://actions.google.com/sounds/v1/alarms/spaceship_alarm.ogg');
            audio.play().catch(e => console.log('Audio play failed, user must interact first'));
          }

          toast((t) => (
            <div className="flex flex-col cursor-pointer" onClick={() => toast.dismiss(t.id)}>
              <div className="font-bold">{payload.notification?.title || 'Notification'}</div>
              <div className="text-sm">{payload.notification?.body || 'You have a new message'}</div>
            </div>
          ), {
            duration: 8000,
            icon: '💬',
            style: { background: '#1c1c1f', color: '#e4e4e7', border: '1px solid rgba(255,255,255,0.05)' }
          });
        });
      }
    };
    setupMessaging();

    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, [profile]);

  return (
    <BrowserRouter>
      <Toaster position="top-center" toastOptions={{
        className: 'dark:bg-surface4 dark:text-content1 dark:border dark:border-content2/10 shadow-2xl',
      }}/>
      <Routes>
        <Route path="/" element={<SplashLogin />} />
        <Route path="/verify" element={<VerifyEmail />} />
        <Route path="/invite/:token" element={<InviteResolver />} />
        <Route path="/setup-profile" element={<ProfileSetup />} />
        <Route path="/app/*" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
        <Route path="/chat/:chatId" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
        <Route path="/create-group" element={<ProtectedRoute><CreateGroupRoute /></ProtectedRoute>} />
      </Routes>
    </BrowserRouter>
  );
}
