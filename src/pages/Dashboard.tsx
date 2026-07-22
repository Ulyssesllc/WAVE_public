import { useState, useEffect } from 'react';
import { useAuthStore } from '../store/authStore';
import { useThemeStore } from '../store/themeStore';
import { LogOut, MessageSquare, Phone, Users, Settings, User, QrCode, Shield, Bell, Globe, ChevronRight, Waves, Moon, Sun } from 'lucide-react';
import { useNavigate, useMatch, useLocation } from 'react-router-dom';
import ProfileDashboard from '../components/profile/ProfileDashboard';
import ProfileSettings from '../components/profile/ProfileSettings';
import PrivacySettings from '../components/profile/PrivacySettings';
import ProfileQR from '../components/profile/ProfileQR';
import NotificationsSettings from '../components/settings/NotificationsSettings';
import LanguageSettings from '../components/settings/LanguageSettings';
import ChatList from '../components/chat/ChatList';
import ContactsList from '../components/contacts/ContactsList';
import CallHistory from '../components/chat/CallHistory';
import ChatRoom from './ChatRoom';
import { useTranslation } from 'react-i18next';

export default function Dashboard() {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<'chats'|'calls'|'contacts'|'settings'>('chats');
  const [settingsView, setSettingsView] = useState<'menu' | 'profile' | 'edit_profile' | 'qr' | 'privacy' | 'notifications' | 'language'>('menu');
  const { profile, logout } = useAuthStore();
  const { isDarkMode, toggleTheme } = useThemeStore();
  const navigate = useNavigate();
  const location = useLocation();

  const match = useMatch('/chat/:chatId');
  const chatId = match?.params?.chatId;

  useEffect(() => {
    if (location.pathname === '/app/contacts') {
      setActiveTab('contacts');
      navigate('/app', { replace: true });
    } else if (location.pathname === '/app/calls') {
      setActiveTab('calls');
      navigate('/app', { replace: true });
    } else if (location.pathname === '/app/settings') {
      setActiveTab('settings');
      navigate('/app', { replace: true });
    }
  }, [location.pathname, navigate]);

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };
  
  const handleSettingsBack = () => {
    if (window.innerWidth < 768) {
      setSettingsView('menu');
    } else {
      setSettingsView('profile');
    }
  };

  // Mobile layout state determination
  const isChatActive = !!chatId;
  const isSettingsDetailActive = activeTab === 'settings' && settingsView !== 'menu';
  const isMobileDetailView = isChatActive || isSettingsDetailActive;

  return (
    <div className="flex h-[100dvh] w-full overflow-hidden flex-col bg-root md:flex-row text-content1">
      {/* Desktop Sidebar (Rail) */}
      <nav className="hidden w-[72px] shrink-0 flex-col items-center border-r border-content2/5 bg-surface1 py-6 space-y-8 md:flex">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-tr from-indigo-600 to-violet-500 text-content2 shadow-lg shadow-indigo-500/20">
          <Waves className="h-6 w-6" />
        </div>
        
        <div className="flex flex-col space-y-4 flex-1">
          <NavItem icon={<MessageSquare/>} active={activeTab === 'chats' || !!chatId} onClick={() => { setActiveTab('chats'); if (chatId) navigate('/app'); }} />
          <NavItem icon={<Phone/>} active={activeTab === 'calls' && !chatId} onClick={() => { setActiveTab('calls'); if (chatId) navigate('/app'); }} />
          <NavItem icon={<Users/>} active={activeTab === 'contacts' && !chatId} onClick={() => { setActiveTab('contacts'); if (chatId) navigate('/app'); }} />
        </div>

        <div className="mt-auto mb-2 flex flex-col space-y-6">
          <NavItem icon={<Settings/>} active={activeTab === 'settings' && !chatId} onClick={() => { setActiveTab('settings'); if (chatId) navigate('/app'); }} />
          <div onClick={handleLogout} className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl text-content2/40 hover:text-content2 transition-colors">
            <LogOut className="h-6 w-6" />
          </div>
        </div>
      </nav>

      {/* Main Content Area (Chat List / Settings) - Hidden on mobile if detail view is active */}
      <aside className={`w-full md:w-[320px] shrink-0 bg-surface2 flex-1 min-h-0 md:flex-none flex-col border-r border-content2/5 ${(activeTab === 'settings' && !isChatActive) ? (settingsView === 'menu' ? 'flex' : 'hidden md:flex') : (!isChatActive ? 'flex' : 'hidden md:flex')}`}>
        {activeTab === 'chats' && (
          <div className="flex-1 w-full h-full overflow-hidden">
             <ChatList />
          </div>
        )}

        {activeTab === 'contacts' && (
          <div className="flex-1 w-full h-full overflow-hidden">
             <ContactsList />
          </div>
        )}
        
        {activeTab === 'calls' && (
          <div className="flex-1 w-full h-full overflow-hidden">
            <CallHistory />
          </div>
        )}

        {activeTab === 'settings' && (
           <div className="flex-1 flex p-4 md:p-6 flex-col overflow-y-auto w-full">
              <h1 className="text-xl font-serif italic text-content2 mb-6 pl-2 hidden md:block">{t('nav.settingsMenu')}</h1>
              <h1 className="text-2xl font-serif text-content2 mb-6 pl-2 md:hidden">{t('nav.settings')}</h1>
              
              <div 
                className={`flex items-center space-x-4 mb-6 p-3 cursor-pointer rounded-2xl transition-colors ${
                  settingsView === 'profile' || (settingsView === 'menu' && window.innerWidth >= 768)
                    ? 'bg-indigo-500/10' 
                    : 'hover:bg-content2/5'
                }`}
                onClick={() => setSettingsView('profile')}
              >
                <div className="h-14 w-14 rounded-full border border-indigo-500/20 overflow-hidden bg-indigo-500/10 flex items-center justify-center shrink-0">
                  {profile?.avatarUrl ? (
                    <img src={profile.avatarUrl} alt="Avatar" className="w-full h-full object-cover" />
                  ) : (
                    <span className="text-xl text-indigo-600 dark:text-indigo-400 font-bold">
                      {profile?.displayName?.charAt(0).toUpperCase() || '?'}
                    </span>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <h2 className="text-lg font-medium text-content2 truncate">{profile?.displayName || 'User'}</h2>
                  <p className="text-sm text-content2/50 truncate">{profile?.about || 'Hey there! I am using Wave Messenger.'}</p>
                </div>
              </div>

              <div className="space-y-2">
                <MenuRailItem icon={<User className="w-5 h-5"/>} title={t('account.editProfile')} onClick={() => setSettingsView('edit_profile')} active={settingsView === 'edit_profile'} />
                <MenuRailItem icon={<Shield className="w-5 h-5"/>} title={t('account.privacy')} onClick={() => setSettingsView('privacy')} active={settingsView === 'privacy'} />
                <MenuRailItem icon={<Bell className="w-5 h-5"/>} title={t('account.notifications')} onClick={() => setSettingsView('notifications')} active={settingsView === 'notifications'} />
                <MenuRailItem icon={<Globe className="w-5 h-5"/>} title={t('account.language')} onClick={() => setSettingsView('language')} active={settingsView === 'language'} />
                <MenuRailItem icon={<QrCode className="w-5 h-5"/>} title={t('account.qrCode')} onClick={() => setSettingsView('qr')} active={settingsView === 'qr'} />
                
                <div className="pt-4 mt-4 border-t border-content2/5">
                  <MenuRailItem 
                    icon={isDarkMode ? <Sun className="w-5 h-5"/> : <Moon className="w-5 h-5" />} 
                    title={isDarkMode ? (t('account.lightMode') || 'Light Mode') : (t('account.darkMode') || 'Dark Mode')} 
                    onClick={toggleTheme} 
                  />
                </div>

                <div className="pt-4 mt-4 border-t border-content2/5 md:hidden">
                  <MenuRailItem icon={<LogOut className="w-5 h-5"/>} title={t('account.logOut')} onClick={handleLogout} isDanger />
                </div>
                <div className="pt-4 mt-4 border-t border-content2/5 hidden md:block">
                  <MenuRailItem icon={<LogOut className="w-5 h-5"/>} title={t('account.logOut')} onClick={handleLogout} isDanger />
                </div>
              </div>
           </div>
        )}
      </aside>
      
      {/* Main Right Window (Chat / Settings) */}
      <main className={`flex-1 min-w-0 min-h-0 flex-col bg-app relative outline-none border-l border-content2/5 ${isChatActive ? 'flex' : isSettingsDetailActive ? 'flex' : 'hidden md:flex items-center justify-center'}`}>
        {isChatActive ? (
           <ChatRoom />
        ) : activeTab === 'settings' && (settingsView !== 'menu' || window.innerWidth >= 768) ? (
          <div className="w-full h-full flex flex-col overflow-hidden">
            {settingsView === 'profile' && <ProfileDashboard onBack={handleSettingsBack} />}
            {settingsView === 'menu' && window.innerWidth >= 768 && <ProfileDashboard />}
            {settingsView === 'edit_profile' && <ProfileSettings onBack={handleSettingsBack} />}
            {settingsView === 'privacy' && <PrivacySettings onBack={handleSettingsBack} />}
            {settingsView === 'notifications' && <NotificationsSettings onBack={handleSettingsBack} />}
            {settingsView === 'language' && <LanguageSettings onBack={handleSettingsBack} />}
            {settingsView === 'qr' && (
              <div className="flex flex-col h-full bg-app text-content1 w-full">
                <header className="flex h-[72px] shrink-0 items-center px-4 lg:px-8 border-b border-content2/5 bg-app/80 backdrop-blur-md sticky top-0 z-10">
                  <button onClick={handleSettingsBack} className="p-2 -ml-2 mr-2 md:hidden text-content2/40 hover:text-content2 transition-colors">
                    <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" /></svg>
                  </button>
                  <h1 className="text-lg md:text-2xl font-semibold text-content2 font-serif tracking-wide">{t('account.qrCode')}</h1>
                </header>
                <div className="flex-1 overflow-y-auto flex items-center justify-center p-6 mt-6 md:mt-0 w-full">
                   <ProfileQR />
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="text-center text-content2/40 shadow-inner rounded-xl p-8 bg-surface2/50 m-auto">
            {activeTab === 'calls' ? (
              <Phone className="w-12 h-12 mx-auto mb-4 text-indigo-500 opacity-50" />
            ) : activeTab === 'contacts' ? (
              <Users className="w-12 h-12 mx-auto mb-4 text-indigo-500 opacity-50" />
            ) : (
              <MessageSquare className="w-12 h-12 mx-auto mb-4 text-indigo-500 opacity-50" />
            )}
            <p className="text-sm font-medium tracking-wide">
              {activeTab === 'calls' ? t('nav.selectCall', 'Select a call history to view or call back') : 
               activeTab === 'contacts' ? t('nav.selectContact', 'Select a contact to view details') : 
               t('nav.selectChat')}
            </p>
          </div>
        )}
      </main>

      {/* Mobile Bottom Navigation - Hidden if detail view is active on mobile */}
      <nav className={`flex min-h-16 pb-[calc(0.5rem+env(safe-area-inset-bottom))] pt-2 shrink-0 items-center justify-around border-t border-content2/5 bg-root px-2 md:hidden ${isMobileDetailView ? 'hidden' : ''}`}>
        <NavTab icon={<MessageSquare/>} label={t('nav.chats')} active={activeTab === 'chats'} onClick={() => setActiveTab('chats')} />
        <NavTab icon={<Phone/>} label={t('nav.calls')} active={activeTab === 'calls'} onClick={() => setActiveTab('calls')} />
        <NavTab icon={<Users/>} label={t('nav.contacts')} active={activeTab === 'contacts'} onClick={() => setActiveTab('contacts')} />
        <NavTab icon={<Settings/>} label={t('nav.settings')} active={activeTab === 'settings'} onClick={() => setActiveTab('settings')} />
      </nav>
    </div>
  );
}

function NavItem({ icon, active, onClick }: { icon: React.ReactNode; active?: boolean; onClick: () => void }) {
  return (
    <div 
      onClick={onClick}
      className={`flex p-3 cursor-pointer items-center justify-center rounded-xl transition-colors ${
        active 
          ? 'bg-content2/5 text-indigo-500 dark:text-indigo-600 dark:dark:text-indigo-400' 
          : 'text-content2/40 hover:text-content2 hover:bg-content2/5'
      }`}
    >
      <div className={`[&>svg]:h-6 [&>svg]:w-6`}>{icon}</div>
    </div>
  );
}

function NavTab({ icon, label, active, onClick }: { icon: React.ReactNode; label: string; active?: boolean; onClick: () => void }) {
  return (
    <div 
      onClick={onClick}
      className={`flex flex-col items-center justify-center w-full h-full space-y-1 transition-colors ${
        active ? 'text-indigo-500 dark:text-indigo-600 dark:dark:text-indigo-400' : 'text-content2/40 hover:text-content2'
      }`}
    >
      <div className={`[&>svg]:h-6 [&>svg]:w-6`}>
        {icon}
      </div>
      <span className="text-[10px] font-medium">{label}</span>
    </div>
  );
}

function MenuRailItem({ icon, title, active, onClick, isDanger }: any) {
  return (
    <div 
      onClick={onClick}
      className={`flex items-center space-x-3 p-3 rounded-xl cursor-pointer transition-colors ${active ? 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-600 dark:dark:text-indigo-400 font-medium' : isDanger ? 'text-red-500 dark:text-red-500 dark:dark:text-red-400 hover:bg-red-500/10' : 'text-content2/60 hover:bg-content2/5 hover:text-content2'}`}
    >
      {icon && <div className="text-current opacity-80">{icon}</div>}
      <span className="flex-1 text-sm">{title}</span>
      <ChevronRight className={`w-4 h-4 opacity-50 ${active ? 'text-indigo-600 dark:text-indigo-600 dark:dark:text-indigo-400' : isDanger ? 'text-red-500 dark:text-red-500 dark:dark:text-red-400' : 'text-content2/30'}`} />
    </div>
  );
}
