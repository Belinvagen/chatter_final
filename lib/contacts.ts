import {
  collection,
  doc,
  setDoc,
  deleteDoc,
  getDocs,
  serverTimestamp,
} from "firebase/firestore";
import { db } from "@/lib/firebase";

/** A single contact entry stored in Firestore */
export interface ContactEntry {
  uid: string;
  /** The custom name the user gave this contact */
  customName: string;
  /** Cached username for search/display */
  username: string;
  /** Cached avatar URL */
  avatarUrl?: string;
  addedAt: ReturnType<typeof serverTimestamp>;
}

/** Add or overwrite a contact with a custom name */
export async function addContact(
  myUid: string,
  contact: Pick<ContactEntry, "uid" | "customName" | "username" | "avatarUrl">
): Promise<void> {
  const ref = doc(db, "contacts", myUid, "list", contact.uid);
  await setDoc(ref, {
    ...contact,
    addedAt: serverTimestamp(),
  });
}

/** Update just the custom name for an existing contact */
export async function updateContactName(
  myUid: string,
  contactUid: string,
  customName: string
): Promise<void> {
  const ref = doc(db, "contacts", myUid, "list", contactUid);
  await setDoc(ref, { customName }, { merge: true });
}

/** Remove a contact */
export async function removeContact(
  myUid: string,
  contactUid: string
): Promise<void> {
  const ref = doc(db, "contacts", myUid, "list", contactUid);
  await deleteDoc(ref);
}

/** Fetch all contacts once (used in initial load) */
export async function fetchContacts(myUid: string): Promise<ContactEntry[]> {
  const ref = collection(db, "contacts", myUid, "list");
  const snap = await getDocs(ref);
  return snap.docs.map((d) => d.data() as ContactEntry);
}
