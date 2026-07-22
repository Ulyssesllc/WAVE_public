import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { useThemeStore } from '../store/themeStore';
import toast from 'react-hot-toast';
import { Waves, Loader2, Globe, Moon, Sun } from 'lucide-react';
import LoadingScreen from '../components/LoadingScreen';
import { useTranslation } from 'react-i18next';

export default function SplashLogin() {
  const { t, i18n } = useTranslation();
  const [isLoginMode, setIsLoginMode] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  
  const { user, profile, loading, loginWithEmail, signupWithEmail, resetPassword } = useAuthStore();
  const { isDarkMode, toggleTheme } = useThemeStore();
  const navigate = useNavigate();

  useEffect(() => {
    if (!loading && user) {
      if (profile) navigate('/app', { replace: true });
      else navigate('/setup-profile', { replace: true });
    }
  }, [user, profile, loading, navigate]);

  if (loading || user) return <LoadingScreen />;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) return;
    
    setIsProcessing(true);
    try {
      if (isLoginMode) {
        await loginWithEmail(email, password);
        toast.success(t('auth.welcomeBack'), {
          style: { background: '#1c1c1f', color: '#e4e4e7', border: '1px solid rgba(255,255,255,0.05)' }
        });
      } else {
        await signupWithEmail(email, password);
        toast.success("Account created!", {
          style: { background: '#1c1c1f', color: '#e4e4e7', border: '1px solid rgba(255,255,255,0.05)' }
        });
      }
    } catch (error: any) {
      console.error(error);
      let msg = error.message || 'Authentication failed.';
      
      // Handle invalid credentials across languages
      if (error.code === 'auth/invalid-credential' || msg.includes('auth/invalid-credential')) {
        msg = i18n.language === 'vi' 
          ? 'Email hoặc mật khẩu không chính xác.' 
          : 'Invalid email or password.';
      } else if (error.code === 'auth/email-already-in-use') {
        msg = i18n.language === 'vi'
          ? 'Email này đã được sử dụng.'
          : 'Email is already in use.';
      }
      
      toast.error(msg, {
        style: { background: '#1c1c1f', color: '#e4e4e7', border: '1px solid rgba(255,255,255,0.05)' }
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleResetPassword = async () => {
    if (!email) {
      toast.error(i18n.language === 'vi' ? 'Vui lòng điền email của bạn ở trên trước.' : 'Please enter your email above first.', {
        style: { background: '#1c1c1f', color: '#e4e4e7', border: '1px solid rgba(255,255,255,0.05)' }
      });
      return;
    }
    
    setIsProcessing(true);
    try {
      await resetPassword(email);
      toast.success(i18n.language === 'vi' ? 'Đã gửi email khôi phục mật khẩu! Vui lòng kiểm tra hộp thư.' : 'Password reset email sent! Check your inbox.', {
        style: { background: '#1c1c1f', color: '#e4e4e7', border: '1px solid rgba(255,255,255,0.05)' }
      });
    } catch (error: any) {
      console.error(error);
      const msg = error.code === 'auth/user-not-found' 
        ? (i18n.language === 'vi' ? 'Không tìm thấy tài khoản với email này.' : 'User not found.')
        : error.message;
      toast.error(msg, {
        style: { background: '#1c1c1f', color: '#e4e4e7', border: '1px solid rgba(255,255,255,0.05)' }
      });
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="flex h-[100dvh] w-full flex-col bg-root font-sans relative">
      
      {/* Floating Language & Theme Toggle */}
      <div className="absolute top-4 right-4 md:top-6 md:right-6 z-10 flex items-center space-x-2">
        <button 
          onClick={toggleTheme}
          className="flex h-[38px] w-[38px] items-center justify-center rounded-full bg-surface1/60 hover:bg-surface1 backdrop-blur-md border border-content2/5 text-content2/60 hover:text-content2 transition-all focus:outline-none focus:ring-2 focus:ring-indigo-500/50 shadow-xl shadow-black/20"
        >
          {isDarkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>
        <div className="relative inline-block text-left group">
          <select
            value={i18n.language}
            onChange={(e) => i18n.changeLanguage(e.target.value)}
            className="appearance-none bg-surface1/60 hover:bg-surface1 backdrop-blur-md border border-content2/5 rounded-full py-2 pl-10 pr-8 text-xs font-medium text-content2/60 hover:text-content2 transition-all focus:outline-none focus:ring-2 focus:ring-indigo-500/50 cursor-pointer shadow-xl shadow-black/20 h-[38px]"
          >
            <option value="en-US" className="bg-surface4 text-content2">English (US)</option>
            <option value="en-GB" className="bg-surface4 text-content2">English (UK)</option>
            <option value="vi" className="bg-surface4 text-content2">Tiếng Việt</option>
          </select>
          <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
            <Globe className="w-4 h-4 text-content2/40 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors" />
          </div>
          <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3">
            <svg className="w-3 h-3 text-content2/40" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7"></path></svg>
          </div>
        </div>
      </div>

      <div className="flex flex-1 flex-col justify-center px-6 pb-12 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="flex flex-col items-center sm:mx-auto sm:w-full sm:max-w-[480px]">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-tr from-indigo-600 to-violet-500 text-content2 shadow-xl shadow-indigo-500/20">
            <Waves className="h-8 w-8" />
          </div>
          <h2 className="mt-6 text-center text-3xl font-display font-bold tracking-tight text-content1">
            {isLoginMode ? t('auth.welcomeBack') : t('auth.createAccount')}
          </h2>
          <p className="mt-2 text-center text-sm text-content2/40">
            {t('auth.tagline')}
          </p>
        </div>

        <div className="mt-10 sm:mx-auto sm:w-full sm:max-w-[480px]">
          <div className="bg-surface1 px-6 py-10 shadow-xl ring-1 ring-content2/5 sm:rounded-2xl sm:px-12">
            
            <form className="space-y-6" onSubmit={handleSubmit}>
              <div>
                <label htmlFor="email" className="block text-sm font-medium leading-6 text-content2/80">
                  {t('auth.email')}
                </label>
                <div className="mt-2">
                  <input
                    id="email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="block w-full rounded-xl border-none bg-surface4 py-3 px-4 text-content1 ring-1 ring-content2/5 placeholder:text-content2/20 focus:ring-1 focus:ring-indigo-500/50 sm:text-sm sm:leading-6"
                    placeholder="you@example.com"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label htmlFor="password" className="block text-sm font-medium leading-6 text-content2/80">
                    {t('auth.password')}
                  </label>
                  {isLoginMode && (
                    <button
                      type="button"
                      onClick={handleResetPassword}
                      className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:text-indigo-500 dark:hover:text-indigo-300 transition-colors"
                    >
                      {t('auth.forgotPassword')}
                    </button>
                  )}
                </div>
                <div className="mt-2">
                  <input
                    id="password"
                    name="password"
                    type="password"
                    autoComplete={isLoginMode ? "current-password" : "new-password"}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="block w-full rounded-xl border-none bg-surface4 py-3 px-4 text-content1 ring-1 ring-content2/5 placeholder:text-content2/20 focus:ring-1 focus:ring-indigo-500/50 sm:text-sm sm:leading-6"
                    placeholder="••••••••"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isProcessing || !email || !password || password.length < 6}
                className="flex w-full items-center justify-center space-x-2 rounded-xl bg-gradient-to-tr from-indigo-600 to-violet-500 px-3 py-3 text-sm font-semibold leading-6 text-content2 shadow-lg shadow-indigo-500/20 hover:opacity-90 disabled:opacity-70 disabled:cursor-not-allowed transition-all"
              >
                {isProcessing ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    <span>{t('auth.processing')}</span>
                  </>
                ) : (
                  <span>{isLoginMode ? t('auth.signIn') : t('auth.signUp')}</span>
                )}
              </button>
            </form>

            <div className="mt-8 text-center text-sm text-content2/50">
              {isLoginMode ? (
                <p>
                  {t('auth.noAccount')}{' '}
                  <button onClick={() => setIsLoginMode(false)} className="font-medium text-indigo-600 dark:text-indigo-400 hover:text-indigo-500 dark:hover:text-indigo-300">
                    {t('auth.signUp')}
                  </button>
                </p>
              ) : (
                <p>
                  {t('auth.hasAccount')}{' '}
                  <button onClick={() => setIsLoginMode(true)} className="font-medium text-indigo-600 dark:text-indigo-400 hover:text-indigo-500 dark:hover:text-indigo-300">
                    {t('auth.signIn')}
                  </button>
                </p>
              )}
            </div>

          </div>
        </div>
      </div>
    </div>
  );
}
