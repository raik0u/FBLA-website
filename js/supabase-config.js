// Supabase project address and the public key that is safe to use in the browser.
const SUPABASE_URL = "https://COVA.supabase.co";
const SUPABASE_KEY = "sb_publishable_WvVDGRyF36L7wSGpbUgX3w_BFdWd-_2";

// Make one shared database connection. "db" avoids shadowing the global
// "supabase" object that comes from the CDN.
const db = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);