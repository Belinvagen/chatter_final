"use client";

import { createContext, useEffect, useState, type ReactNode } from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { createUserProfile } from "@/lib/users";
import type { AuthContextValue } from "@/types";

export const AuthContext = createContext<AuthContextValue | null>(null);

interface Props {
  children: ReactNode;
}

export function AuthProvider({ children }: Props) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        // Build a safe username from the email prefix — strip anything that
        // isn't a letter, digit, or underscore, then ensure minimum length.
        const rawPrefix = firebaseUser.email?.split("@")[0] ?? "user";
        const safePrefix = rawPrefix.replace(/[^a-z0-9_]/gi, "").toLowerCase();
        const emailLocal =
          safePrefix.length >= 3
            ? safePrefix
            : safePrefix + firebaseUser.uid.slice(0, 5);
        try {
          await createUserProfile(
            firebaseUser.uid,
            firebaseUser.email ?? "",
            firebaseUser.displayName ?? emailLocal,
            emailLocal,
            firebaseUser.photoURL
          );
        } catch (err) {
          // Non-fatal — log and continue
          console.error("Failed to auto-create user profile", err);
        }
      }
      setUser(firebaseUser);
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading }}>
      {children}
    </AuthContext.Provider>
  );
}
