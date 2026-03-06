import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

// ─────────────────────────────────────────────────────
// ⚠️  REEMPLAZA estos valores con los de tu proyecto
//     Supabase: Settings → API → Project URL y anon key
// ─────────────────────────────────────────────────────
const SUPABASE_URL  = 'https://rrndnaicssfhpnvjrtvx.supabase.co';
const SUPABASE_ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJybmRuYWljc3NmaHBudmpydHZ4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzE4NzIzNDgsImV4cCI6MjA4NzQ0ODM0OH0.lYErqI28e45_gvhFq3qWJm2NER8qTIXU3-sJcWbqGUg';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON, {
  auth: {
    storage:            AsyncStorage,
    autoRefreshToken:   true,
    persistSession:     true,
    detectSessionInUrl: false,
  },
});
