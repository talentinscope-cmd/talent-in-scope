import { createClient } from '@supabase/supabase-js';

// A password-reset email lands with #...type=recovery in the URL. Read it
// before createClient, which consumes and clears the hash.
export const openedFromRecoveryLink =
  typeof window !== 'undefined' && /type=recovery/.test(window.location.hash);

// Shared by the dashboard and the presentation pages.
export const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY
);

export const DECK_ENDPOINT = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/deck`;
