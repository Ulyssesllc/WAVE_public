import { useState } from 'react';
import { Camera, ArrowLeft, Loader2, Users } from 'lucide-react';
import { useAuthStore } from '../../store/authStore';
import { useUserSearch } from '../../hooks/useUserSearch';
import { createGroupChat } from '../../utils/groupUtils';
import { uploadMedia } from '../../lib/storage';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';

export default function CreateGroup({ onBack }: { onBack: () => void }) {
  const { t } = useTranslation();
  const { user } = useAuthStore();
  const navigate = useNavigate();
  const { searchTerm, setSearchTerm, results, isSearching } = useUserSearch(300);

  const [groupName, setGroupName] = useState('');
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState('');
  
  const [selectedUsers, setSelectedUsers] = useState<any[]>([]);
  const [isCreating, setIsCreating] = useState(false);

  const toggleUserSelection = (u: any) => {
    if (selectedUsers.find(su => su.uid === u.uid)) {
      setSelectedUsers(selectedUsers.filter(su => su.uid !== u.uid));
    } else {
      setSelectedUsers([...selectedUsers, u]);
    }
  };

  const handleCreate = async () => {
    if (!user) return;
    if (!groupName.trim()) return toast.error(t('createGroup.nameRequired'));
    if (selectedUsers.length === 0) return toast.error(t('createGroup.selectOne'));

    try {
      setIsCreating(true);
      const toastId = toast.loading(t('createGroup.creating'));

      let groupAvatarUrl = '';
      if (avatarFile) {
        groupAvatarUrl = await uploadMedia(avatarFile, `groups/${Date.now()}`);
      }

      const memberUids = selectedUsers.map(su => su.uid);
      const chatId = await createGroupChat(user.uid, memberUids, groupName, groupAvatarUrl);

      toast.success(t('createGroup.created'), { id: toastId });
      navigate(`/chat/${chatId}`);
    } catch (error) {
      toast.error(t('createGroup.failed'));
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <div className="flex flex-col h-full bg-app text-content1 max-w-2xl mx-auto w-full">
      <header className="flex min-h-[72px] pt-[calc(0.5rem+env(safe-area-inset-top))] items-center px-4 lg:px-8 border-b border-content2/5 bg-app/80 backdrop-blur-md sticky top-0 z-10">
        <button onClick={onBack} className="p-2 -ml-2 text-content2/40 hover:text-content2 transition-colors">
          <ArrowLeft className="w-6 h-6" />
        </button>
        <h1 className="text-lg font-semibold ml-4 text-content2 font-serif">{t('createGroup.title')}</h1>
        
        <button 
          onClick={handleCreate}
          disabled={isCreating || !groupName.trim() || selectedUsers.length === 0}
          className="ml-auto px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium rounded-lg disabled:opacity-50 disabled:hover:bg-indigo-600 transition-all flex items-center space-x-2"
        >
          {isCreating && <Loader2 className="w-4 h-4 animate-spin" />}
          <span>{t('createGroup.create')}</span>
        </button>
      </header>

      <div className="flex-1 overflow-y-auto p-4 lg:p-8 pb-[calc(2rem+env(safe-area-inset-bottom))] space-y-8">
        
        {/* Info Section */}
        <div className="flex items-center space-x-6">
          <div className="relative group cursor-pointer" onClick={() => document.getElementById('groupAvatar')?.click()}>
            <div className="w-20 h-20 rounded-full bg-indigo-500/10 border border-indigo-500/20 overflow-hidden flex items-center justify-center">
              {avatarPreview ? (
                <img src={avatarPreview} alt="Avatar" className="w-full h-full object-cover" />
              ) : (
                <Camera className="w-8 h-8 text-indigo-600 dark:text-indigo-400 opacity-50" />
              )}
            </div>
            <input 
              id="groupAvatar"
              type="file" 
              className="hidden" 
              accept="image/*" 
              onChange={(e) => {
                if (e.target.files?.[0]) {
                  setAvatarFile(e.target.files[0]);
                  setAvatarPreview(URL.createObjectURL(e.target.files[0]));
                }
              }}
            />
          </div>

          <div className="flex-1">
            <input
              type="text"
              value={groupName}
              onChange={(e) => setGroupName(e.target.value)}
              className="w-full bg-transparent border-b border-content2/10 px-2 py-3 text-content2 text-xl placeholder-content2/30 focus:outline-none focus:border-indigo-500 transition-all font-serif"
              placeholder={t('createGroup.groupName')}
            />
          </div>
        </div>

        {/* Selected Members */}
        {selectedUsers.length > 0 && (
          <div className="space-y-4">
            <h3 className="text-xs font-medium text-content2/50 uppercase tracking-widest px-2">{t('createGroup.members')} ({selectedUsers.length + 1})</h3>
            <div className="flex flex-wrap gap-2">
              <div className="px-3 py-1.5 bg-indigo-500/10 border border-indigo-500/20 text-indigo-500 dark:text-indigo-300 rounded-full text-xs font-medium flex items-center">
                {t('createGroup.youAdmin')}
              </div>
              {selectedUsers.map(su => (
                <div key={su.uid} onClick={() => toggleUserSelection(su)} className="cursor-pointer px-3 py-1.5 bg-content2/5 border border-content2/10 text-content2/80 hover:bg-red-500/10 hover:text-red-500 dark:hover:text-red-400 hover:border-red-500/20 rounded-full text-xs font-medium flex items-center transition-all">
                  {su.displayName} <span className="ml-2 opacity-50">&times;</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Search Matrix */}
        <div className="space-y-4 pt-4 border-t border-content2/5">
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-surface4 border border-content2/5 rounded-xl px-4 py-3 test-sm text-content2 placeholder-content2/40 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            placeholder={t('createGroup.searchContacts')}
          />

          <div className="space-y-2">
            {isSearching && (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="w-6 h-6 text-indigo-500 animate-spin" />
              </div>
            )}

            {!isSearching && results.map((resultUser) => {
              // Ensure we don't list ourselves
              if (resultUser.uid === user?.uid) return null;
              const isSelected = selectedUsers.some(su => su.uid === resultUser.uid);

              return (
                <div 
                  key={resultUser.uid}
                  onClick={() => toggleUserSelection(resultUser)}
                  className={`flex items-center p-3 rounded-xl cursor-pointer transition-all ${isSelected ? 'bg-indigo-500/10 border border-indigo-500/20' : 'bg-transparent border border-transparent hover:bg-content2/5'}`}
                >
                  <div className="w-10 h-10 rounded-full bg-content2/5 flex items-center justify-center mr-4 overflow-hidden shadow-inner">
                    {resultUser.avatarUrl ? (
                      <img src={resultUser.avatarUrl} alt="Avatar" className="w-full h-full object-cover" />
                    ) : (
                      <Users className="w-5 h-5 text-content2/40" />
                    )}
                  </div>
                  <div className="flex-1">
                    <h4 className="text-sm font-semibold text-content2">{resultUser.displayName}</h4>
                    <p className="text-xs text-content2/40">{resultUser.email}</p>
                  </div>
                  <div className={`w-5 h-5 rounded-full border flex items-center justify-center ${isSelected ? 'bg-indigo-500 border-indigo-500 text-content2' : 'border-content2/20'}`}>
                    {isSelected && <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

      </div>
    </div>
  );
}
