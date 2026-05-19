"use client";

import { useProfileById } from "@/hooks/useProfileById";
import { Avatar } from "@/components/Avatar";
import { formatDistanceToNow } from "date-fns";
import { useState } from "react";
import { MediaGallery } from "@/components/chat/MediaGallery";
import { TTLSetting } from "@/components/chat/TTLSetting";
import type { Chat } from "@/types";

interface Props {
  uid: string;
  chat?: Chat;
  onClose: () => void;
}

/**
 * Slide-in panel showing a user's profile (like Telegram's user info panel).
 */
export function UserProfilePanel({ uid, chat, onClose }: Props) {
  const { data: profile, isLoading } = useProfileById(uid);
  const [tab, setTab] = useState<"overview" | "media">("overview");

  return (
    <div className="flex h-full w-80 flex-col border-l border-green-100 bg-white">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-green-100 px-4 py-3 shrink-0 bg-white shadow-sm">
        <h3 className="text-sm font-semibold text-gray-800">User Info</h3>
        <button
          onClick={onClose}
          className="flex h-8 w-8 items-center justify-center rounded-lg text-gray-400 hover:bg-green-50 hover:text-gray-600 cursor-pointer transition-colors"
        >
          <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      {isLoading || !profile ? (
        <div className="flex flex-1 items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-green-200 border-t-green-500" />
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto">
          {/* Avatar + name hero */}
          <div className="flex flex-col items-center px-6 py-8 bg-gradient-to-b from-green-50 to-white border-b border-green-100">
            <Avatar src={profile.avatarUrl} name={profile.displayName} size={24} />
            <h2 className="mt-4 text-lg font-bold text-gray-900 text-center">
              {profile.displayName}
            </h2>
            <p className="mt-0.5 text-sm text-green-600 font-medium">@{profile.username}</p>
            {profile.isOnline ? (
              <span className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-green-100 px-2.5 py-1 text-xs font-medium text-green-700">
                <span className="h-1.5 w-1.5 rounded-full bg-green-500 animate-pulse" />
                Online
              </span>
            ) : profile.lastSeen ? (
              <p className="mt-2 text-xs text-gray-400 text-center">
                last seen {formatDistanceToNow(profile.lastSeen.toDate(), { addSuffix: true })}
              </p>
            ) : null}
          </div>

            {chat && (
              <div className="flex border-b border-green-100 bg-white px-2 mt-2">
                <button
                  onClick={() => setTab("overview")}
                  className={`flex-1 py-2.5 text-xs font-medium text-center border-b-2 transition-colors cursor-pointer ${
                    tab === "overview" ? "border-green-500 text-green-700" : "border-transparent text-gray-500 hover:text-gray-700"
                  }`}
                >
                  Overview
                </button>
                <button
                  onClick={() => setTab("media")}
                  className={`flex-1 py-2.5 text-xs font-medium text-center border-b-2 transition-colors cursor-pointer ${
                    tab === "media" ? "border-green-500 text-green-700" : "border-transparent text-gray-500 hover:text-gray-700"
                  }`}
                >
                  Media
                </button>
              </div>
            )}

          {/* Tab Content */}
          {tab === "overview" ? (
            <div className="px-5 py-5 space-y-5">
              <div>
                <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-widest mb-1">Email</p>
                <p className="text-sm text-gray-700">{profile.email}</p>
              </div>
              <div>
                <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-widest mb-1">Username</p>
                <p className="text-sm text-gray-700">@{profile.username}</p>
              </div>
              {profile.status && (
                <div>
                  <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-widest mb-1">Status</p>
                  <p className="text-sm text-gray-700">{profile.status}</p>
                </div>
              )}
              {chat && (
                <div className="pt-2 border-t border-green-50 mt-4">
                  <h4 className="text-[11px] font-semibold text-gray-400 uppercase tracking-widest mb-3">
                    Settings
                  </h4>
                  <TTLSetting chatId={chat.id} currentTTL={chat.ttlTimer} />
                </div>
              )}
            </div>
          ) : (
            chat && <MediaGallery chatId={chat.id} />
          )}
        </div>
      )}
    </div>
  );
}
