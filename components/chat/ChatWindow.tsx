"use client";

import { useRef, useEffect, useState } from "react";
import { useMessages } from "@/hooks/useMessages";
import { useAuth } from "@/hooks/useAuth";
import { useProfileById } from "@/hooks/useProfileById";
import { useContactName } from "@/hooks/useContactName";
import { useTopics } from "@/hooks/useTopics";
import { useChats } from "@/hooks/useChats";
import { useCall } from "@/providers/CallProvider";
import { markChatAsRead } from "@/lib/chats";
import { sendMessage, deleteMessageForEveryone, deleteMessageForMe } from "@/lib/messages";
import { MessageBubble } from "@/components/chat/MessageBubble";
import { MessageInput } from "@/components/chat/MessageInput";
import { TopicsSidebar } from "@/components/chat/TopicsSidebar";
import { UserProfilePanel } from "@/components/chat/UserProfilePanel";
import { GroupInfoPanel } from "@/components/chat/GroupInfoPanel";
import { ForwardModal } from "@/components/chat/ForwardModal";
import { DeleteMessageModal } from "@/components/chat/DeleteMessageModal";
import { Avatar } from "@/components/Avatar";
import { formatDistanceToNow } from "date-fns";
import toast from "react-hot-toast";
import type { Chat, Topic, Message } from "@/types";

interface Props {
  chat: Chat;
}

