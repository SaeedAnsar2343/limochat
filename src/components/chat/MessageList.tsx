import React, { useEffect, useRef, useState, useMemo } from 'react';
import { Message, UserProfile } from '../../types';
import { MessageBubble } from './MessageBubble';
import { formatMessageDate } from '../../utils/formatters';
import { Lock, ChevronDown, Sparkles, MessageSquarePlus } from 'lucide-react';

interface MessageListProps {
  chatId?: string;
  messages: Message[];
  currentUser: UserProfile;
  isSupportChat?: boolean;
  pinnedMessageId?: string | null;
  typingUsers?: Record<string, boolean>;
  searchQuery?: string;
  activeSearchMessageId?: string | null;
  onReply: (message: Message) => void;
  onEdit?: (message: Message) => void;
  onForward?: (message: Message) => void;
  onPin?: (message: Message) => void;
  onQuickSend?: (text: string) => void;
  onDeleteForEveryone: (messageId: string) => void;
  onDeleteForMe: (messageId: string) => void;
  onToggleStar: (messageId: string) => void;
  selectedMessageIds?: string[];
  isSelectionMode?: boolean;
  onToggleSelect?: (messageId: string) => void;
  onEnterSelectionMode?: (messageId: string) => void;
  onReportMessage?: (message: Message) => void;
  onViewMedia?: (media: {
    url: string;
    type: 'image' | 'video' | 'file';
    senderName?: string;
    timestamp?: number;
    caption?: string;
    fileName?: string;
  }) => void;
}

