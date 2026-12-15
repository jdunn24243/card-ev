// Authentication: sign in, sign out, and watching the session.

import { supabase } from './supabase-client.js';

/**
 * Sign in with email and password.
 * @returns {Promise<{ error: string | null }>} a message safe to show the user
 */
export async function signIn(email, password) {
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (!error) return { error: null };

  // Supabase reports bad credentials with a 400. Anything else is a
  // network or server problem, so don't blame the password.
  if (error.status === 400) {
    return { error: 'Email or password is incorrect.' };
  }
  console.error('Sign-in failed:', error);
  return { error: "Couldn't sign in. Check your connection and try again." };
}

export async function signOut() {
  const { error } = await supabase.auth.signOut();
  if (error) console.error('Sign-out failed:', error);
}

/**
 * Call `callback(session)` once with the current session (null if signed
 * out) and again whenever the user signs in or out.
 */
export function watchSession(callback) {
  // onAuthStateChange fires INITIAL_SESSION right after subscribing, so one
  // listener covers both the first check and every later change.
  supabase.auth.onAuthStateChange((_event, session) => callback(session));
}
