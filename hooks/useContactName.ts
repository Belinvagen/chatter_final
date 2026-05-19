"use client";

import { useContactsList } from "@/hooks/useContactsList";

/**
 * Returns the custom contact name for a given UID, or null if the user
 * hasn't saved this person as a contact.
 *
 * Usage:
 *   const contactName = useContactName(otherUid);
 *   const displayName = contactName ?? profile?.displayName ?? "Unknown";
 */
export function useContactName(uid: string | undefined): string | null {
  const { data: contacts = [] } = useContactsList();
  if (!uid) return null;
  const entry = contacts.find((c) => c.uid === uid);
  return entry?.customName ?? null;
}
