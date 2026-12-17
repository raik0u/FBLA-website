const SUPABASE_URL = "https://COVA.supabase.co";
const SUPABASE_KEY = "sb_publishable_WvVDGRyF36L7wSGpbUgX3w_BFdWd-_2";

// "db" avoids shadowing the global "supabase" object from the CDN.
const db = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);