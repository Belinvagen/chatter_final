"use client";

import { useMessages } from "@/hooks/useMessages";
import Image from "next/image";

export function MediaGallery({ chatId }: { chatId: string }) {
  // Pass undefined for topicId to get all messages in the chat
  const { data: messages = [], isLoading } = useMessages(chatId);
  
  const mediaMessages = messages.filter(
    (m) => (m.type === "image" || m.type === "video") && m.fileUrl
  ).reverse(); // Show newest first

  if (isLoading) {
    return <div className="p-4 text-center text-xs text-gray-500">Loading media...</div>;
  }
  
  if (mediaMessages.length === 0) {
    return <div className="p-4 text-center text-xs text-gray-500">No media shared yet.</div>;
  }

  return (
    <div className="grid grid-cols-3 gap-1 p-2">
      {mediaMessages.map((msg) => (
        <a
          key={msg.id}
          href={msg.fileUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="relative aspect-square w-full bg-gray-100 overflow-hidden block hover:opacity-90 transition-opacity"
        >
          {msg.type === "video" && (
            <div className="absolute top-1 right-1 z-10 rounded bg-black/60 px-1 py-0.5 text-[8px] font-medium text-white flex items-center gap-0.5">
              <svg className="w-2 h-2" fill="currentColor" viewBox="0 0 24 24">
                <path d="M4 4h10a2 2 0 0 1 2 2v3.382l4-2.667v10.57l-4-2.667V18a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z"/>
              </svg>
            </div>
          )}
          {msg.type === "image" ? (
            <Image src={msg.fileUrl!} alt="Media" fill className="object-cover" unoptimized />
          ) : (
            <video src={msg.fileUrl!} className="h-full w-full object-cover" />
          )}
        </a>
      ))}
    </div>
  );
}
