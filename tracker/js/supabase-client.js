// The single shared Supabase client for the whole app.
// The library version is pinned on purpose so a future release can't change
// behavior underneath us. Bump it deliberately and test.

import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.119.2/+esm';
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from './config.js';

// By default the library saves the session in the browser and refreshes it
// automatically, which is what keeps you signed in between visits.
export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
