import React, { useEffect, useState } from 'react';
import { collection, query, or, where, orderBy, onSnapshot, getDocs, doc, getDoc } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useAuthStore } from '../../store/authStore';
import { Phone, Video, PhoneIncoming, PhoneOutgoing, PhoneMissed, Clock } from 'lucide-react';
import { formatTime } from '../../lib/utils';
import { format } from 'date-fns';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { getOrCreateDirectChat } from '../../utils/chatUtils';
import toast from 'react-hot-toast';

export default function CallHistory() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user, profile } = useAuthStore();
  const [calls, setCalls] = useState<any[]>([]);
  const [usersCache, setUsersCache] = useState<Record<string, any>>({});
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'incoming' | 'outgoing' | 'missed' | 'answered' | 'declined'>('all');
  const [currentTime, setCurrentTime] = useState<number>(Date.now());

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const formatDuration = (s: number) => {
    if (s < 0) return '00:00';
    const hrs = Math.floor(s / 3600);
    const mins = Math.floor((s % 3600) / 60).toString().padStart(hrs > 0 ? 2 : 1, '0');
    const secs = (s % 60).toString().padStart(2, '0');
    if (hrs > 0) return `${hrs}:${mins}:${secs}`;
    return `${mins}:${secs}`;
  };

  useEffect(() => {
    if (!user) return;

    // Use Firestore "or" to get calls where user is caller or receiver
    const callsRef = collection(db, 'calls');
    const q = query(
      callsRef,
      or(
        where('callerId', '==', user.uid),
        where('receiverId', '==', user.uid)
      )
    );

    const unsubscribe = onSnapshot(q, async (snapshot) => {
      const callData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      
      // Sort locally to prevent requiring a composite index in Firestore for the 'or' operator
      callData.sort((a: any, b: any) => {
        const timeA = a.createdAt?.toMillis() || 0;
        const timeB = b.createdAt?.toMillis() || 0;
        return timeB - timeA;
      });

      setCalls(callData);

      // Fetch user details for the OTHER participants
      const uidsToFetch = new Set<string>();
      callData.forEach((c: any) => {
        const otherId = c.callerId === user.uid ? c.receiverId : c.callerId;
         if (!usersCache[otherId]) {
           uidsToFetch.add(otherId);
         }
      });

      if (uidsToFetch.size > 0) {
        const newCache = { ...usersCache };
        await Promise.all(Array.from(uidsToFetch).map(async (uid) => {
          try {
             const userSnap = await getDoc(doc(db, 'users', uid));
             if (userSnap.exists()) {
               newCache[uid] = userSnap.data();
             }
          } catch(e) {}
        }));
        setUsersCache(newCache);
      }
      setLoading(false);
    }, (error) => {
      console.error("Error fetching call history:", error);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [user]);

  const filteredCalls = calls.filter(call => {
    const isOutgoing = call.callerId === user?.uid;
    const isMissed = call.status === 'rejected' || call.status === 'missed' || (!isOutgoing && call.status === 'ringing');
    
    if (filter === 'all') return true;
    if (filter === 'incoming') return !isOutgoing;
    if (filter === 'outgoing') return isOutgoing;
    if (filter === 'missed') return isMissed;
    if (filter === 'answered') return call.status === 'connected' || call.status === 'ended';
    if (filter === 'declined') return call.status === 'rejected';
    return true;
  });

  const handleCallAgain = async (otherUserId: string, isVideo: boolean) => {
    if (!user) return;
    try {
      const chatId = await getOrCreateDirectChat(user.uid, otherUserId);
      navigate(`/chat/${chatId}`, { state: { autoCall: isVideo ? 'video' : 'audio' } });
    } catch (e: any) {
      toast.error('Failed to initiate call: ' + (e.message || String(e)));
    }
  };

  if (loading) {
     return (
       <div className="flex-1 w-full h-full flex items-center justify-center">
         <span className="text-content2/40 text-sm">Loading calls...</span>
       </div>
     );
  }

  return (
    <div className="flex-1 w-full h-full flex flex-col bg-transparent">
      <div className="p-4 pt-[calc(1rem+env(safe-area-inset-top))] md:p-6 md:pt-6 pb-2 md:pb-4 sticky top-0 bg-surface2 border-b border-content2/5 z-10 space-y-4">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-serif font-semibold text-content2 tracking-wide">{t('calls.title')}</h1>
          <div 
            onClick={() => navigate('/app/settings')} 
            className="md:hidden ml-2 flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-gradient-to-br from-indigo-500/20 to-violet-500/20 text-indigo-600 dark:text-indigo-400 border border-content2/10 text-sm font-bold shadow-sm transition-opacity hover:opacity-80 overflow-hidden"
          >
            {profile?.avatarUrl ? (
              <img src={profile.avatarUrl} alt="Avatar" className="w-full h-full object-cover" />
            ) : (
              profile?.displayName?.charAt(0).toUpperCase() || user?.email?.charAt(0).toUpperCase() || 'U'
            )}
          </div>
        </div>
        <div className="flex space-x-2 overflow-x-auto pb-2 scrollbar-hide">
          {(['all', 'incoming', 'outgoing', 'missed', 'answered', 'declined'] as const).map(f => {
             const keyMap: Record<string, string> = {
               all: t('calls.all'),
               incoming: t('calls.incoming'),
               outgoing: t('calls.outgoing'),
               missed: t('calls.missedTab'),
               answered: t('calls.answered', 'Answered'),
               declined: t('calls.declined', 'Declined')
             };
             return (
               <button 
                 key={f}
                 onClick={() => setFilter(f)}
                 className={`px-4 py-1.5 rounded-full text-xs font-medium transition-colors whitespace-nowrap ${
                   filter === f 
                    ? 'bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 border border-indigo-500/30' 
                    : 'bg-content2/5 text-content2/50 hover:bg-content2/10 hover:text-content2 border border-transparent'
                 }`}
               >
                 {keyMap[f]}
               </button>
             );
          })}
        </div>
      </div>
      
      <div className="flex-1 overflow-y-auto p-4 space-y-2">
        {filteredCalls.length === 0 ? (
          <div className="flex flex-col items-center justify-center text-center text-content2/40 h-64">
            <Phone className="w-12 h-12 mb-4 opacity-20" />
            <h2 className="text-lg font-medium text-content2 mb-2">{t('calls.noCalls')}</h2>
            <p className="text-sm">{t('calls.noCallsDesc')}</p>
          </div>
        ) : (
          filteredCalls.map((call) => {
            const isOutgoing = call.callerId === user?.uid;
            const otherUserId = isOutgoing ? call.receiverId : call.callerId;
            const otherUser = usersCache[otherUserId];
          const isVideo = call.isVideoCall;
          
          let statusColor = "text-emerald-600 dark:text-emerald-400";
          let StatusIcon = isOutgoing ? PhoneOutgoing : PhoneIncoming;
          let statusText = isOutgoing ? t('calls.outgoing') : t('calls.incoming');

          if (call.status === 'rejected' || call.status === 'missed' || (!isOutgoing && call.status === 'ringing')) {
             statusColor = "text-red-500 dark:text-red-400";
             StatusIcon = PhoneMissed;
             statusText = t('calls.missed');
          }

          if (isOutgoing && call.status === 'ringing') {
             statusText = t('calls.canceled');
             statusColor = "text-content2/40";
          }

          if (call.reason) {
             statusText += ` - ${call.reason}`;
          } else if (call.status && call.status !== 'ringing' && call.status !== 'connected' && call.status !== 'ended' && call.status !== 'missed' && call.status !== 'rejected') {
             statusText += ` - ${call.status}`;
          }

          return (
            <div key={call.id} onClick={() => handleCallAgain(otherUserId, isVideo)} className="flex items-center p-3 sm:p-4 bg-surface4 rounded-2xl border border-content2/5 shadow-sm hover:bg-content2/5 transition-colors cursor-pointer group">
              <div className="w-12 h-12 rounded-full relative flex-shrink-0 bg-indigo-500/10 flex items-center justify-center overflow-hidden border border-indigo-500/20">
                {otherUser?.avatarUrl ? (
                   <img src={otherUser.avatarUrl} alt="Avatar" className="w-full h-full object-cover" />
                ) : (
                   <span className="text-indigo-600 dark:text-indigo-400 font-bold text-sm">
                     {otherUser?.displayName?.substring(0, 2).toUpperCase() || '?'}
                   </span>
                )}
              </div>

              <div className="flex-1 min-w-0 ml-4">
                <h3 className="text-sm font-semibold text-content2 truncate group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                  {otherUser?.displayName || 'Unknown User'}
                </h3>
                <div className="flex items-center space-x-1.5 mt-0.5">
                  <StatusIcon className={`w-3.5 h-3.5 ${statusColor}`} />
                  <span className="text-xs text-content2/50">{statusText}</span>
                </div>
              </div>

              <div className="flex flex-col items-end pl-2">
                <div className="flex items-center space-x-2 mb-1">
                  {call.startedAt && (
                    <span className={`text-xs flex items-center space-x-1 ${call.status === 'connected' ? 'text-emerald-600 dark:text-emerald-400 font-medium animate-pulse' : 'text-content2/40'}`}>
                      <Clock className="w-3 h-3" />
                      <span>
                        {formatDuration(
                          Math.max(0, 
                            Math.floor(
                              (call.endedAt ? call.endedAt.toMillis() : (call.status === 'connected' ? currentTime : call.startedAt.toMillis())) - call.startedAt.toMillis()
                            ) / 1000
                          )
                        )}
                      </span>
                    </span>
                  )}
                  <span className="text-xs text-content2/40">
                    {call.createdAt ? format(call.createdAt.toDate(), "MMM d, h:mm a") : ''}
                  </span>
                </div>
                {isVideo ? (
                  <Video className="w-4 h-4 text-content2/60 group-hover:text-content2 transition-colors" />
                ) : (
                  <Phone className="w-4 h-4 text-content2/60 group-hover:text-content2 transition-colors" />
                )}
              </div>
            </div>
          );
        }))}
      </div>
    </div>
  );
}
