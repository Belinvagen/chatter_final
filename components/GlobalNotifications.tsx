"use client";

import { useEffect, useRef } from "react";
import { useChats } from "@/hooks/useChats";
import { useAuth } from "@/hooks/useAuth";
import { useParams, usePathname, useRouter } from "next/navigation";
import { useContactName } from "@/hooks/useContactName";
import { useProfileById } from "@/hooks/useProfileById";
import toast from "react-hot-toast";

/** Internal component that generates one toast per sender (so hooks run unconditionally) */
function NotificationListener() {
  const { data: chats } = useChats();
  const { user } = useAuth();
  const params = useParams();
  const pathname = usePathname();
  const router = useRouter();
  const lastMessageTimes = useRef<Record<string, number>>({});

  useEffect(() => {
    if (!chats || !user) return;

    chats.forEach((chat) => {
      const currentLastTime = chat.lastMessage?.timestamp?.seconds || 0;
      const previousLastTime = lastMessageTimes.current[chat.id] || 0;

      if (currentLastTime > previousLastTime) {
        if (previousLastTime > 0 && chat.lastMessage?.senderId !== user.uid) {
          const isViewingThisChat =
            pathname.startsWith("/chat/") && params?.id === chat.id;
          const isUnread = (chat.unreadCount?.[user.uid] ?? 0) > 0;

          if (!isViewingThisChat && isUnread) {
            const senderId = chat.lastMessage?.senderId ?? "";
            const senderName = chat.lastMessage?.senderName ?? "Someone";
            const chatName = chat.type === "group" ? chat.name ?? "Group" : senderName;
            const messageText = chat.lastMessage?.text || "Sent an attachment";

            toast.custom(
              (t) => (
                <div
                  className={`${
                    t.visible ? "animate-enter" : "animate-leave"
                  } max-w-sm w-full bg-white border border-green-100 shadow-lg shadow-green-100/50 rounded-2xl pointer-events-auto flex cursor-pointer overflow-hidden`}
                  onClick={() => {
                    toast.dismiss(t.id);
                    router.push(`/?chat=${chat.id}`);
                  }}
                >
                  {/* Green left accent */}
                  <div className="w-1 shrink-0 bg-gradient-to-b from-green-400 to-emerald-500" />
                  <div className="flex-1 p-3.5">
                    <p className="text-sm font-semibold text-gray-900">{chatName}</p>
                    <p className="mt-0.5 text-xs text-gray-500 truncate">{messageText}</p>
                  </div>
                  <div className="flex items-center pr-3">
                    <svg className="h-4 w-4 text-gray-300" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" d="m9 18 6-6-6-6" />
                    </svg>
                  </div>
                </div>
              ),
              { duration: 4500 }
            );
          }
        }
        lastMessageTimes.current[chat.id] = currentLastTime;
      }
    });
  }, [chats, user, params, pathname, router]);

  return null;
}

export function GlobalNotifications() {
  return <NotificationListener />;
}
