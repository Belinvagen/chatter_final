"use client";

import { useState, useRef, useEffect, type FormEvent } from "react";
import Image from "next/image";
import { useAuth } from "@/hooks/useAuth";
import { useContactsList } from "@/hooks/useContactsList";
import { searchUsersByUsername } from "@/lib/users";
import { getUserProfile } from "@/lib/users";
import { createGroup } from "@/lib/groups";
import { Avatar } from "@/components/Avatar";
import type { Chat, UserProfile, ParticipantInfo } from "@/types";
import toast from "react-hot-toast";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onGroupCreated: (chat: Chat) => void;
}

export function CreateGroupModal({ isOpen, onClose, onGroupCreated }: Props) {
  const { user } = useAuth();
  const { data: savedContacts = [] } = useContactsList();

  const [step, setStep] = useState<"info" | "members">("info");
  const [name, setName] = useState("");
  const [isSuperGroup, setIsSuperGroup] = useState(false);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Member search
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<UserProfile[]>([]);
  const [selectedMembers, setSelectedMembers] = useState<UserProfile[]>([]);
  const [searching, setSearching] = useState(false);
  const [creating, setCreating] = useState(false);

  const selectedIds = new Set(selectedMembers.map((m) => m.uid));

  // Real-time search as user types
  useEffect(() => {
    if (step !== "members") return;
    const trimmed = searchQuery.trim().replace(/^@/, "");

    if (!trimmed) {
      setSearchResults([]);
      return;
    }

    setSearching(true);
    const timer = setTimeout(async () => {
      try {
        const results = await searchUsersByUsername(trimmed);
        setSearchResults(
          results.filter((p) => p.uid !== user?.uid && !selectedIds.has(p.uid))
        );
      } catch {
        /* silent */
      } finally {
        setSearching(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchQuery, step]);

  // Contacts not yet selected (shown when search is empty)
  const contactProfilesToShow = savedContacts
    .filter((c) => c.uid !== user?.uid && !selectedIds.has(c.uid))
    .map((c) => ({
      uid: c.uid,
      displayName: c.customName,
      username: c.username,
      avatarUrl: c.avatarUrl ?? "",
      email: "",
      status: "",
      createdAt: 0,
      updatedAt: 0,
    } as UserProfile));

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Please select an image file.");
      return;
    }
    setAvatarFile(file);
    setAvatarPreview(URL.createObjectURL(file));
  };

  const addMember = (profile: UserProfile) => {
    setSelectedMembers((prev) => [...prev, profile]);
    setSearchResults((prev) => prev.filter((p) => p.uid !== profile.uid));
    setSearchQuery("");
  };

  const removeMember = (uid: string) => {
    setSelectedMembers((prev) => prev.filter((m) => m.uid !== uid));
  };

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || !name.trim() || selectedMembers.length === 0) return;

    setCreating(true);
    try {
      const currentProfile = await getUserProfile(user.uid);

      const participantInfoMap: Record<string, ParticipantInfo> = {};
      participantInfoMap[user.uid] = {
        displayName: currentProfile?.displayName ?? user.displayName ?? "User",
        avatarUrl: currentProfile?.avatarUrl ?? "",
      };
      for (const member of selectedMembers) {
        participantInfoMap[member.uid] = {
          displayName: member.displayName,
          avatarUrl: member.avatarUrl,
        };
      }

      const memberUids = selectedMembers.map((m) => m.uid);
      const chat = await createGroup(
        name.trim(),
        user.uid,
        memberUids,
        participantInfoMap,
        isSuperGroup,
        avatarFile
      );

      onGroupCreated(chat);
      handleClose();
      toast.success("Group created!");
    } catch {
      toast.error("Failed to create group.");
    } finally {
      setCreating(false);
    }
  };

  const handleClose = () => {
    onClose();
    setStep("info");
    setName("");
    setIsSuperGroup(false);
    setAvatarFile(null);
    setAvatarPreview(null);
    setSearchQuery("");
    setSearchResults([]);
    setSelectedMembers([]);
  };

  if (!isOpen) return null;

  const showContacts = !searchQuery.trim() && contactProfilesToShow.length > 0;
  const showResults = searchQuery.trim() && searchResults.length > 0;
  const showEmpty = searchQuery.trim() && !searching && searchResults.length === 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-green-100 bg-white p-6 mx-4 animate-fade-in-up max-h-[90vh] flex flex-col shadow-xl shadow-green-100/50">
        {/* Header */}
        <div className="flex items-center justify-between mb-5 shrink-0">
          <div className="flex items-center gap-3">
            {step === "members" && (
              <button
                onClick={() => setStep("info")}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-gray-400 hover:bg-gray-100 hover:text-gray-600 cursor-pointer transition-colors"
              >
                <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5 8.25 12l7.5-7.5" />
                </svg>
              </button>
            )}
            <h2 className="text-lg font-semibold text-gray-900">
              {step === "info" ? "New Group" : "Add Members"}
            </h2>
          </div>
          <button
            onClick={handleClose}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-gray-400 hover:bg-gray-100 hover:text-gray-600 cursor-pointer transition-colors"
          >
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {step === "info" ? (
          /* ── Step 1: Group info ── */
          <div className="space-y-5">
            {/* Group avatar */}
            <div className="flex flex-col items-center gap-3">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="group relative h-20 w-20 rounded-full overflow-hidden cursor-pointer"
              >
                {avatarPreview ? (
                  <Image src={avatarPreview} alt="Group avatar" fill className="object-cover" unoptimized />
                ) : (
                  <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-green-500 to-emerald-600 text-2xl font-bold text-white">
                    {name?.[0]?.toUpperCase() ?? "G"}
                  </div>
                )}
                <div className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 transition-opacity group-hover:opacity-100">
                  <svg className="h-6 w-6 text-white" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6.827 6.175A2.31 2.31 0 0 1 5.186 7.23c-.38.054-.757.112-1.134.175C2.999 7.58 2.25 8.507 2.25 9.574V18a2.25 2.25 0 0 0 2.25 2.25h15A2.25 2.25 0 0 0 21.75 18V9.574c0-1.067-.75-1.994-1.802-2.169a47.865 47.865 0 0 0-1.134-.175 2.31 2.31 0 0 1-1.64-1.055l-.822-1.316a2.192 2.192 0 0 0-1.736-1.039 48.774 48.774 0 0 0-5.232 0 2.192 2.192 0 0 0-1.736 1.039l-.821 1.316Z" />
                    <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 12.75a4.5 4.5 0 1 1-9 0 4.5 4.5 0 0 1 9 0Z" />
                  </svg>
                </div>
              </button>
              <input ref={fileInputRef} type="file" accept="image/*" onChange={handleAvatarChange} className="hidden" />
              <p className="text-xs text-gray-400">Click to upload group avatar</p>
            </div>

            {/* Group name */}
            <div>
              <label htmlFor="groupName" className="mb-1.5 block text-sm font-medium text-gray-700">
                Group name
              </label>
              <input
                id="groupName"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="My awesome group"
                className="w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm text-gray-800 placeholder-gray-400 outline-none transition-colors focus:border-green-400 focus:ring-1 focus:ring-green-400/25"
              />
            </div>

            {/* Super Group toggle */}
            <div className="flex items-center justify-between rounded-xl border border-gray-200 bg-gray-50 px-4 py-3">
              <div>
                <p className="text-sm font-medium text-gray-800">Super Group</p>
                <p className="text-xs text-gray-400">Organize messages with topic channels</p>
              </div>
              <button
                type="button"
                onClick={() => setIsSuperGroup(!isSuperGroup)}
                className={`relative h-6 w-11 rounded-full transition-colors cursor-pointer ${
                  isSuperGroup ? "bg-green-500" : "bg-gray-200"
                }`}
              >
                <span
                  className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
                    isSuperGroup ? "translate-x-5" : ""
                  }`}
                />
              </button>
            </div>

            {/* Next button */}
            <button
              onClick={() => name.trim() && setStep("members")}
              disabled={!name.trim()}
              className="w-full rounded-xl bg-gradient-to-r from-green-500 to-emerald-600 px-4 py-3 text-sm font-semibold text-white shadow-md shadow-green-200 transition-all hover:shadow-green-300 hover:brightness-105 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              Next — Add Members
            </button>
          </div>
        ) : (
          /* ── Step 2: Add members ── */
          <form onSubmit={handleCreate} className="flex flex-col flex-1 min-h-0">
            {/* Selected members chips */}
            {selectedMembers.length > 0 && (
              <div className="flex flex-wrap gap-2 mb-4 shrink-0">
                {selectedMembers.map((m) => (
                  <span
                    key={m.uid}
                    className="flex items-center gap-1.5 rounded-full bg-green-100 border border-green-200 px-3 py-1.5"
                  >
                    <span className="text-xs text-green-800 font-medium">{m.displayName}</span>
                    <button
                      type="button"
                      onClick={() => removeMember(m.uid)}
                      className="flex h-4 w-4 items-center justify-center rounded-full text-green-600 hover:text-red-500 cursor-pointer"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}

            {/* Search input (no button) */}
            <div className="relative shrink-0">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-sm text-gray-400">@</span>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value.replace(/[^a-zA-Z0-9_@]/g, ""))}
                placeholder="Search by username…"
                className="w-full rounded-xl border border-gray-200 bg-white pl-8 pr-4 py-3 text-sm text-gray-800 placeholder-gray-400 outline-none transition-colors focus:border-green-400 focus:ring-1 focus:ring-green-400/25"
                autoFocus
              />
              {searching && (
                <div className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 animate-spin rounded-full border-2 border-green-200 border-t-green-500" />
              )}
            </div>

            {/* Results / contacts list */}
            <div className="mt-3 flex-1 overflow-y-auto min-h-0">
              {/* Contacts shown when search is empty */}
              {showContacts && (
                <>
                  <p className="px-3 pb-1 text-[10px] font-semibold text-gray-400 uppercase tracking-widest">Your Contacts</p>
                  {contactProfilesToShow.map((profile) => (
                    <MemberOption key={profile.uid} profile={profile} onAdd={addMember} />
                  ))}
                </>
              )}

              {/* Search results */}
              {showResults && searchResults.map((profile) => (
                <MemberOption key={profile.uid} profile={profile} onAdd={addMember} />
              ))}

              {showEmpty && (
                <p className="py-6 text-center text-sm text-gray-400">No users found for "@{searchQuery}"</p>
              )}

              {!searchQuery.trim() && contactProfilesToShow.length === 0 && (
                <p className="py-6 text-center text-sm text-gray-400">Search by @username to add members</p>
              )}
            </div>

            {/* Create button */}
            <button
              type="submit"
              disabled={creating || selectedMembers.length === 0}
              className="mt-4 w-full rounded-xl bg-gradient-to-r from-green-500 to-emerald-600 px-4 py-3 text-sm font-semibold text-white shadow-md shadow-green-200 transition-all hover:shadow-green-300 hover:brightness-105 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer shrink-0"
            >
              {creating ? "Creating…" : `Create Group (${selectedMembers.length + 1} members)`}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

function MemberOption({ profile, onAdd }: { profile: UserProfile; onAdd: (p: UserProfile) => void }) {
  return (
    <button
      type="button"
      onClick={() => onAdd(profile)}
      className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left transition-all hover:bg-green-50 cursor-pointer"
    >
      <Avatar src={profile.avatarUrl} name={profile.displayName} size={10} />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-gray-800 truncate">{profile.displayName}</p>
        <p className="text-xs text-gray-400 truncate">@{profile.username}</p>
      </div>
      <span className="text-xs text-green-600 font-medium">+ Add</span>
    </button>
  );
}
