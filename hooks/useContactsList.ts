"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { fetchContacts, type ContactEntry } from "@/lib/contacts";

/**
 * Fetches the current user's contacts list from Firestore.
 * Cached by React Query — call `invalidateQueries(["contactsList"])` after mutations.
 */
export function useContactsList() {
  const { user } = useAuth();

  return useQuery<ContactEntry[]>({
    queryKey: ["contactsList", user?.uid],
    queryFn: () => fetchContacts(user!.uid),
    enabled: !!user,
    staleTime: 1000 * 30, // 30 seconds
  });
}

/** Helper to invalidate the contacts cache after add/remove/update */
export function useInvalidateContacts() {
  const qc = useQueryClient();
  const { user } = useAuth();
  return () => qc.invalidateQueries({ queryKey: ["contactsList", user?.uid] });
}
