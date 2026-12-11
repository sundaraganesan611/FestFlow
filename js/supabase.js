
const SUPABASE_URL = "https://ylgovcftzttmhpliytkx.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_lJ7tPyZbvtkLQFrs2USAsA_bJ-efyCQ";

const supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY
);

window.supabaseClient = supabaseClient;

console.log("FestFlow Supabase connected!");
