import { useRef, useState, useEffect } from 'react';
import { doc, collection, setDoc, onSnapshot, addDoc, updateDoc, getDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';

const rtcConfig = {
  iceServers: [
    { urls: ['stun:stun1.l.google.com:19302', 'stun:stun2.l.google.com:19302'] }
  ],
  iceCandidatePoolSize: 10,
};

export function useWebRTC() {
  const pc = useRef<RTCPeerConnection | null>(null);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [callStatus, setCallStatus] = useState<'idle' | 'ringing' | 'connected' | 'ended'>('idle');
  const [isVideoEnabled, setIsVideoEnabled] = useState(true);
  const [isAudioEnabled, setIsAudioEnabled] = useState(true);
  
  const currentCallId = useRef<string | null>(null);
  const unsubscribeRefs = useRef<Array<() => void>>([]);

  const cleanup = () => {
    unsubscribeRefs.current.forEach(unsub => unsub());
    unsubscribeRefs.current = [];
    if (pc.current) {
      pc.current.close();
      pc.current = null;
    }
    if (localStream) {
      localStream.getTracks().forEach(track => track.stop());
    }
    setLocalStream(null);
    setRemoteStream(null);
    setCallStatus('ended');
    setTimeout(() => setCallStatus('idle'), 2000); // clear gracefully
    currentCallId.current = null;
  };

  const setupMedia = async (video = true, audio = true) => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video, audio });
      setLocalStream(stream);
      setIsVideoEnabled(video);
      setIsAudioEnabled(audio);
      return stream;
    } catch (err) {
      console.error("Failed to access media devices", err);
      throw err;
    }
  };

  const toggleMedia = async (type: 'video' | 'audio') => {
    if (localStream) {
      if (type === 'video') {
        const videoTrack = localStream.getVideoTracks()[0];
        if (videoTrack && videoTrack.enabled) {
          // Turn OFF video
          videoTrack.enabled = false;
          videoTrack.stop(); // Stops the camera hardware light
          
          if (pc.current) {
            const videoSender = pc.current.getSenders().find(s => s.track && s.track.kind === 'video' || s.track === videoTrack);
            if (videoSender) {
               videoSender.replaceTrack(null).catch(() => {});
            }
          }
          
          setIsVideoEnabled(false);
        } else {
          // Turn ON video
          try {
            const newStream = await navigator.mediaDevices.getUserMedia({ video: true });
            const newVideoTrack = newStream.getVideoTracks()[0];
            
            if (videoTrack) {
              localStream.removeTrack(videoTrack);
            }
            localStream.addTrack(newVideoTrack);
            
            if (pc.current) {
              const videoSender = pc.current.getSenders().find(s => s.track === null || (s.track && s.track.kind === 'video'));
              if (videoSender) {
                await videoSender.replaceTrack(newVideoTrack);
              } else {
                 pc.current.addTrack(newVideoTrack, localStream);
              }
            }
            setIsVideoEnabled(true);
          } catch (e) {
            console.error("Failed to re-enable video", e);
          }
        }
      } else {
        const audioTrack = localStream.getAudioTracks()[0];
        if (audioTrack) {
          audioTrack.enabled = !audioTrack.enabled;
          setIsAudioEnabled(audioTrack.enabled);
        }
      }
    }
  };

  const createCall = async (callerId: string, receiverId: string, isVideoCall: boolean = true) => {
    pc.current = new RTCPeerConnection(rtcConfig);
    const remoteMedia = new MediaStream();
    setRemoteStream(remoteMedia);

    if (localStream) {
      localStream.getTracks().forEach(track => pc.current?.addTrack(track, localStream));
    }

    pc.current.ontrack = (event) => {
      event.streams[0].getTracks().forEach((track) => remoteMedia.addTrack(track));
    };

    const callDoc = doc(collection(db, 'calls'));
    currentCallId.current = callDoc.id;
    const callerCandidates = collection(callDoc, 'callerCandidates');
    const receiverCandidates = collection(callDoc, 'receiverCandidates');

    const candidateBuffer: any[] = [];
    let isCallDocCreated = false;

    pc.current.onicecandidate = (event) => {
      if (event.candidate) {
        if (isCallDocCreated) {
          addDoc(callerCandidates, event.candidate.toJSON());
        } else {
          candidateBuffer.push(event.candidate.toJSON());
        }
      }
    };

    const offerDescription = await pc.current.createOffer();
    await pc.current.setLocalDescription(offerDescription);

    const callData = {
      id: callDoc.id,
      callerId,
      receiverId,
      isVideoCall,
      offer: { type: offerDescription.type, sdp: offerDescription.sdp },
      status: 'ringing',
      createdAt: serverTimestamp()
    };

    await setDoc(callDoc, callData);
    isCallDocCreated = true;
    
    // Flush buffered candidates
    for (const candidate of candidateBuffer) {
      addDoc(callerCandidates, candidate);
    }
    setCallStatus('ringing');

    const unsubCall = onSnapshot(callDoc, (snapshot) => {
      const data = snapshot.data();
      if (!data) return;
      
      if (data.status === 'ended' || data.status === 'rejected') {
        cleanup();
        return;
      }
      
      if (data.status === 'connected') {
        setCallStatus('connected');
      }

      if (!pc.current?.currentRemoteDescription && data?.answer) {
        const answerDescription = new RTCSessionDescription(data.answer);
        pc.current.setRemoteDescription(answerDescription);
      }
    });

    const unsubReceiverCandidates = onSnapshot(receiverCandidates, (snapshot) => {
      snapshot.docChanges().forEach((change) => {
        if (change.type === 'added') {
          const candidate = new RTCIceCandidate(change.doc.data());
          pc.current?.addIceCandidate(candidate).catch(() => {});
        }
      });
    });

    unsubscribeRefs.current.push(unsubCall, unsubReceiverCandidates);
    return callDoc.id;
  };

  const joinCall = async (callId: string) => {
    currentCallId.current = callId;
    pc.current = new RTCPeerConnection(rtcConfig);
    const remoteMedia = new MediaStream();
    setRemoteStream(remoteMedia);

    if (localStream) {
      localStream.getTracks().forEach(track => pc.current?.addTrack(track, localStream));
    }

    pc.current.ontrack = (event) => {
      event.streams[0].getTracks().forEach((track) => remoteMedia.addTrack(track));
    };

    const callDoc = doc(db, 'calls', callId);
    const callerCandidates = collection(callDoc, 'callerCandidates');
    const receiverCandidates = collection(callDoc, 'receiverCandidates');

    pc.current.onicecandidate = (event) => {
      if (event.candidate) {
        addDoc(receiverCandidates, event.candidate.toJSON());
      }
    };

    const callData = (await getDoc(callDoc)).data();
    if (!callData) return;

    const offerDescription = callData.offer;
    await pc.current.setRemoteDescription(new RTCSessionDescription(offerDescription));

    const answerDescription = await pc.current.createAnswer();
    await pc.current.setLocalDescription(answerDescription);

    await updateDoc(callDoc, {
      answer: { type: answerDescription.type, sdp: answerDescription.sdp },
      status: 'connected',
      startedAt: serverTimestamp()
    });
    setCallStatus('connected');

    const unsubCallerCandidates = onSnapshot(callerCandidates, (snapshot) => {
      snapshot.docChanges().forEach((change) => {
        if (change.type === 'added') {
          const candidate = new RTCIceCandidate(change.doc.data());
          pc.current?.addIceCandidate(candidate).catch(() => {});
        }
      });
    });
    
    const unsubCall = onSnapshot(callDoc, (snapshot) => {
      if (snapshot.data()?.status === 'ended') {
        cleanup();
      }
    });

    unsubscribeRefs.current.push(unsubCallerCandidates, unsubCall);
  };

  const endCall = async (reason: string = 'Call ended') => {
    if (currentCallId.current) {
      await updateDoc(doc(db, 'calls', currentCallId.current), {
        status: 'ended',
        reason,
        endedAt: serverTimestamp()
      }).catch(() => {});
    }
    cleanup();
  };
  
  const rejectCall = async (callId: string, reason: string = 'User hung up') => {
    await updateDoc(doc(db, 'calls', callId), {
      status: 'rejected',
      reason,
      endedAt: serverTimestamp()
    }).catch(() => {});
    setCallStatus('idle');
  };

  return { 
    setupMedia, 
    createCall, 
    joinCall, 
    endCall,
    rejectCall,
    toggleMedia,
    localStream, 
    remoteStream,
    callStatus,
    isVideoEnabled,
    isAudioEnabled
  };
}