export const MessageList: React.FC<MessageListProps> = ({
  chatId,
  messages,
  currentUser,
  isSupportChat = false,
  pinnedMessageId = null,
  typingUsers = {},
  searchQuery = '',
  activeSearchMessageId = null,
  onReply,
  onEdit,
  onForward,
  onPin,
  onQuickSend,
  onDeleteForEveryone,
  onDeleteForMe,
  onToggleStar,
  selectedMessageIds = [],
  isSelectionMode = false,
  onToggleSelect,
  onEnterSelectionMode,
  onReportMessage,
  onViewMedia,
}) => {
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [showScrollBottom, setShowScrollBottom] = useState(false);
  const [unseenCount, setUnseenCount] = useState(0);
  const prevCountRef = useRef<number>(messages.length);
  const prevChatIdRef = useRef<string | undefined>(chatId);

  // Single active menu coordinator: only one message menu/modal can be open at a time
  const [activeMenuMessageId, setActiveMenuMessageId] = useState<string | null>(null);
  const [activeMenuMode, setActiveMenuMode] = useState<
    'desktop_menu' | 'desktop_emoji' | 'mobile_modal' | 'translate_picker' | null
  >(null);

  const isSomeoneTyping = useMemo(
    () => Object.entries(typingUsers || {}).some(([uid, t]) => uid !== currentUser.uid && t),
    [typingUsers, currentUser.uid]
  );

  // Close any open message popover/menu when a global modal or menu opens elsewhere
  useEffect(() => {
    const handleCloseAll = () => {
      setActiveMenuMessageId(null);
      setActiveMenuMode(null);
    };
    window.addEventListener('limochat_close_all_menus', handleCloseAll);
    return () => window.removeEventListener('limochat_close_all_menus', handleCloseAll);
  }, []);

  const handleOpenDesktopMenu = (msgId: string) => {
    window.dispatchEvent(new Event('limochat_close_all_menus'));
    setActiveMenuMessageId(msgId);
    setActiveMenuMode('desktop_menu');
  };

  const handleOpenDesktopEmoji = (msgId: string) => {
    window.dispatchEvent(new Event('limochat_close_all_menus'));
    setActiveMenuMessageId(msgId);
    setActiveMenuMode('desktop_emoji');
  };

  const handleOpenMobileModal = (msgId: string) => {
    window.dispatchEvent(new Event('limochat_close_all_menus'));
    setActiveMenuMessageId(msgId);
    setActiveMenuMode('mobile_modal');
  };

  const handleOpenTranslatePicker = (msgId: string) => {
    window.dispatchEvent(new Event('limochat_close_all_menus'));
    setActiveMenuMessageId(msgId);
    setActiveMenuMode('translate_picker');
  };

  const handleCloseAnyMenu = () => {
    setActiveMenuMessageId(null);
    setActiveMenuMode(null);
  };

  const handleScroll = () => {
    if (!containerRef.current) return;
    const { scrollTop, scrollHeight, clientHeight } = containerRef.current;
    const distFromBottom = scrollHeight - scrollTop - clientHeight;
    const isUp = distFromBottom > 180;
    setShowScrollBottom(isUp);
    if (!isUp && unseenCount > 0) {
      setUnseenCount(0);
    }
  };

  const scrollToBottom = (behavior: ScrollBehavior = 'smooth') => {
    bottomRef.current?.scrollIntoView({ behavior });
    setUnseenCount(0);
    setShowScrollBottom(false);
  };

  useEffect(() => {
    const chatChanged = prevChatIdRef.current !== chatId;
    if (chatChanged) {
      prevChatIdRef.current = chatId;
      prevCountRef.current = messages.length;
      setUnseenCount(0);
      setShowScrollBottom(false);
      setTimeout(() => {
        bottomRef.current?.scrollIntoView({ behavior: 'auto' });
      }, 20);
      return;
    }

    if (messages.length > prevCountRef.current) {
      const added = messages.length - prevCountRef.current;
      const el = containerRef.current;
      const distFromBottom = el ? el.scrollHeight - el.scrollTop - el.clientHeight : 0;
      const lastMsg = messages[messages.length - 1];
      const isMyNewMsg = lastMsg?.senderId === currentUser.uid;

      if (!isSelectionMode && (distFromBottom < 260 || isMyNewMsg)) {
        bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
        setUnseenCount(0);
      } else {
        setUnseenCount((prev) => prev + added);
      }
    }
    prevCountRef.current = messages.length;
  }, [chatId, messages.length, isSelectionMode, currentUser.uid]);

  // Keep scrolled cleanly when typing indicator appears near bottom
  useEffect(() => {
    if (isSomeoneTyping && containerRef.current) {
      const { scrollTop, scrollHeight, clientHeight } = containerRef.current;
      if (scrollHeight - scrollTop - clientHeight < 200) {
        bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
      }
    }
  }, [isSomeoneTyping]);

  const starterChips = isSupportChat
    ? [
        { label: '📊 Account Status', value: '/status' },
        { label: '🛡️ Security & 2FA', value: '/security' },
        { label: '✨ App Version', value: '/version' },
        { label: '📚 Help & FAQ', value: '/help' },
      ]
    : [
        { label: '👋 Hey there!', value: 'Hey there! 👋' },
        { label: '✨ How are you?', value: 'How are you doing today?' },
        { label: '🤝 Let’s catch up', value: 'Let’s catch up soon!' },
      ];

  return (
    <div className="relative flex-1 flex flex-col overflow-hidden">
      <div
        ref={containerRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto px-2 sm:px-4 py-4 space-y-0.5 select-none relative scroll-smooth"
      >
        {/* End-to-End Encryption Notice Banner */}
        <div className="flex justify-center mb-4 animate-fade-in">
          <div className="bg-[#182229]/85 backdrop-blur-md border border-white/[0.07] rounded-2xl px-4 py-2 text-center max-w-md shadow-sm">
            <div className="flex items-center justify-center gap-1.5 text-xs text-[#e9edef] font-medium mb-0.5">
              <Lock className="w-3.5 h-3.5 text-[#00a884]" />
              <span>End-to-End Encrypted</span>
            </div>
            <p className="text-[11px] text-[#8696a0] leading-tight">
              Messages and calls are secured end-to-end. Swipe right to reply or double-tap to react.
            </p>
          </div>
        </div>

        {/* Empty Chat Interactive Welcome State */}
        {messages.length === 0 && !isSomeoneTyping && (
          <div className="flex flex-col items-center justify-center py-10 px-4 text-center animate-slide-up">
            <div className="w-16 h-16 rounded-3xl bg-gradient-to-tr from-[#005c4b] to-[#00a884] flex items-center justify-center text-white shadow-xl shadow-[#00a884]/20 mb-4 animate-float-slow">
              {isSupportChat ? (
                <Sparkles className="w-8 h-8" />
              ) : (
                <MessageSquarePlus className="w-8 h-8" />
              )}
            </div>
            <h4 className="text-sm sm:text-base font-bold text-white mb-1">
              {isSupportChat ? 'LimoChat VIP Support Desk' : 'No messages here yet'}
            </h4>
            <p className="text-xs text-[#8696a0] max-w-xs mb-5 leading-relaxed">
              {isSupportChat
                ? 'Choose a quick command below or type / anytime for live assistance.'
                : 'Break the ice! Tap a greeting below or type your first message.'}
            </p>
            {onQuickSend && (
              <div className="flex flex-wrap items-center justify-center gap-2 max-w-md">
                {starterChips.map((chip) => (
                  <button
                    key={chip.value}
                    type="button"
                    onClick={() => onQuickSend(chip.value)}
                    className="px-3.5 py-2 rounded-2xl bg-[#202c33]/90 hover:bg-[#00a884] text-[#e9edef] hover:text-white border border-white/10 hover:border-[#00a884] text-xs font-medium shadow-md transition-all active:scale-95 cursor-pointer"
                  >
                    {chip.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Messages */}
        {messages.map((message, index) => {
          const isMe = message.senderId === currentUser.uid;
          const prevMsg = messages[index - 1];
          const nextMsg = messages[index + 1];

          const sameDayPrev =
            prevMsg &&
            new Date(prevMsg.timestamp).toDateString() === new Date(message.timestamp).toDateString();
          const sameDayNext =
            nextMsg &&
            new Date(nextMsg.timestamp).toDateString() === new Date(message.timestamp).toDateString();

          const showDateSeparator = !sameDayPrev;
          const isFirstInGroup =
            !sameDayPrev ||
            prevMsg.senderId !== message.senderId ||
            (message.timestamp || 0) - (prevMsg.timestamp || 0) > 180000;
          const isLastInGroup =
            !sameDayNext ||
            nextMsg.senderId !== message.senderId ||
            (nextMsg.timestamp || 0) - (message.timestamp || 0) > 180000;

          const isSelected = selectedMessageIds.includes(message.id);
          const isAnyMenuOpen = activeMenuMessageId === message.id;
          const isDesktopMenuOpen = isAnyMenuOpen && activeMenuMode === 'desktop_menu';
          const isDesktopEmojiOpen = isAnyMenuOpen && activeMenuMode === 'desktop_emoji';
          const isMobileModalOpen = isAnyMenuOpen && activeMenuMode === 'mobile_modal';
          const isTranslatePickerOpen = isAnyMenuOpen && activeMenuMode === 'translate_picker';

          return (
            <React.Fragment key={message.id}>
              {showDateSeparator && (
                <div className="flex justify-center my-3 animate-fade-in">
                  <span className="bg-[#182229]/90 backdrop-blur-md border border-white/[0.07] text-[#8696a0] text-[11px] font-medium px-3 py-1 rounded-full uppercase tracking-wider shadow-sm">
                    {formatMessageDate(message.timestamp)}
                  </span>
                </div>
              )}
              <MessageBubble
                message={message}
                isMe={isMe}
                currentUser={currentUser}
                onReply={onReply}
                onEdit={onEdit}
                onForward={onForward}
                onPin={onPin}
                isPinned={pinnedMessageId === message.id}
                isFirstInGroup={isFirstInGroup}
                isLastInGroup={isLastInGroup}
                searchQuery={searchQuery}
                isActiveSearchMatch={activeSearchMessageId === message.id}
                onDeleteForEveryone={onDeleteForEveryone}
                onDeleteForMe={onDeleteForMe}
                onToggleStar={onToggleStar}
                isSelected={isSelected}
                isSelectionMode={isSelectionMode}
                onToggleSelect={onToggleSelect}
                onEnterSelectionMode={onEnterSelectionMode}
                isDesktopMenuOpen={isDesktopMenuOpen}
                isDesktopEmojiOpen={isDesktopEmojiOpen}
                isMobileModalOpen={isMobileModalOpen}
                isTranslatePickerOpen={isTranslatePickerOpen}
                isAnyMenuOpenForThisMessage={isAnyMenuOpen}
                onOpenDesktopMenu={() => handleOpenDesktopMenu(message.id)}
                onOpenDesktopEmoji={() => handleOpenDesktopEmoji(message.id)}
                onOpenMobileModal={() => handleOpenMobileModal(message.id)}
                onOpenTranslatePicker={() => handleOpenTranslatePicker(message.id)}
                onCloseAnyMenu={handleCloseAnyMenu}
                onReportMessage={onReportMessage}
                onViewMedia={onViewMedia}
              />
            </React.Fragment>
          );
        })}

        {/* Animated Live Typing Indicator Bubble */}
        {isSomeoneTyping && (
          <div className="flex items-end justify-start px-3 mt-2 mb-1 animate-msg-in-in">
            <div className="bg-[#202c33] border border-white/5 rounded-2xl rounded-bl-xs px-4 py-3 shadow-md flex items-center gap-1.5">
              <span
                className="w-2 h-2 rounded-full bg-[#00a884] animate-typing-dot"
                style={{ animationDelay: '0ms' }}
              />
              <span
                className="w-2 h-2 rounded-full bg-[#00a884] animate-typing-dot"
                style={{ animationDelay: '160ms' }}
              />
              <span
                className="w-2 h-2 rounded-full bg-[#00a884] animate-typing-dot"
                style={{ animationDelay: '320ms' }}
              />
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Floating Scroll to Bottom Button with Unseen Counter */}
      {showScrollBottom && (
        <button
          type="button"
          onClick={() => scrollToBottom('smooth')}
          className="absolute bottom-4 right-4 sm:right-6 z-20 p-2.5 rounded-full bg-[#202c33]/95 hover:bg-[#2a3942] active:scale-90 border border-white/15 text-white shadow-2xl backdrop-blur-xl transition-all cursor-pointer animate-scale-in flex items-center justify-center group"
          title="Scroll to latest messages"
          aria-label="Scroll to bottom"
        >
          {unseenCount > 0 && (
            <span className="absolute -top-2 -right-1 min-w-[20px] h-5 px-1.5 rounded-full bg-[#00a884] text-white text-[10px] font-bold flex items-center justify-center shadow-lg animate-scale-in">
              {unseenCount > 99 ? '99+' : unseenCount}
            </span>
          )}
          <ChevronDown className="w-5 h-5 text-white group-hover:text-[#00a884] transition-colors" />
        </button>
      )}
    </div>
  );
};
