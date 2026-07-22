import React, { useState, useEffect } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Copy, Share2, Check, RefreshCw, Loader2 } from 'lucide-react';
import { useAuthStore } from '../../store/authStore';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';

export default function ProfileQR() {
  const { t } = useTranslation();
  const { user, profile } = useAuthStore();
  const [copied, setCopied] = useState(false);
  const [inviteUrl, setInviteUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // Auto-generate or fetch the link on mount
  useEffect(() => {
    generateLink();
  }, []);

  const generateLink = async () => {
    if (!user) return;
    try {
      setLoading(true);
      
      // Generate a 16-character random hex string for the token using Web Crypto API
      const array = new Uint8Array(8);
      window.crypto.getRandomValues(array);
      const token = Array.from(array, byte => byte.toString(16).padStart(2, '0')).join('');
      
      const expiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000);
      
      // Write directly to Firestore instead of a missing backend
      const { doc, setDoc, serverTimestamp } = await import('firebase/firestore');
      const { db } = await import('../../lib/firebase');
      
      await setDoc(doc(db, 'invites', token), {
        tokenId: token,
        uid: user.uid,
        expiresAt: expiresAt,
        createdAt: serverTimestamp()
      });
      
      const url = `${window.location.origin}/invite/${token}`;
      setInviteUrl(url);
    } catch (error) {
      console.error(error);
      toast.error(t('profileQR.failedGenerate'));
      const fallbackUrl = `${window.location.origin}/invite/${user?.uid}`;
      setInviteUrl(fallbackUrl);
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = () => {
    if (!inviteUrl) return;
    navigator.clipboard.writeText(inviteUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleShare = async () => {
    if (!inviteUrl) return;
    if (navigator.share) {
      try {
        await navigator.share({
          title: t('profileQR.shareTitle'),
          text: t('profileQR.shareText'),
          url: inviteUrl,
        });
      } catch (err) {
        console.error("Share failed", err);
      }
    } else {
      handleCopy();
    }
  };

  return (
    <div className="flex flex-col items-center p-8 bg-surface2 border border-content2/5 shadow-2xl rounded-3xl max-w-sm mx-auto">
      
      <div className="w-16 h-16 bg-indigo-500/10 rounded-2xl flex items-center justify-center text-indigo-600 dark:text-indigo-400 font-bold text-xl border border-indigo-500/20 mb-6 overflow-hidden relative">
        {profile?.avatarUrl ? (
          <img src={profile.avatarUrl} alt="Avatar" className="w-full h-full object-cover" />
        ) : (
          profile?.displayName?.[0]?.toUpperCase() || 'W'
        )}
      </div>

      <h3 className="text-xl font-serif font-bold text-content2 mb-1">{t('profileQR.addMe')}</h3>
      <p className="text-xs text-content2/40 mb-8 uppercase tracking-widest text-center">
        {t('profileQR.scanInstruction')}
      </p>

      {/* QR Code Matrix */}
      <div className="p-4 bg-white rounded-2xl shadow-[0_0_40px_rgba(79,70,229,0.15)] transition-transform hover:scale-105 duration-300 relative min-h-[212px] min-w-[212px] flex items-center justify-center">
        {loading || !inviteUrl ? (
          <Loader2 className="w-10 h-10 text-indigo-500 animate-spin" />
        ) : (
          <QRCodeSVG 
            value={inviteUrl}
            size={180}
            bgColor={"#ffffff"}
            fgColor={"#0d0d0f"}
            level={"Q"} // high error correction
            imageSettings={profile?.avatarUrl ? {
              src: profile.avatarUrl, // Center logo
              x: undefined,
              y: undefined,
              height: 40,
              width: 40,
              excavate: true,
            } : undefined}
          />
        )}
      </div>

      {/* URL Link Block */}
      <div className="mt-8 w-full flex items-center bg-surface4 border border-content2/10 rounded-xl p-2 pl-4">
        <div className="flex-1 overflow-hidden">
          <p className="text-xs font-mono text-content2/50 truncate">
            {inviteUrl || t('profileQR.generating')}
          </p>
        </div>
        
        <div className="flex space-x-2 ml-2">
          <button 
            onClick={generateLink}
            disabled={loading}
            className="p-2.5 bg-content2/5 hover:bg-content2/10 text-content2 rounded-lg transition-colors tooltip group relative disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-indigo-600 dark:text-indigo-400' : ''}`} />
          </button>
          
          <button 
            onClick={handleCopy}
            disabled={!inviteUrl}
            className="p-2.5 bg-content2/5 hover:bg-content2/10 text-content2 rounded-lg transition-colors disabled:opacity-50"
          >
            {copied ? <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" /> : <Copy className="w-4 h-4" />}
          </button>
          
          <button 
            onClick={handleShare}
            disabled={!inviteUrl}
            className="p-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg shadow-lg shadow-indigo-600/20 transition-all font-medium disabled:opacity-50"
          >
            <Share2 className="w-4 h-4" />
          </button>
        </div>
      </div>
      
    </div>
  );
}
