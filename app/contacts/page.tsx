"use client";

import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useContactsList, useInvalidateContacts } from "@/hooks/useContactsList";
import { addContact, removeContact, updateContactName } from "@/lib/contacts";
import { searchUsersByUsername } from "@/lib/users";
import { Avatar } from "@/components/Avatar";
import type { UserProfile } from "@/types";
import toast from "react-hot-toast";

export default function ContactsPage() {
  const { user } = useAuth();
  const { data: contacts = [], isLoading } = useContactsList();
  const invalidate = useInvalidateContacts();

  // Search
  const [query, setQuery] = useState("");
  const [searchResults, setSearchResults] = useState<UserProfile[]>([]);
  const [searching, setSearching] = useState(false);

  // Add contact dialog
  const [addingFor, setAddingFor] = useState<UserProfile | null>(null);
  const [customName, setCustomName] = useState("");
  const [saving, setSaving] = useState(false);

  // Edit contact name
  const [editingUid, setEditingUid] = useState<string | null>(null);
  const [editName, setEditName] = useState("");

  // Real-time search as user types
  useEffect(() => {
    const trimmed = query.trim().replace(/^@/, "");
    if (!trimmed) { setSearchResults([]); return; }

    setSearching(true);
    const timer = setTimeout(async () => {
      try {
        const results = await searchUsersByUsername(trimmed);
        setSearchResults(results.filter((p) => p.uid !== user?.uid));
      } catch { /* silent */ }
      finally { setSearching(false); }
    }, 300);

    return () => clearTimeout(timer);
  }, [query, user]);

  const contactUids = new Set(contacts.map((c) => c.uid));

  const handleAdd = async () => {
    if (!user || !addingFor) return;
    const name = customName.trim() || addingFor.displayName;
    setSaving(true);
    try {
      await addContact(user.uid, {
        uid: addingFor.uid,
        customName: name,
        username: addingFor.username,
        avatarUrl: addingFor.avatarUrl,
      });
      await invalidate();
      toast.success(`${name} added to contacts!`);
      setAddingFor(null);
      setCustomName("");
      setQuery("");
    } catch {
      toast.error("Failed to add contact.");
    } finally {
      setSaving(false);
    }
  };

  const handleRemove = async (contactUid: string, contactName: string) => {
    if (!user) return;
    try {
      await removeContact(user.uid, contactUid);
      await invalidate();
      toast.success(`${contactName} removed from contacts.`);
    } catch {
      toast.error("Failed to remove contact.");
    }
  };

  const handleEditSave = async (contactUid: string) => {
    if (!user || !editName.trim()) return;
    try {
      await updateContactName(user.uid, contactUid, editName.trim());
      await invalidate();
      toast.success("Name updated!");
      setEditingUid(null);
    } catch {
      toast.error("Failed to update name.");
    }
  };

  return (
    <div className="min-h-[calc(100dvh-4rem)] bg-gray-50 px-4 py-8">
      {/* Background glow */}
      <div className="pointer-events-none fixed top-1/4 left-1/2 -translate-x-1/2 h-64 w-64 rounded-full bg-green-300/20 blur-[120px]" />

      <div className="relative mx-auto max-w-2xl">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">Contacts</h1>
          <p className="mt-1 text-sm text-gray-500">
            Add people by @username and give them a custom name.
          </p>
        </div>

        {/* Search bar */}
        <div className="mb-6 relative">
          <div className="pointer-events-none absolute inset-y-0 left-4 flex items-center">
            {searching ? (
              <div className="h-4 w-4 animate-spin rounded-full border-2 border-green-200 border-t-green-500" />
            ) : (
              <svg className="h-4 w-4 text-gray-400" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" d="m21 21-5.197-5.197m0 0A7.5 7.5 0 1 0 5.196 5.196a7.5 7.5 0 0 0 10.607 10.607Z" />
              </svg>
            )}
          </div>
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by @username…"
            className="w-full rounded-2xl border border-gray-200 bg-white pl-11 pr-4 py-3.5 text-sm text-gray-800 placeholder-gray-400 shadow-sm outline-none transition-all focus:border-green-400 focus:ring-2 focus:ring-green-400/20"
          />
        </div>

        {/* Search results */}
        {query.trim() && (
          <div className="mb-6 rounded-2xl border border-gray-200 bg-white shadow-sm overflow-hidden">
            {searchResults.length === 0 && !searching ? (
              <p className="px-5 py-6 text-center text-sm text-gray-400">
                No users found for "{query}"
              </p>
            ) : (
              <ul className="divide-y divide-gray-100">
                {searchResults.map((profile) => {
                  const isContact = contactUids.has(profile.uid);
                  return (
                    <li key={profile.uid} className="flex items-center gap-4 px-5 py-4">
                      <Avatar src={profile.avatarUrl} name={profile.displayName} size={10} />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-gray-900">{profile.displayName}</p>
                        <p className="text-xs text-gray-400">@{profile.username}</p>
                      </div>
                      {isContact ? (
                        <span className="rounded-full bg-green-100 px-3 py-1 text-xs font-medium text-green-700">
                          ✓ In contacts
                        </span>
                      ) : (
                        <button
                          onClick={() => {
                            setAddingFor(profile);
                            setCustomName(profile.displayName);
                          }}
                          className="rounded-xl bg-green-500 px-4 py-2 text-sm font-medium text-white hover:bg-green-600 transition-colors cursor-pointer"
                        >
                          Add
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}

        {/* Add contact dialog */}
        {addingFor && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-sm">
            <div className="w-full max-w-sm mx-4 rounded-2xl bg-white border border-green-100 shadow-xl p-6 animate-fade-in-up">
              <h3 className="text-lg font-bold text-gray-900 mb-1">Add Contact</h3>
              <p className="text-sm text-gray-500 mb-4">
                Give <span className="font-medium text-gray-700">@{addingFor.username}</span> a name you'll remember them by.
              </p>
              <div className="flex items-center gap-3 mb-5">
                <Avatar src={addingFor.avatarUrl} name={addingFor.displayName} size={12} />
                <div>
                  <p className="text-sm font-semibold text-gray-800">{addingFor.displayName}</p>
                  <p className="text-xs text-gray-400">@{addingFor.username}</p>
                </div>
              </div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700">Custom name</label>
              <input
                type="text"
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                placeholder={addingFor.displayName}
                autoFocus
                onKeyDown={(e) => e.key === "Enter" && handleAdd()}
                className="w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm text-gray-800 placeholder-gray-400 outline-none focus:border-green-400 focus:ring-1 focus:ring-green-400/25 mb-4"
              />
              <div className="flex gap-3">
                <button
                  onClick={handleAdd}
                  disabled={saving}
                  className="flex-1 rounded-xl bg-gradient-to-r from-green-500 to-emerald-600 py-2.5 text-sm font-semibold text-white shadow-md shadow-green-200 hover:brightness-105 transition-all disabled:opacity-50 cursor-pointer"
                >
                  {saving ? "Saving…" : "Save Contact"}
                </button>
                <button
                  onClick={() => { setAddingFor(null); setCustomName(""); }}
                  className="flex-1 rounded-xl border border-gray-200 py-2.5 text-sm font-medium text-gray-600 hover:bg-gray-50 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Contacts list */}
        <div className="rounded-2xl border border-gray-200 bg-white shadow-sm overflow-hidden">
          <div className="border-b border-gray-100 px-5 py-3.5 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-gray-700">
              My Contacts
              {contacts.length > 0 && (
                <span className="ml-2 rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-700">
                  {contacts.length}
                </span>
              )}
            </h2>
          </div>

          {isLoading ? (
            <div className="divide-y divide-gray-100">
              {[...Array(4)].map((_, i) => (
                <div key={i} className="flex items-center gap-4 px-5 py-4">
                  <div className="h-10 w-10 rounded-full bg-gray-100 animate-pulse" />
                  <div className="flex-1 space-y-2">
                    <div className="h-3 w-32 rounded bg-gray-100 animate-pulse" />
                    <div className="h-2.5 w-20 rounded bg-gray-100 animate-pulse" />
                  </div>
                </div>
              ))}
            </div>
          ) : contacts.length === 0 ? (
            <div className="flex flex-col items-center py-12 px-4 text-center">
              <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-green-50 border border-green-100">
                <svg className="h-8 w-8 text-green-400" fill="none" viewBox="0 0 24 24" strokeWidth={1.2} stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 19.128a9.38 9.38 0 0 0 2.625.372 9.337 9.337 0 0 0 4.121-.952 4.125 4.125 0 0 0-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 0 1 8.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0 1 11.964-3.07M12 6.375a3.375 3.375 0 1 1-6.75 0 3.375 3.375 0 0 1 6.75 0Zm8.25 2.25a2.625 2.625 0 1 1-5.25 0 2.625 2.625 0 0 1 5.25 0Z" />
                </svg>
              </div>
              <p className="text-sm font-medium text-gray-700">No contacts yet</p>
              <p className="mt-1 text-xs text-gray-400">Search by @username above to add your first contact.</p>
            </div>
          ) : (
            <ul className="divide-y divide-gray-100">
              {contacts.map((contact) => (
                <li key={contact.uid} className="flex items-center gap-4 px-5 py-4">
                  <div className="relative">
                    <Avatar src={contact.avatarUrl} name={contact.customName} size={10} />
                  </div>
                  <div className="min-w-0 flex-1">
                    {editingUid === contact.uid ? (
                      <div className="flex items-center gap-2">
                        <input
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          onKeyDown={(e) => e.key === "Enter" && handleEditSave(contact.uid)}
                          autoFocus
                          className="flex-1 rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-sm text-gray-800 outline-none focus:border-green-400 focus:ring-1 focus:ring-green-400/25"
                        />
                        <button
                          onClick={() => handleEditSave(contact.uid)}
                          className="rounded-lg bg-green-500 px-2.5 py-1.5 text-xs text-white hover:bg-green-600 cursor-pointer transition-colors"
                        >
                          Save
                        </button>
                        <button
                          onClick={() => setEditingUid(null)}
                          className="rounded-lg border border-gray-200 px-2.5 py-1.5 text-xs text-gray-500 hover:bg-gray-50 cursor-pointer"
                        >
                          ✕
                        </button>
                      </div>
                    ) : (
                      <>
                        <p className="text-sm font-semibold text-gray-900">{contact.customName}</p>
                        <p className="text-xs text-gray-400">@{contact.username}</p>
                      </>
                    )}
                  </div>
                  {editingUid !== contact.uid && (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        onClick={() => { setEditingUid(contact.uid); setEditName(contact.customName); }}
                        title="Edit name"
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-gray-400 hover:bg-gray-100 hover:text-gray-600 cursor-pointer transition-colors"
                      >
                        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" d="m16.862 4.487 1.687-1.688a1.875 1.875 0 1 1 2.652 2.652L6.832 19.82a4.5 4.5 0 0 1-1.897 1.13l-2.685.8.8-2.685a4.5 4.5 0 0 1 1.13-1.897L16.863 4.487Zm0 0L19.5 7.125" />
                        </svg>
                      </button>
                      <button
                        onClick={() => handleRemove(contact.uid, contact.customName)}
                        title="Remove contact"
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-gray-400 hover:bg-red-50 hover:text-red-500 cursor-pointer transition-colors"
                      >
                        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" d="m14.74 9-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 0 1-2.244 2.077H8.084a2.25 2.25 0 0 1-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 0 0-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 0 1 3.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 0 0-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 0 0-7.5 0" />
                        </svg>
                      </button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Firestore rules reminder */}
        <p className="mt-6 text-center text-xs text-gray-400">
          Contacts are private and only visible to you.
        </p>
      </div>
    </div>
  );
}
