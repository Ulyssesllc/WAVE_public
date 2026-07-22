import React, { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Video as VideoIcon, VideoOff, PhoneOff, PhoneIncoming, User as UserIcon } from 'lucide-react';
import { useWebRTC } from '../../hooks/useWebRTC';
import { useAuthStore } from '../../store/authStore';
import { useTranslation } from 'react-i18next';

interface CallOverlayProps {
  incomingCall?: { id: string; callerId: string; isVideoCall: boolean } | null;
  onReject: () => void;
  rtcLayer: ReturnType<typeof useWebRTC>;
  otherUserName: string;
}

export default function CallOverlay({ incomingCall, onReject, rtcLayer, otherUserName }: CallOverlayProps) {
  const { t } = useTranslation();
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);

  const { callStatus, localStream, remoteStream, isAudioEnabled, isVideoEnabled, joinCall, endCall, rejectCall, toggleMedia, setupMedia } = rtcLayer;

  const [remoteAudioMuted, setRemoteAudioMuted] = useState(false);
  const [remoteVideoOff, setRemoteVideoOff] = useState(false);

  useEffect(() => {
    if (localVideoRef.current && localStream) {
      localVideoRef.current.srcObject = localStream;
    }
    if (remoteVideoRef.current && remoteStream) {
      remoteVideoRef.current.srcObject = remoteStream;
    }
  }, [localStream, remoteStream, isVideoEnabled]);

  useEffect(() => {
    if (!remoteStream) {
      setRemoteAudioMuted(false);
      setRemoteVideoOff(false);
      return;
    }

    const updateRemoteStatus = () => {
      const audioTrack = remoteStream.getAudioTracks()[0];
      const videoTrack = remoteStream.getVideoTracks()[0];
      
      if (audioTrack) {
        setRemoteAudioMuted(!audioTrack.enabled || audioTrack.muted);
        audioTrack.onmute = () => setRemoteAudioMuted(true);
        audioTrack.onunmute = () => setRemoteAudioMuted(false);
      }
      
      if (videoTrack) {
        setRemoteVideoOff(!videoTrack.enabled || videoTrack.muted);
        videoTrack.onmute = () => setRemoteVideoOff(true);
        videoTrack.onunmute = () => setRemoteVideoOff(false);
      }
    };

    updateRemoteStatus();
    remoteStream.onaddtrack = updateRemoteStatus;
    remoteStream.onremovetrack = updateRemoteStatus;
  }, [remoteStream]);

  // Handle answering an incoming call
  const handleAnswer = async () => {
    if (!incomingCall) return;
    try {
      await setupMedia(incomingCall.isVideoCall, true);
      await joinCall(incomingCall.id);
    } catch (e) {
      console.error(e);
      onReject();
    }
  };

  const handleDecline = () => {
    if (incomingCall) {
      rejectCall(incomingCall.id, 'Busy signal');
    }
    onReject();
  };

  const [duration, setDuration] = useState(0);

  useEffect(() => {
    let interval: any;
    if (callStatus === 'connected') {
      interval = setInterval(() => {
        setDuration(prev => prev + 1);
      }, 1000);
    } else {
      setDuration(0);
    }
    return () => clearInterval(interval);
  }, [callStatus]);

  if (!incomingCall && callStatus === 'idle') return null;

  const formatDuration = (s: number) => {
    const mins = Math.floor(s / 60).toString().padStart(2, '0');
    const secs = (s % 60).toString().padStart(2, '0');
    return `${mins}:${secs}`;
  };

  // Render Incoming Call Screen
  if (incomingCall && callStatus === 'idle') {
    return (
      <div className="absolute inset-0 z-[60] bg-app/95 backdrop-blur-xl flex flex-col items-center justify-center isolate">
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
           <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-indigo-500/20 rounded-full blur-[100px] animate-pulse"></div>
        </div>
        
        <div className="w-28 h-28 bg-indigo-600/20 text-indigo-600 dark:text-indigo-400 rounded-full flex items-center justify-center text-4xl font-bold mb-8 animate-[pulse_1.5s_ease-in-out_infinite] ring-4 ring-indigo-500/30 ring-offset-8 ring-offset-transparent relative z-10">
          {otherUserName.substring(0, 2).toUpperCase()}
        </div>
        <h2 className="text-4xl font-serif text-content2 mb-3 tracking-wide">{otherUserName}</h2>
        <p className="text-indigo-500 dark:text-indigo-300 font-medium uppercase tracking-[0.2em] text-sm mb-16 flex items-center space-x-2">
          {incomingCall.isVideoCall ? <VideoIcon className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          <span>{t('callOverlay.incomingCall', { type: incomingCall.isVideoCall ? t('callOverlay.video') : t('callOverlay.voice') })}</span>
        </p>
        
        <div className="flex items-center space-x-16 mt-4 relative z-10">
          <div className="flex flex-col items-center space-y-3">
            <button 
              onClick={handleDecline}
              className="w-16 h-16 bg-red-500 hover:bg-red-600 text-white rounded-full flex items-center justify-center transition-all shadow-[0_0_30px_rgba(239,68,68,0.3)] transform hover:scale-105"
            >
              <PhoneOff className="w-7 h-7" />
            </button>
            <span className="text-xs font-medium text-content2/50 uppercase tracking-wider">Decline</span>
          </div>
          
          <div className="flex flex-col items-center space-y-3">
            <button 
              onClick={handleAnswer}
              className="w-16 h-16 bg-emerald-500 hover:bg-emerald-600 text-white rounded-full flex items-center justify-center transition-all shadow-[0_0_30px_rgba(16,185,129,0.3)] transform hover:scale-105 animate-[bounce_2s_infinite]"
            >
              <PhoneIncoming className="w-7 h-7" />
            </button>
            <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400 uppercase tracking-wider">Accept</span>
          </div>
        </div>
      </div>
    );
  }

  // Render Active Call / Dialing Screen (Floating PiP)
  const isAudioCallOnly = (!remoteStream || remoteStream.getVideoTracks().length === 0) && (!localStream || localStream.getVideoTracks().length === 0);

  return (
    <div className={`absolute top-20 right-4 sm:top-24 sm:right-6 bg-surface2 rounded-2xl shadow-[0_30px_60px_rgba(0,0,0,0.6)] border border-content2/10 z-[60] flex flex-col overflow-hidden transition-all duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] ${isAudioCallOnly ? 'w-72' : 'w-64 md:w-80'}`}>
      
      {/* Media View Area */}
      <div className={`relative w-full ${isAudioCallOnly ? 'h-40 bg-gradient-to-b from-surface4 to-surface2' : 'h-48 md:h-64 bg-black'} flex items-center justify-center`}>
        {callStatus === 'ringing' ? (
          <div className="text-center flex flex-col items-center z-10 mt-4">
            <div className={`w-20 h-20 bg-indigo-600/20 text-indigo-600 dark:text-indigo-400 rounded-full flex items-center justify-center text-2xl font-bold mb-4 animate-[pulse_2s_ease-in-out_infinite] ring-2 ring-indigo-500/40 ring-offset-4 ring-offset-transparent`}>
              {otherUserName.substring(0, 2).toUpperCase()}
            </div>
            <p className="text-indigo-600/80 dark:text-indigo-400/80 uppercase tracking-widest text-xs font-semibold animate-pulse">{t('callOverlay.calling')}</p>
          </div>
        ) : (
          <>
            <video 
              ref={remoteVideoRef} 
              autoPlay 
              playsInline 
              className={`w-full h-full object-cover absolute inset-0 ${remoteVideoOff ? 'opacity-0' : 'opacity-100'} transition-opacity duration-500`}
            />
            {/* Audio-only or Video-Off fallback */}
            {(isAudioCallOnly || remoteVideoOff) && (
               <div className="absolute inset-0 flex flex-col items-center justify-center z-10 bg-surface2/80 backdrop-blur-sm">
                  <div className="w-20 h-20 bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 border border-indigo-500/30 rounded-full flex items-center justify-center text-2xl font-bold mb-4 shadow-lg">
                    {otherUserName.substring(0, 2).toUpperCase()}
                  </div>
                  {remoteAudioMuted && (
                    <div className="flex items-center space-x-1.5 text-xs text-red-500/80 dark:text-red-400/80 font-medium px-3 py-1 bg-red-500/10 rounded-full mt-2">
                       <MicOff className="w-3.5 h-3.5" />
                       <span>{t('callOverlay.muted')}</span>
                    </div>
                  )}
               </div>
            )}
          </>
        )}

        {/* Local Video Picture-in-Picture */}
        {!isAudioCallOnly && (
          <div className={`absolute bottom-3 right-3 w-16 h-24 md:w-24 md:h-32 bg-surface2 rounded-xl overflow-hidden shadow-xl border border-content2/20 z-20 transition-all duration-300`}>
            <video 
              ref={localVideoRef} 
              autoPlay 
              playsInline 
              muted 
              className={`w-full h-full object-cover -scale-x-100 ${!isVideoEnabled ? 'opacity-0' : 'opacity-100'} transition-opacity`} 
            />
            {!isVideoEnabled && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-surface2/90">
                 <VideoOff className="w-6 h-6 text-content2/50 mb-1" />
                 <span className="text-[9px] text-content2/50 font-medium uppercase tracking-wider">{t('callOverlay.cameraOff')}</span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Call Controls Box */}
      <div className="p-5 bg-gradient-to-t from-surface1 to-surface3 border-t border-content2/5 flex flex-col relative z-20">
        <div className={`flex items-center ${isAudioCallOnly ? 'justify-center flex-col text-center space-y-1 mb-5' : 'justify-between mb-4'} pl-1 pr-2`}>
           <div className={`flex items-center space-x-2 ${isAudioCallOnly ? 'max-w-full' : 'max-w-[65%]'}`}>
              <div className="w-2 h-2 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)] animate-pulse" />
              <span className="text-sm md:text-base font-semibold text-content2 truncate drop-shadow-sm">{otherUserName}</span>
           </div>
           {callStatus === 'connected' && (
              <span className={`text-xs md:text-sm text-emerald-600 dark:text-emerald-400 font-mono font-medium ${isAudioCallOnly ? 'bg-emerald-500/10 px-3 py-1 rounded-full' : 'bg-transparent'}`}>
                {formatDuration(duration)}
              </span>
           )}
        </div>

        <div className="flex items-center justify-center space-x-5">
          <button 
            onClick={() => toggleMedia('audio')}
            className={`p-3.5 md:p-4 rounded-full transition-all group relative border ${isAudioEnabled ? 'bg-surface6 border-transparent text-content2 hover:bg-surface8' : 'bg-red-500/10 border-red-500/30 text-red-500 hover:bg-red-500/20'}`}
          >
            {isAudioEnabled ? <Mic className="w-5 h-5 md:w-6 md:h-6" /> : <MicOff className="w-5 h-5 md:w-6 md:h-6" />}
            {!isAudioEnabled && <span className="absolute top-0 right-0 w-3 h-3 bg-red-500 rounded-full border-[2.5px] border-surface3" />}
          </button>
          
          <button 
            onClick={() => endCall(callStatus === 'ringing' || callStatus === 'idle' ? 'Canceled' : 'User hung up')}
            className="p-4 md:p-5 bg-red-500 hover:bg-red-600 border border-red-400/20 text-white rounded-full shadow-[0_8px_20px_rgba(239,68,68,0.25)] transition-all transform hover:scale-105"
          >
            <PhoneOff className="w-6 h-6 md:w-7 md:h-7" />
          </button>
          
          <button 
            onClick={() => toggleMedia('video')}
            className={`p-3.5 md:p-4 rounded-full transition-all group relative border ${isVideoEnabled ? 'bg-surface6 border-transparent text-content2 hover:bg-surface8' : 'bg-red-500/10 border-red-500/30 text-red-500 hover:bg-red-500/20'}`}
          >
            {isVideoEnabled ? <VideoIcon className="w-5 h-5 md:w-6 md:h-6" /> : <VideoOff className="w-5 h-5 md:w-6 md:h-6" />}
            {!isVideoEnabled && <span className="absolute top-0 right-0 w-3 h-3 bg-red-500 rounded-full border-[2.5px] border-surface3" />}
          </button>
        </div>
      </div>

    </div>
  );
}
