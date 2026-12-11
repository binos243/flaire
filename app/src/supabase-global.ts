import { createClient } from '@supabase/supabase-js';

declare global {
  interface Window {
    supabase: { createClient: typeof createClient };
  }
}

// Les anciens scripts attendent window.supabase.createClient au chargement.
window.supabase = { createClient };
