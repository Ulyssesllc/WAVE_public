import React from 'react';
import { createPortal } from 'react-dom';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { formatTime } from '../../lib/utils';
import { Play, Pause, FileText, Check, CheckCheck, SmilePlus, Edit2, Reply, Trash2, X, MoreVertical } from 'lucide-react';
import { useState, useRef, useEffect } from 'react';
import EmojiPicker, { Theme, EmojiClickData } from 'emoji-picker-react';
import { useThemeStore } from '../../store/themeStore';
import { useTranslation } from 'react-i18next';

interface ReplyTo {
  id: string;
  text?: string;
  senderId?: string;
}

interface MessageProps {
  id: string;
  isOwn: boolean;
  senderId?: string;
  senderName?: string;
  senderAvatar?: string;
  onUserClick?: (uid: string) => void;
  showAvatar?: boolean;
  type: 'text' | 'image' | 'audio' | 'document' | 'system';
  text?: string;
  mediaUrl?: string;
  timestamp: string | Date;
  isEdited?: boolean;
  isDeleted?: boolean;
  replyTo?: ReplyTo;
  reactions?: { [emoji: string]: string[] };
  readBy?: string[];
  deliveredTo?: string[];
  otherParticipants?: string[]; 
  currentUserId?: string;
  
  onReply?: (id: string, text: string) => void;
  onReplyClick?: (replyId: string) => void;
  onEdit?: (id: string, currentText: string) => void;
  onDelete?: (id: string) => void;
  onReact?: (id: string, emoji: string) => void;
  openUpwards?: boolean;
}

