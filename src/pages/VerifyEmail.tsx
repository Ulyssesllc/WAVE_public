import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import toast from 'react-hot-toast';
import LoadingScreen from '../components/LoadingScreen';

export default function VerifyEmail() {
  const [verifying, setVerifying] = useState(true);
  const verifyLoginLink = useAuthStore(state => state.verifyLoginLink);
  const navigate = useNavigate();

  useEffect(() => {
    const doVerification = async () => {
      try {
        const success = await verifyLoginLink(window.location.href);
        if (success) {
          toast.success('Successfully signed in!');
          navigate('/setup-profile', { replace: true });
        } else {
          toast.error('Invalid or expired login link.');
          navigate('/', { replace: true });
        }
      } catch (error: any) {
        toast.error(error.message || 'Verification failed');
        navigate('/', { replace: true });
      } finally {
        setVerifying(false);
      }
    };
    
    doVerification();
  }, [verifyLoginLink, navigate]);

  if (verifying) {
    return <LoadingScreen />;
  }

  return null;
}
