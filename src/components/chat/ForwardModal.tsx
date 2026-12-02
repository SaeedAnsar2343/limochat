import React, { useState, useEffect, useMemo } from 'react';
import { X, Search, Forward, Check, Users, MessageSquare, Send } from 'lucide-react';
import { Chat, Message, UserProfile } from '../../types';
import { Avatar } from '../common/Avatar';
import { navigationManager } from '../../utils/navigationManager';

interface ForwardModalProps {
  isOpen: boolean;
  onClose: () => void;
  messagesToForward: Message[];
  chats: Chat[];
  currentUser: UserProfile;
  onForward: (msgs: Message[], targetChats: Chat[]) => Promise<void>;
}

export const ForwardModal: React.FC<ForwardModalProps> = ({
  isOpen,
  onClose,
  messagesToForward,
  chats,
  currentUser,
  onForward,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedChatIds, setSelectedChatIds] = useState<string[]>([]);
  const [isSending, setIsSending] = useState(false);

  useEffect(() => {
    if (isOpen) {
      return navigationManager.registerModal('forward_modal', onClose, 45);
    }
  }, [isOpen, onClose]);

  useEffect(() => {
    if (isOpen) {
      setSelectedChatIds([]);
      setSearchQuery('');
    }
  }, [isOpen]);

  const filteredChats = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return chats
      .filter((c) => {
        if (c.type === 'direct') {
          const otherUid = c.participants?.find((p) => p !== currentUser.uid);
          if (otherUid && currentUser.blockedUsers?.includes(otherUid)) return false;
        }
        if (!q) return true;
        return (
          (c.name || '').toLowerCase().includes(q) ||
          (c.lastMessage?.text || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  }, [chats, searchQuery, currentUser.uid, currentUser.blockedUsers]);

  if (!isOpen) return null;

  const toggleChat = (chatId: string) => {
    setSelectedChatIds((prev) =>
      prev.includes(chatId) ? prev.filter((id) => id !== chatId) : [...prev, chatId]
    );
  };

  const handleConfirmForward = async () => {
    if (selectedChatIds.length === 0 || isSending) return;
    setIsSending(true);
    try {
      const targets = chats.filter((c) => selectedChatIds.includes(c.id));
      await onForward(messagesToForward, targets);
      onClose();
    } finally {
      setIsSending(false);
    }
  };

  const previewSummary =
    messagesToForward.length === 1
      ? messagesToForward[0].text ||
        (messagesToForward[0].type === 'image'
          ? '📷 Photo'
          : messagesToForward[0].type === 'video'
          ? '🎬 Video'
          : messagesToForward[0].type === 'voice'
          ? '🎤 Voice Note'
          : '📎 Attachment')
      : `${messagesToForward.length} messages selected`;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 select-none">
      <div
        className="fixed inset-0 bg-black/70 backdrop-blur-sm animate-fade-in cursor-default"
        onClick={onClose}
      />

      <div className="relative z-50 w-full sm:max-w-md bg-[#202c33] border border-white/10 rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh] animate-sheet-up sm:animate-scale-in">
        {/* Header */}
        <div className="px-5 py-4 bg-[#111b21] border-b border-[#2e3b44] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-[#00a884]/15 text-[#00a884]">
              <Forward className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white">Forward message to...</h3>
              <p className="text-[11px] text-[#8696a0] truncate max-w-[230px]">{previewSummary}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full text-[#8696a0] hover:text-white hover:bg-white/10 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Search */}
        <div className="p-3 bg-[#182229] border-b border-[#2e3b44]">
          <div className="flex items-center gap-2 bg-[#111b21] border border-[#2e3b44] focus-within:border-[#00a884] rounded-xl px-3 py-2 transition">
            <Search className="w-4 h-4 text-[#8696a0]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search chats or groups..."
              className="w-full bg-transparent text-xs text-white placeholder-[#8696a0] focus:outline-none"
              autoFocus
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="text-[#8696a0] hover:text-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Chat List */}
        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {filteredChats.length === 0 ? (
            <div className="py-12 text-center text-xs text-[#8696a0]">
              No matching chats found
            </div>
          ) : (
            filteredChats.map((chat) => {
              const isSelected = selectedChatIds.includes(chat.id);
              const isSupport =
                chat.id.startsWith('support_') ||
                chat.participants?.includes('limochat_official_support');
              const name = isSupport ? 'LimoChat Support' : chat.name || 'Chat';
              const avatar = isSupport
                ? 'https://api.dicebear.com/7.x/bottts/svg?seed=LimoSupport'
                : chat.avatar;

              return (
                <button
                  key={chat.id}
                  type="button"
                  onClick={() => toggleChat(chat.id)}
                  className={`w-full flex items-center justify-between p-2.5 rounded-2xl transition-all cursor-pointer text-left ${
                    isSelected
                      ? 'bg-[#00a884]/15 border border-[#00a884]/40'
                      : 'hover:bg-[#182229] border border-transparent'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar src={avatar} name={name} size="md" />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-white truncate flex items-center gap-1.5">
                        <span>{name}</span>
                        {chat.type === 'group' && (
                          <Users className="w-3 h-3 text-[#8696a0] flex-shrink-0" />
                        )}
                      </div>
                      <div className="text-[11px] text-[#8696a0] truncate flex items-center gap-1">
                        <MessageSquare className="w-3 h-3 flex-shrink-0 opacity-60" />
                        <span>
                          {chat.type === 'group'
                            ? `${chat.participants.length} members`
                            : chat.lastMessage?.text || 'Direct conversation'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div
                    className={`w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all flex-shrink-0 ${
                      isSelected
                        ? 'bg-[#00a884] border-[#00a884] text-white scale-110'
                        : 'border-[#8696a0]/60'
                    }`}
                  >
                    {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Footer Action */}
        <div className="p-3.5 bg-[#111b21] border-t border-[#2e3b44] flex items-center justify-between gap-3">
          <div className="text-xs text-[#8696a0]">
            {selectedChatIds.length > 0 ? (
              <span className="text-[#00a884] font-semibold">
                {selectedChatIds.length} {selectedChatIds.length === 1 ? 'recipient' : 'recipients'} selected
              </span>
            ) : (
              'Select one or more chats'
            )}
          </div>
          <button
            type="button"
            onClick={handleConfirmForward}
            disabled={selectedChatIds.length === 0 || isSending}
            className="px-4 py-2 rounded-xl bg-gradient-to-tr from-[#00a884] to-[#14e2b0] hover:brightness-110 active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-bold flex items-center gap-1.5 shadow-lg shadow-[#00a884]/25 transition cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{isSending ? 'Forwarding...' : 'Forward'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