export default function MessageBubble({ 
  id, isOwn, senderId, senderName, senderAvatar, onUserClick, showAvatar,
  type, text, mediaUrl, timestamp, 
  isEdited, isDeleted, replyTo, reactions, 
  readBy = [], deliveredTo = [], otherParticipants = [], currentUserId,
  onReply, onReplyClick, onEdit, onDelete, onReact, openUpwards
}: MessageProps) {
  const { t } = useTranslation();
  const [isPlaying, setIsPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  
  const [showOptions, setShowOptions] = useState(false);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [showContextMenu, setShowContextMenu] = useState(false);
  const { isDarkMode } = useThemeStore();

  // Soft Deletion override
  if (isDeleted) {
    return (
      <div className={`flex flex-col max-w-[75%] ${isOwn ? 'items-end justify-end ml-auto' : 'items-start'}`}>
        <div className={`p-3 rounded-2xl text-sm italic shadow-sm bg-transparent border border-content2/10 text-content2/40 ${isOwn ? 'rounded-br-none' : 'rounded-bl-none'}`}>
          {t('chatRoom.messageDeleted')}
        </div>
      </div>
    );
  }

  // System Message Override
  if (type === 'system') {
    return (
      <div className="w-full flex justify-center my-4 isolate">
        <span className="text-[11px] font-medium bg-content2/5 border border-content2/10 text-content2/50 px-4 py-1.5 rounded-full uppercase tracking-wider backdrop-blur-sm shadow-xl shadow-black/20">
          {text}
        </span>
      </div>
    );
  }

  const toggleAudio = () => {
    if (audioRef.current) {
      if (isPlaying) {
        audioRef.current.pause();
      } else {
        audioRef.current.play();
      }
      setIsPlaying(!isPlaying);
    }
  };

  const handleAudioEnded = () => setIsPlaying(false);

  const bubbleBase = "relative group p-3 sm:p-4 rounded-2xl text-sm leading-relaxed shadow-xl max-w-full min-w-[120px] break-words";
  const ownClasses = isOwn 
    ? "bg-indigo-600 rounded-br-none shadow-indigo-600/10 text-white" 
    : "bg-surface4 border border-content2/5 rounded-bl-none text-content2";

  // Compute Read Receipts Logic (Ticks)
  let tickIcon = null;
  if (isOwn) {
    const isReadByAll = otherParticipants.length > 0 && otherParticipants.every(pId => readBy.includes(pId));
    const isDeliveredToAll = otherParticipants.length > 0 && otherParticipants.every(pId => deliveredTo.includes(pId));
    
    if (isReadByAll) {
      tickIcon = <span title="Read by all"><CheckCheck className="w-[14px] h-[14px] text-cyan-300 ml-1 inline cursor-help" /></span>;
    } else if (isDeliveredToAll) {
      tickIcon = <span title="Delivered to all"><CheckCheck className="w-[14px] h-[14px] text-white/50 ml-1 inline cursor-help" /></span>;
    } else {
      tickIcon = <span title="Sent"><Check className="w-[14px] h-[14px] text-white/50 ml-1 inline cursor-help" /></span>; // Sent
    }
  }

  const snippet = type === 'text' ? text : (type === 'image' ? t('chatInput.photo') : t('chatInput.voiceOrFile'));

  return (
    <div 
      id={`message-${id}`}
      className={`flex flex-col group/container max-w-[85%] sm:max-w-[75%] ${isOwn ? 'items-end justify-end ml-auto' : 'items-start'} relative transition-colors duration-1000`}
      onMouseLeave={() => { setShowOptions(false); setShowEmojiPicker(false); setShowContextMenu(false); }}
    >
      {showAvatar && !isOwn && senderName && (
        <span className="text-[10px] text-content2/50 ml-12 mb-1 px-1 font-medium tracking-wide">
          {senderName}
        </span>
      )}
      <div className={`flex items-end ${isOwn ? 'flex-row-reverse' : 'flex-row'}`}>
        
        {showAvatar && !isOwn && (
          <div 
            className="w-8 h-8 rounded-full flex-shrink-0 bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 flex items-center justify-center font-bold text-xs mr-2 overflow-hidden cursor-pointer hover:ring-2 ring-indigo-500/50 transition-all select-none"
            onClick={() => senderId && onUserClick && onUserClick(senderId)}
          >
            {senderAvatar ? (
              <img src={senderAvatar} alt={senderName || "User"} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
            ) : (
              (senderName || "?").substring(0, 2).toUpperCase()
            )}
          </div>
        )}

        <div 
          className={`${bubbleBase} ${ownClasses}`}
          onClick={() => setShowOptions(!showOptions)}
        >
          
          {/* Options Menu (Hover Actions / Mobile Click) */}
          <div className={`absolute ${openUpwards ? '-top-12' : 'top-full mt-1'} ${isOwn ? 'right-0' : 'left-0'} flex ${showOptions ? 'opacity-100 z-30' : 'opacity-0 -z-10 md:pointer-events-none'} group-hover/container:opacity-100 group-hover/container:z-30 group-hover/container:pointer-events-auto transition-all`}>
            <div className={`bg-surface5 border border-content2/10 rounded-full shadow-xl flex flex-row items-center px-1.5 py-1`}>
              {onReact && (
                <div className="flex items-center space-x-0.5">
                  {["❤️", "😆", "😮", "😢", "👍"].map(emoji => (
                    <button key={emoji} onClick={(e) => { e.stopPropagation(); onReact(id, emoji); setShowOptions(false); }} className="p-1.5 text-lg hover:scale-125 hover:-translate-y-1 transition-transform">
                      {emoji}
                    </button>
                  ))}
                  <div className="w-px h-5 bg-content2/10 mx-1"></div>
                  <button onClick={(e) => { e.stopPropagation(); setShowEmojiPicker(!showEmojiPicker); setShowContextMenu(false); }} className="p-1.5 text-content2/40 hover:text-content2 hover:bg-content2/5 rounded-full transition-colors"><SmilePlus className="w-4 h-4" /></button>
                </div>
              )}
              {onReply && (
                 <button onClick={(e) => { e.stopPropagation(); onReply(id, snippet || ''); setShowContextMenu(false); }} className="p-1.5 text-content2/40 hover:text-content2 hover:bg-content2/5 rounded-full transition-colors ml-0.5"><Reply className="w-4 h-4" /></button>
              )}
              {isOwn && (onEdit || onDelete) && (
                <div className="relative ml-0.5">
                  <button onClick={(e) => { e.stopPropagation(); setShowContextMenu(!showContextMenu); setShowEmojiPicker(false); }} className="p-1.5 text-content2/40 hover:text-content2 hover:bg-content2/5 rounded-full transition-colors"><MoreVertical className="w-4 h-4" /></button>
                  {showContextMenu && (
                    <div className={`absolute ${openUpwards ? 'bottom-full mb-2' : 'top-8'} right-0 w-32 bg-surface4 border border-content2/10 rounded-xl shadow-2xl flex flex-col p-1 z-50`}>
                      {onEdit && type === 'text' && (
                        <button onClick={(e) => { e.stopPropagation(); onEdit(id, text || ''); setShowContextMenu(false); }} className="w-full text-left px-3 py-2 text-sm text-content2/70 hover:bg-content2/5 hover:text-content2 transition-colors rounded-lg flex items-center">
                          <Edit2 className="w-4 h-4 mr-2" /> {t('chatRoom.edit') || 'Edit'}
                        </button>
                      )}
                      {onDelete && (
                        <button onClick={(e) => { e.stopPropagation(); onDelete(id); setShowContextMenu(false); }} className="w-full text-left px-3 py-2 text-sm text-red-500 hover:bg-content2/5 transition-colors rounded-lg flex items-center">
                          <Trash2 className="w-4 h-4 mr-2" /> {t('chatRoom.delete') || 'Delete'}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Emoji Picker Popover */}
          {showEmojiPicker && onReact && createPortal(
            <div className="fixed inset-0 flex items-center justify-center p-4 bg-black/40 backdrop-blur-[2px] z-[9999]" onClick={(e) => { e.stopPropagation(); setShowEmojiPicker(false); }}>
              <div 
                className="animate-in fade-in zoom-in-95 duration-200 shadow-2xl rounded-2xl overflow-hidden"
                onClick={(e) => e.stopPropagation()}
              >
                 <EmojiPicker 
                   theme={isDarkMode ? Theme.DARK : Theme.LIGHT} 
                   onEmojiClick={(data) => { onReact(id, data.emoji); setShowEmojiPicker(false); }}
                   style={isDarkMode ? { backgroundColor: '#1c1c1f', borderColor: 'rgba(255,255,255,0.1)' } : undefined} 
                 />
              </div>
            </div>,
            document.body
          )}

          {/* Threaded Reply Context Box */}
          {replyTo && (
            <div 
              className={`mb-2 p-2 rounded-lg text-xs border-l-2 ${isOwn ? 'bg-black/20 border-content2/40' : 'bg-content2/5 border-indigo-500'} opacity-80 hover:opacity-100 cursor-pointer transition-opacity max-w-full`}
              onClick={() => onReplyClick && onReplyClick(replyTo.id)}
            >
              <div className="font-semibold mb-0.5 whitespace-nowrap overflow-hidden text-ellipsis">{replyTo.senderId === currentUserId ? t('chatRoom.you') || 'You' : t('chatRoom.reply')}</div>
              <div className="truncate opacity-70 whitespace-nowrap overflow-hidden text-ellipsis" style={{ maxWidth: '100%' }}>{replyTo.text || t('chatInput.attachment')}</div>
            </div>
          )}

          {type === 'text' && text && (
            <div className={`prose max-w-none prose-p:leading-snug prose-pre:bg-black/20 prose-pre:p-2 prose-a:text-indigo-600 dark:prose-a:text-indigo-400 ${isOwn ? 'prose-invert' : 'dark:prose-invert'}`}>
              <Markdown 
                remarkPlugins={[remarkGfm]}
                components={{
                  strong: ({node, ...props}) => {
                    const childText = React.Children.toArray(props.children).join('');
                    if (childText.startsWith('@')) {
                      return <strong {...props} className={`${isOwn ? 'bg-white/20 text-white' : 'bg-indigo-500/10 text-indigo-700 dark:text-indigo-300'} px-1.5 py-0.5 rounded-md mx-0.5 font-bold`}>{props.children}</strong>;
                    }
                    return <strong {...props}>{props.children}</strong>;
                  }
                }}
              >
                {text}
              </Markdown>
            </div>
          )}

          {type === 'image' && mediaUrl && (
            <img src={mediaUrl} alt="Attachment" className="max-w-full rounded-lg object-cover mb-2" referrerPolicy="no-referrer" />
          )}

          {type === 'audio' && mediaUrl && (
            <div className="flex items-center space-x-3 sm:w-48">
              <button 
                onClick={toggleAudio}
                className={`p-2 rounded-full flex-shrink-0 ${isOwn ? 'bg-content2/20 text-content2' : 'bg-indigo-500/20 text-indigo-600 dark:text-indigo-400'}`}
              >
                {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
              </button>
              <div className="flex-1 h-1.5 bg-content2/20 rounded-full overflow-hidden">
                <div className={`h-full bg-current w-full ${isPlaying ? 'animate-pulse' : 'opacity-50'}`} style={{ width: isPlaying ? '100%' : '0%', transition: 'width 0.1s linear' }} />
              </div>
              <audio ref={audioRef} src={mediaUrl} onEnded={handleAudioEnded} />
            </div>
          )}

          {type === 'document' && mediaUrl && (
            <a href={mediaUrl} target="_blank" rel="noopener noreferrer" className="flex items-center space-x-3 hover:opacity-80 transition-opacity">
              <div className="p-2 rounded-lg bg-content2/10">
                <FileText className="w-6 h-6" />
              </div>
              <div className="flex flex-col text-sm truncate">
                <span className="font-semibold truncate">{t('chatInput.document')}</span>
                <span className="text-xs opacity-70">{t('chatInput.clickToView')}</span>
              </div>
            </a>
          )}
          
          {/* Timestamps, Edited Flag, and Receipts INSIDE Bubble */}
          <div className={`flex flex-row items-center justify-end text-[9px] sm:text-[10px] mt-2 -mb-1 sm:-mb-2 space-x-1 ${isOwn ? 'text-white/70' : 'text-content2/40'}`}>
            {isEdited && <span className="italic opacity-80">{t('chatRoom.edited')}</span>}
            <span className="tracking-wide">{typeof timestamp === 'string' ? timestamp : formatTime(timestamp)}</span>
            {tickIcon && <span className="ml-0.5">{tickIcon}</span>}
          </div>
        </div>
      </div>

      {/* Render Reactions below the bubble */}
      {reactions && Object.keys(reactions).length > 0 && (
        <div className={`flex flex-wrap gap-1 mt-1 ${isOwn ? 'justify-end mr-1' : 'ml-1'}`}>
          {Object.entries(reactions).map(([emoji, uids]) => {
            if (uids.length === 0) return null;
            const hasReacted = currentUserId && uids.includes(currentUserId);
            return (
              <button 
                 key={emoji}
                 onClick={() => onReact && onReact(id, emoji)}
                 className={`flex items-center space-x-1 px-1.5 py-0.5 border rounded-full text-[11px] transition-colors ${hasReacted ? 'bg-indigo-500/20 border-indigo-500/50 text-indigo-200' : 'bg-surface2 border-content2/10 text-content2 hover:bg-surface4'}`}
               >
                 <span>{emoji}</span>
                 <span className={hasReacted ? 'text-indigo-500 dark:text-indigo-300' : 'text-content2/60'}>{uids.length}</span>
              </button>
            )
          })}
        </div>
      )}
    </div>
  );
}