export function ChatWindow({ chat: chatProp }: Props) {
  const { user } = useAuth();
  const { startCall } = useCall();

  // ── Live chat: resolve from useChats cache so updates (name, avatar, members)
  //    are reflected instantly without page reload ──
  const { data: chats = [] } = useChats();
  const chat = chats.find((c) => c.id === chatProp.id) ?? chatProp;

  const isGroup = chat.type === "group";
  const isSuperGroup = isGroup && chat.isSuperGroup;

  // Topic state for super groups
  const [activeTopic, setActiveTopic] = useState<Topic | null>(null);
  const { data: topics = [] } = useTopics(isSuperGroup ? chat.id : null);

  // Search state
  const [isSearching, setIsSearching] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  // Panel state
  const [showPanel, setShowPanel] = useState<
    | { type: "user"; uid: string }
    | { type: "group" }
    | null
  >(null);

  // Reply, Forward, Edit, and Delete state
  const [replyingTo, setReplyingTo] = useState<Message | null>(null);
  const [forwardingMessage, setForwardingMessage] = useState<Message | null>(null);
  const [editingMessage, setEditingMessage] = useState<Message | null>(null);
  const [messageToDelete, setMessageToDelete] = useState<Message | null>(null);
  const [pendingDeletions, setPendingDeletions] = useState<Set<string>>(new Set());

  // Auto-select first topic when entering a super group
  useEffect(() => {
    if (isSuperGroup && topics.length > 0 && !activeTopic) {
      setActiveTopic(topics[0]);
    }
  }, [isSuperGroup, topics, activeTopic]);

  // Reset topic and panel when chat changes
  useEffect(() => {
    setActiveTopic(null);
    setShowPanel(null);
  }, [chat.id]);

  const topicId = isSuperGroup ? activeTopic?.id ?? null : null;

  const { data: messages = [], isLoading } = useMessages(
    chat.id,
    isSuperGroup ? topicId : undefined
  );
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  // Mark chat as read if unread count > 0
  useEffect(() => {
    if (user?.uid && chat.id) {
      if ((chat.unreadCount?.[user.uid] ?? 0) > 0) {
        markChatAsRead(chat.id, user.uid).catch(console.error);
      }
    }
  }, [chat.id, chat.unreadCount, user?.uid]);

  // For DMs: get the other participant's live profile
  const otherUid = !isGroup
    ? (chat.participants.find((uid) => uid !== user?.uid) ?? "")
    : "";
  const { data: otherProfile } = useProfileById(otherUid || undefined);
  const contactName = useContactName(otherUid || undefined);

  // Capture the unread watermark ONCE when this chat is first opened
  // (before markChatAsRead clears it) so the separator stays visible while reading.
  const unreadWatermarkRef = useRef<number | null>(null);
  useEffect(() => {
    const ts = chat.lastRead?.[user?.uid ?? ""]?.seconds ?? null;
    unreadWatermarkRef.current = ts;
  // Only run when chatId changes (i.e. switching chats), not on every render
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chat.id]);

  // Display info
  let headerName = "";
  let headerAvatar: string | undefined = undefined;
  let headerSubtext: React.ReactNode = "";

  if (isGroup) {
    headerName = chat.name ?? "Group";
    headerAvatar = chat.groupAvatarUrl;
    headerSubtext = `${chat.participants.length} members${isSuperGroup ? " · Super Group" : ""}`;
  } else {
    const fallback = chat.participantInfo[otherUid];
    // Prefer saved contact name > live profile name > cached name
    headerName = contactName ?? otherProfile?.displayName ?? fallback?.displayName ?? "Unknown";
    headerAvatar = otherProfile?.avatarUrl ?? fallback?.avatarUrl;
    
    if (otherProfile) {
      if (otherProfile.isOnline) {
        headerSubtext = <span className="text-green-500">Online</span>;
      } else if (otherProfile.lastSeen) {
        try {
          const distance = formatDistanceToNow(otherProfile.lastSeen.toDate(), { addSuffix: true });
          headerSubtext = `last seen ${distance}`;
        } catch (e) {
          headerSubtext = "Offline";
        }
      } else {
        headerSubtext = "Offline";
      }
    } else {
      headerSubtext = "Direct Message";
    }
  }

  const handleHeaderClick = () => {
    if (isGroup) {
      setShowPanel(showPanel?.type === "group" ? null : { type: "group" });
    } else if (otherUid) {
      setShowPanel(
        showPanel?.type === "user" && showPanel.uid === otherUid
          ? null
          : { type: "user", uid: otherUid }
      );
    }
  };

  const handleForward = async (targetChatId: string, topicId?: string) => {
    if (!forwardingMessage || !user) return;
    
    // Construct attachment data if the message had one
    let attachmentData;
    if (forwardingMessage.fileUrl && forwardingMessage.type && forwardingMessage.type !== "text") {
      attachmentData = {
        type: forwardingMessage.type as "image" | "video" | "audio" | "file",
        fileUrl: forwardingMessage.fileUrl,
        fileName: forwardingMessage.fileName || "forwarded_file",
        fileSize: forwardingMessage.fileSize || 0,
      };
    }

    try {
      await sendMessage(
        targetChatId,
        user.uid,
        user.displayName ?? "User",
        forwardingMessage.text,
        topicId,
        attachmentData,
        undefined, // Don't carry over replies
        { senderName: forwardingMessage.senderName }
      );
      toast.success("Message forwarded");
    } catch (err) {
      toast.error("Failed to forward message");
    } finally {
      setForwardingMessage(null);
    }
  };

  const handleDeleteMessageConfirm = async (forEveryone: boolean) => {
    if (!messageToDelete || !user) return;
    const msgId = messageToDelete.id;
    setMessageToDelete(null);

    // Optimistically hide the message
    setPendingDeletions(prev => new Set(prev).add(msgId));

    let isUndone = false;

    toast((t) => (
      <div className="flex items-center gap-4">
        <span className="text-sm font-medium text-white">Message deleted</span>
        <button
          onClick={() => {
            isUndone = true;
            setPendingDeletions(prev => {
              const newSet = new Set(prev);
              newSet.delete(msgId);
              return newSet;
            });
            toast.dismiss(t.id);
          }}
          className="text-sm font-bold text-indigo-400 hover:text-indigo-300 transition-colors"
        >
          UNDO
        </button>
      </div>
    ), { duration: 5000 });

    // Wait 5 seconds
    setTimeout(async () => {
      if (isUndone) return;
      try {
        if (forEveryone) {
          await deleteMessageForEveryone(chat.id, msgId);
        } else {
          await deleteMessageForMe(chat.id, msgId, user.uid);
        }
      } catch (err) {
        console.error("Failed to permanently delete message:", err);
        // If it fails, we should ideally un-hide it
        setPendingDeletions(prev => {
          const newSet = new Set(prev);
          newSet.delete(msgId);
          return newSet;
        });
      }
    }, 5000);
  };

  // Filter messages hidden by user, pending deletion, or expired (disappearing messages)
  const visibleMessages = messages.filter(msg => {
    if (msg.deletedFor?.includes(user?.uid || "") || pendingDeletions.has(msg.id)) return false;
    if (chat.ttlTimer && msg.timestamp) {
      const msgTime = msg.timestamp.seconds * 1000;
      if (Date.now() - msgTime > chat.ttlTimer * 1000) return false;
    }
    return true;
  });

  const searchedMessages = visibleMessages.filter(msg => {
    if (!searchQuery.trim()) return true;
    return msg.text?.toLowerCase().includes(searchQuery.toLowerCase());
  });

  return (
    <div className="flex h-full">
      {/* Topics sidebar for super groups */}
      {isSuperGroup && (
        <TopicsSidebar
          chatId={chat.id}
          activeTopicId={activeTopic?.id ?? null}
          onSelectTopic={(topic) => setActiveTopic(topic)}
        />
      )}

      {/* Main chat column */}
      <div className="flex flex-1 flex-col min-w-0">
        {/* Clickable chat header */}
        <div className="flex items-center border-b border-green-100 bg-white shadow-sm shrink-0">
          <button
            onClick={handleHeaderClick}
            className="flex flex-1 items-center gap-3 px-5 py-3 text-left hover:bg-green-50/50 transition-colors cursor-pointer min-w-0"
          >
            <Avatar src={headerAvatar} name={headerName} size={10} />
            <div className="min-w-0 flex-1">
              <h2 className="text-sm font-bold text-gray-800 truncate">
                {headerName}
              </h2>
              <p className="text-[11px] text-gray-500">{headerSubtext}</p>
            </div>
            {isSuperGroup && activeTopic && (
              <div className="rounded-lg bg-green-100 border border-green-200 px-3 py-1">
                <span className="text-xs font-medium text-green-700">
                  # {activeTopic.name}
                </span>
              </div>
            )}
            <svg
              className={`h-4 w-4 shrink-0 text-gray-400 transition-transform ${showPanel ? "rotate-180" : ""}`}
              fill="none"
              viewBox="0 0 24 24"
              strokeWidth={1.5}
              stroke="currentColor"
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="m8.25 4.5 7.5 7.5-7.5 7.5" />
            </svg>
          </button>
          
          <div className="px-4 flex items-center gap-2">
            {!isGroup && !isSearching && (
              <>
                <button
                  onClick={() => startCall(chat, false, user?.displayName || "Someone")}
                  className="flex h-8 w-8 items-center justify-center rounded-full text-gray-400 hover:text-green-600 hover:bg-green-50 transition-colors cursor-pointer"
                  title="Voice Call"
                >
                  <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 6.75c0 8.284 6.716 15 15 15h2.25a2.25 2.25 0 0 0 2.25-2.25v-1.372c0-.516-.351-.966-.852-1.091l-4.423-1.106c-.44-.11-.902.055-1.173.417l-.97 1.293c-2.896-1.596-5.25-3.95-6.847-6.847l1.293-.97c.362-.271.527-.734.417-1.173L6.963 3.102a1.125 1.125 0 0 0-1.091-.852H4.5A2.25 2.25 0 0 0 2.25 4.5v2.25Z" />
                  </svg>
                </button>
                <button
                  onClick={() => startCall(chat, true, user?.displayName || "Someone")}
                  className="flex h-8 w-8 items-center justify-center rounded-full text-gray-400 hover:text-green-600 hover:bg-green-50 transition-colors cursor-pointer"
                  title="Video Call"
                >
                  <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                    <path strokeLinecap="round" d="M15.75 10.5l4.72-4.72a.75.75 0 011.28.53v11.38a.75.75 0 01-1.28.53l-4.72-4.72M4.5 18.75h9a2.25 2.25 0 002.25-2.25v-9a2.25 2.25 0 00-2.25-2.25h-9A2.25 2.25 0 002.25 7.5v9a2.25 2.25 0 002.25 2.25z" />
                  </svg>
                </button>
              </>
            )}
            {isSearching ? (
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  placeholder="Search messages..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="rounded-full border border-gray-200 bg-gray-50 px-3 py-1.5 text-xs outline-none focus:border-green-400 w-40"
                  autoFocus
                />
                <button onClick={() => { setIsSearching(false); setSearchQuery(""); }} className="flex h-7 w-7 items-center justify-center rounded-full text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors cursor-pointer">
                   <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                     <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                   </svg>
                </button>
              </div>
            ) : (
              <button onClick={() => setIsSearching(true)} className="flex h-8 w-8 items-center justify-center rounded-full text-gray-400 hover:text-green-600 hover:bg-green-50 transition-colors cursor-pointer" title="Search messages">
                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z" />
                </svg>
              </button>
            )}
          </div>
        </div>

        {/* Messages area */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3 bg-gray-50/50">
          {isSuperGroup && !activeTopic ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <p className="text-sm text-gray-500">Select a topic to view messages</p>
            </div>
          ) : isLoading ? (
            <div className="flex h-full items-center justify-center">
              <div className="h-8 w-8 animate-spin rounded-full border-2 border-green-200 border-t-green-500" />
            </div>
          ) : searchedMessages.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <div className="mb-3 flex h-16 w-16 items-center justify-center rounded-full bg-green-50 border border-green-200">
                <svg className="h-8 w-8 text-green-400" fill="none" viewBox="0 0 24 24" strokeWidth={1} stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M8.625 12a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm0 0H8.25m4.125 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm0 0H12m4.125 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm0 0h-.375M21 12c0 4.556-4.03 8.25-9 8.25a9.764 9.764 0 0 1-2.555-.337A5.972 5.972 0 0 1 5.41 20.97a5.969 5.969 0 0 1-.474-.065 4.48 4.48 0 0 0 .978-2.025c.09-.457-.133-.901-.467-1.226C3.93 16.178 3 14.189 3 12c0-4.556 4.03-8.25 9-8.25s9 3.694 9 8.25Z" />
                </svg>
              </div>
              <p className="text-sm text-gray-500">
                {isSuperGroup ? `No messages in #${activeTopic?.name}. Start the conversation!` : searchQuery ? "No messages match your search." : "No messages yet. Say hello! 👋"}
              </p>
            </div>
          ) : (
            searchedMessages.map((msg, idx) => {
              // Show an unread separator before the first message that's newer than
              // the watermark we captured when the chat was opened.
              const watermark = unreadWatermarkRef.current;
              const msgSec = msg.timestamp?.seconds ?? 0;
              const isFirstUnread =
                watermark !== null &&
                msgSec > watermark &&
                msg.senderId !== user?.uid &&
                (idx === 0 || (searchedMessages[idx - 1].timestamp?.seconds ?? 0) <= watermark);

              return (
                <div key={msg.id}>
                  {isFirstUnread && !searchQuery && (
                    <div className="flex items-center gap-3 px-4 py-2 my-1">
                      <div className="flex-1 h-px bg-green-200" />
                      <span className="text-[11px] font-semibold text-green-600 bg-green-50 border border-green-200 rounded-full px-2.5 py-0.5 whitespace-nowrap">
                        New messages
                      </span>
                      <div className="flex-1 h-px bg-green-200" />
                    </div>
                  )}
                  <MessageBubble
                    message={msg}
                    chat={chat}
                    isGroup={isGroup}
                    searchQuery={searchQuery}
                    onReply={() => { setReplyingTo(msg); setEditingMessage(null); }}
                    onForward={() => setForwardingMessage(msg)}
                    onEdit={() => { setEditingMessage(msg); setReplyingTo(null); }}
                    onDelete={() => setMessageToDelete(msg)}
                  />
                </div>
              );
            })
          )}

          {/* Typing Indicator */}
          {(() => {
            if (!chat.typing) return null;
            const typingUids = Object.entries(chat.typing)
              .filter(([uid, timestamp]) => {
                if (!user || uid === user.uid || !timestamp) return false;
                const ms = timestamp.seconds ? timestamp.seconds * 1000 : 0;
                return Date.now() - ms < 6000;
              })
              .map(([uid]) => uid);
            if (typingUids.length === 0) return null;

            // For DMs, use the other person's name; for groups say "Someone"
            let typingLabel: string;
            if (!isGroup && otherProfile) {
              typingLabel = `${otherProfile.displayName ?? headerName} is typing`;
            } else {
              typingLabel = "Someone is typing";
            }

            return (
              <div className="flex items-center gap-2 text-gray-400 text-xs px-2 py-1">
                <div className="flex gap-1">
                  <span className="h-1.5 w-1.5 bg-green-500 rounded-full animate-bounce" style={{ animationDelay: "0ms" }} />
                  <span className="h-1.5 w-1.5 bg-green-500 rounded-full animate-bounce" style={{ animationDelay: "150ms" }} />
                  <span className="h-1.5 w-1.5 bg-green-500 rounded-full animate-bounce" style={{ animationDelay: "300ms" }} />
                </div>
                {typingLabel}…
              </div>
            );
          })()}

          <div ref={bottomRef} />
        </div>

        {/* Input */}
        {(!isSuperGroup || activeTopic) && (
          <MessageInput 
            chatId={chat.id} 
            topicId={topicId ?? undefined} 
            replyTo={replyingTo}
            onCancelReply={() => setReplyingTo(null)}
            editingMessage={editingMessage}
            onCancelEdit={() => setEditingMessage(null)}
          />
        )}
      </div>

      {/* ── Right panel ── */}
      {showPanel?.type === "user" && (
        <UserProfilePanel
          uid={showPanel.uid}
          chat={!isGroup ? chat : undefined}
          onClose={() => setShowPanel(null)}
        />
      )}
      {showPanel?.type === "group" && (
        <GroupInfoPanel
          chat={chat}
          onClose={() => setShowPanel(null)}
          onMemberClick={(uid) =>
            setShowPanel({ type: "user", uid })
          }
        />
      )}

      {/* Forward Modal */}
      {forwardingMessage && (
        <ForwardModal 
          onClose={() => setForwardingMessage(null)}
          onForward={handleForward}
        />
      )}

      {/* Delete Message Modal */}
      {messageToDelete && (
        <DeleteMessageModal
          message={messageToDelete}
          otherUserName={headerName}
          isGroup={isGroup}
          onConfirm={handleDeleteMessageConfirm}
          onCancel={() => setMessageToDelete(null)}
        />
      )}
    </div>
  );
}
