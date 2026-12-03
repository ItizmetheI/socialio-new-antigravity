// Remembers that a visitor came for the free Google profile check-up, so
// signing up (email confirmation, Google sign-in) lands them on the form
// instead of the plain "account ready" page. Same browser via localStorage;
// another device via the account's sign-up metadata.
import type { Session } from "@supabase/supabase-js";

const KEY = "socialio:free-checkup";

export const setCheckupIntent = () => {
  try { localStorage.setItem(KEY, "1"); } catch { /* storage blocked: metadata still carries it */ }
};
export const clearCheckupIntent = () => {
  try { localStorage.removeItem(KEY); } catch { /* nothing to clear */ }
};
export const hasCheckupIntent = (session: Session | null): boolean => {
  try { if (localStorage.getItem(KEY)) return true; } catch { /* fall through */ }
  return session?.user?.user_metadata?.free_checkup === true;
};
