import React, { useState, useRef, useEffect } from 'react';
import { Send, Smile, Paperclip, Mic, X, Square, Image as ImageIcon, File as FileIcon, Reply, Edit2, Check, AtSign } from 'lucide-react';
import EmojiPicker, { Theme, EmojiClickData } from 'emoji-picker-react';
import { useTranslation } from 'react-i18next';
import { useThemeStore } from '../../store/themeStore';

interface ChatInputProps {
  onSendMessage: (text: string, media?: File[], mediaType?: 'image' | 'audio' | 'document') => void;
  replyToContext?: { id: string; text: string } | null;
  editContext?: { id: string; text: string } | null;
  onCancelAction?: () => void;
  onTyping?: () => void;
  participants?: { [uid: string]: { name: string, avatarUrl?: string } };
}

export default function ChatInput({ onSendMessage, replyToContext, editContext, onCancelAction, onTyping, participants }: ChatInputProps) {
  const { t } = useTranslation();
  const [text, setText] = useState('');
  const [showEmoji, setShowEmoji] = useState(false);
  const [showAttachMenu, setShowAttachMenu] = useState(false);
  const [recordingState, setRecordingState] = useState<'idle' | 'recording' | 'preview'>('idle');
  const [recordingDuration, setRecordingDuration] = useState(0);
  const [recordedFile, setRecordedFile] = useState<File | null>(null);
  const { isDarkMode } = useThemeStore();
  
  const [tagMenuOpen, setTagMenuOpen] = useState(false);
  const [tagSearchQuery, setTagSearchQuery] = useState('');
  const [cursorPosition, setCursorPosition] = useState(0);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const audioPreviewRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    if (editContext) {
      setText(editContext.text);
      if (textareaRef.current) textareaRef.current.focus();
    } else {
      setText(''); // clear text if not editing anymore
    }
  }, [editContext]);

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 128)}px`;
    }
  }, [text]);

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;
      audioChunksRef.current = [];

      recorder.ondataavailable = (e) => audioChunksRef.current.push(e.data);
      recorder.onstop = () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        const file = new File([audioBlob], 'voicenote.webm', { type: 'audio/webm' });
        setRecordedFile(file);
      };

      recorder.start();
      setRecordingState('recording');
      setRecordingDuration(0);
      
      timerRef.current = window.setInterval(() => {
        setRecordingDuration(prev => prev + 1);
      }, 1000);
      
    } catch (err: any) {
      console.error("Failed to access media devices", err);
      // More descriptive error
      alert(`Microphone permission denied or not available. Please allow microphone access in your browser. Error: ${err?.message || 'Permission dismissed'}`);
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && recordingState === 'recording') {
      mediaRecorderRef.current.stop();
      mediaRecorderRef.current.stream.getTracks().forEach(t => t.stop());
      setRecordingState('preview');
      if (timerRef.current) clearInterval(timerRef.current);
    }
  };

  const cancelRecording = () => {
    if (mediaRecorderRef.current && recordingState === 'recording') {
      mediaRecorderRef.current.onstop = null; 
      mediaRecorderRef.current.stop();
      mediaRecorderRef.current.stream.getTracks().forEach(t => t.stop());
      setRecordingState('idle');
      setRecordedFile(null);
      if (timerRef.current) clearInterval(timerRef.current);
    }
  };

  const cancelPreview = () => {
    setRecordingState('idle');
    setRecordedFile(null);
  };

  const sendPreview = () => {
    if (recordedFile) {
      onSendMessage('', [recordedFile], 'audio');
      setRecordingState('idle');
      setRecordedFile(null);
    }
  };

  const handleEmojiSelect = (emojiData: EmojiClickData) => {
    setText((prev) => prev + emojiData.emoji);
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      const type = files[0].type.startsWith('image/') ? 'image' : 'document';
      onSendMessage(text, Array.from(files), type);
      setText(''); // clear text after sending media
      setShowAttachMenu(false);
      if (onCancelAction) onCancelAction();
    }
    // Reset file input value to allow selecting the same file again
    e.target.value = '';
  };

  const handleSendText = () => {
    if (text.trim()) {
      onSendMessage(text);
      setText('');
      setShowEmoji(false);
      if (onCancelAction) onCancelAction();
    }
  };

  const formatDuration = (secs: number) => {
    const m = Math.floor(secs / 60).toString().padStart(2, '0');
    const s = (secs % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  const filteredParticipants = participants 
    ? Object.entries(participants).filter(([uid, profile]) => 
        profile.name.toLowerCase().includes(tagSearchQuery.toLowerCase())
      )
    : [];

  const handleSelectTag = (userName: string) => {
    const textBeforeCursor = text.substring(0, cursorPosition);
    const textAfterCursor = text.substring(cursorPosition);
    const lastAtIdx = textBeforeCursor.lastIndexOf('@');
    
    const newText = text.substring(0, lastAtIdx) + `**@${userName}** ` + textAfterCursor;
    setText(newText);
    setTagMenuOpen(false);
    if (textareaRef.current) {
      textareaRef.current.focus();
    }
  };

  return (
    <div className="relative">
      {/* Context Banners for Editing / Replying */}
      {(replyToContext || editContext) && (
        <div className="max-w-4xl mx-auto flex items-center justify-between bg-surface2 border-t border-x border-content2/10 rounded-t-2xl px-4 py-2 -mb-2 pb-4 z-0">
          <div className="flex items-center space-x-3 truncate">
            {replyToContext ? <Reply className="w-4 h-4 text-indigo-600 dark:text-indigo-400" /> : <Edit2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />}
            <span className="text-[11px] uppercase tracking-wider text-content2/50 font-semibold truncate">
              {replyToContext ? t('chatInput.replyingTo') : t('chatInput.editingMessage')} • <span className="text-content2/80 lowercase normal-case">{replyToContext?.text || editContext?.text}</span>
            </span>
          </div>
          <button onClick={onCancelAction} className="p-1 text-content2/40 hover:text-content2 transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Emoji Picker Popover */}
      {showEmoji && (
        <div className="absolute bottom-full mb-4 left-0 z-50">
          <EmojiPicker 
            theme={isDarkMode ? Theme.DARK : Theme.LIGHT} 
            onEmojiClick={handleEmojiSelect}
            style={isDarkMode ? { backgroundColor: '#1c1c1f', borderColor: 'rgba(255,255,255,0.05)' } : undefined} 
          />
        </div>
      )}

      {/* Tag Menu Popover */}
      {tagMenuOpen && filteredParticipants.length > 0 && (
        <div className="absolute bottom-full left-0 mb-2 w-64 max-h-48 overflow-y-auto bg-surface2 border border-content2/10 rounded-xl shadow-xl z-50">
          {filteredParticipants.map(([uid, profile]) => (
            <div 
              key={uid} 
              className="flex items-center p-2 hover:bg-content2/5 cursor-pointer"
              onClick={() => handleSelectTag(profile.name)}
            >
              <div className="w-8 h-8 rounded-full bg-indigo-500/10 flex items-center justify-center text-indigo-500 font-bold overflow-hidden mr-3 flex-shrink-0">
                {profile.avatarUrl ? (
                  <img src={profile.avatarUrl} alt={profile.name} className="w-full h-full object-cover" />
                ) : (
                  profile.name.charAt(0).toUpperCase()
                )}
              </div>
              <span className="text-sm text-content2 truncate">{profile.name}</span>
            </div>
          ))}
        </div>
      )}

      <input type="file" multiple className="hidden" ref={fileInputRef} onChange={handleFileSelect} accept="image/*, .pdf, .doc, .docx, .txt" />

      <div className={`max-w-4xl mx-auto flex items-end bg-surface2 border border-content2/10 p-2 pl-4 z-10 relative ${(replyToContext || editContext) ? 'rounded-b-3xl rounded-tr-3xl' : 'rounded-3xl'}`}>
        
        {recordingState === 'recording' && (
          <div className="flex-1 flex items-center justify-between px-4 h-[44px]">
            <div className="flex items-center space-x-4 text-red-500 dark:text-red-400">
              <Mic className="w-5 h-5 animate-pulse" />
              <span className="font-mono">{formatDuration(recordingDuration)}</span>
              {/* Fake Waveform */}
              <div className="flex items-center space-x-1 h-6">
                {[1, 2, 3, 4, 5, 6, 7].map((i) => (
                  <div 
                    key={i} 
                    className="w-1 bg-red-400/80 rounded-full animate-bounce" 
                    style={{ 
                      height: `${Math.random() * 80 + 20}%`, 
                      animationDelay: `${i * 0.1}s`,
                      animationDuration: '0.5s'
                    }} 
                  />
                ))}
              </div>
            </div>
            <div className="flex items-center space-x-2">
              <button onClick={cancelRecording} className="p-2 text-content2/40 hover:text-content2 transition-colors">
                <X className="w-5 h-5" />
              </button>
              <button onClick={stopRecording} className="p-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl shadow-lg shadow-indigo-600/20">
                <Square className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {recordingState === 'preview' && (
          <div className="flex-1 flex items-center justify-between px-4 h-[44px]">
            <div className="flex items-center flex-1 mr-4">
              {recordedFile && (
                <audio 
                  controls 
                  src={URL.createObjectURL(recordedFile)} 
                  className="h-8 max-w-[200px]"
                />
              )}
            </div>
            <div className="flex items-center space-x-2">
              <button onClick={cancelPreview} className="p-2 text-content2/40 hover:text-content2 transition-colors">
                <X className="w-5 h-5" />
              </button>
              <button onClick={sendPreview} className="p-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl shadow-lg shadow-emerald-600/20">
                <Send className="w-5 h-5 ml-0.5" />
              </button>
            </div>
          </div>
        )}

        {recordingState === 'idle' && (
          <div className="flex-1 flex items-end">
            <button 
              onClick={() => { setShowEmoji(!showEmoji); setShowAttachMenu(false); }}
              className="p-2 mb-1 text-content2/40 hover:text-content2 transition-colors focus:outline-none"
            >
              <Smile className="w-6 h-6" />
            </button>
            <button 
              onClick={() => { fileInputRef.current?.click(); setShowAttachMenu(false); setShowEmoji(false); }}
              className="p-2 mb-1 text-content2/40 hover:text-content2 transition-colors focus:outline-none focus:ring-2 focus:ring-indigo-500 rounded-xl"
              title={t('chatInput.attach')}
            >
              <Paperclip className="w-5 h-5" />
            </button>

            <textarea
              ref={textareaRef}
              value={text}
              onChange={(e) => {
                const value = e.target.value;
                setText(value);
                if (value.trim().length > 0) {
                  onTyping?.();
                }

                // Tag detection logic
                const selectionStart = e.target.selectionStart;
                const textBeforeCursor = value.substring(0, selectionStart);
                const lastAtIdx = textBeforeCursor.lastIndexOf('@');
                
                if (lastAtIdx !== -1) {
                  const textAfterAt = textBeforeCursor.substring(lastAtIdx + 1);
                  // Ensure no spaces or newlines in the string after @ before cursor
                  if (!/\s/.test(textAfterAt)) {
                    setTagSearchQuery(textAfterAt);
                    setTagMenuOpen(true);
                    setCursorPosition(selectionStart);
                  } else {
                    setTagMenuOpen(false);
                  }
                } else {
                  setTagMenuOpen(false);
                }
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSendText();
                }
              }}
              placeholder={t('chatInput.placeholder')}
              className="flex-1 max-h-32 bg-transparent border-none focus:ring-0 text-sm text-content2 px-2 py-3 placeholder-content2/30 outline-none resize-none"
              rows={1}
              style={{ minHeight: '44px' }}
            />

            <div className="flex mb-1 items-center space-x-1 pl-2 border-l border-content2/5">
              {text.trim() || editContext ? (
                <button 
                  onClick={handleSendText}
                  className="bg-gradient-to-tr from-indigo-600 to-violet-500 text-content2 p-2.5 rounded-xl transition-all shadow-lg shadow-indigo-500/20 flex flex-shrink-0 hover:opacity-90"
                >
                  {editContext ? <Check className="w-5 h-5" /> : <Send className="w-5 h-5 ml-0.5" />}
                </button>
              ) : (
                <button 
                  onClick={startRecording}
                  className="bg-content2/5 text-content2/60 hover:text-content2 hover:bg-content2/10 p-2.5 rounded-xl transition-all flex flex-shrink-0"
                >
                  <Mic className="w-5 h-5" />
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
