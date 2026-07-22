import React from 'react';
import { ShieldAlert, UserPlus, Loader2 } from 'lucide-react';

interface SecureChatInputProps {
  isFriend: boolean;
  isLoadingStatus?: boolean;
  otherUserName: string;
  onSendFriendRequest: () => void;
  children: React.ReactNode;
}

export default function SecureChatInput({ 
  isFriend, 
  isLoadingStatus = false,
  otherUserName, 
  onSendFriendRequest, 
  children 
}: SecureChatInputProps) {
  
  // If connection status is loading, show a skeleton state
  if (isLoadingStatus) {
    return (
      <div className="w-full flex justify-center py-4 bg-surface2 border border-content2/5 rounded-3xl">
         <Loader2 className="w-5 h-5 text-indigo-500 animate-spin opacity-50" />
      </div>
    );
  }

  // If they are strictly friends, render the normal React Component (children)
  if (isFriend) {
    return <>{children}</>;
  }

  // Intercept Input logic and replace with Restricted Banner
  return (
    <div className="flex flex-col items-center justify-center p-6 bg-surface2 border border-red-500/10 rounded-3xl text-center shadow-2xl relative overflow-hidden isolate">
      {/* Background Glow */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[200px] h-full bg-red-500/5 blur-3xl -z-10 rounded-full pointer-events-none" />

      <div className="w-12 h-12 bg-red-500/10 rounded-full flex items-center justify-center mb-4 border border-red-500/20 shadow-inner">
        <ShieldAlert className="w-6 h-6 text-red-500 dark:text-red-400" />
      </div>
      
      <h3 className="text-content2 font-medium mb-1 font-serif text-lg">Connection Required</h3>
      <p className="text-sm text-content2/50 mb-6 max-w-sm">
        Wave Messenger enforces strict privacy limits. You must be friends with <span className="text-content2 font-medium">{otherUserName}</span> before sending direct messages.
      </p>
      
      <button 
        onClick={onSendFriendRequest} 
        className="px-6 py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-medium rounded-xl shadow-lg shadow-indigo-600/20 flex items-center space-x-2 transition-all transform hover:scale-105"
      >
        <UserPlus className="w-5 h-5" />
        <span>Send Friend Request</span>
      </button>
    </div>
  );
}
