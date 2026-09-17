const { createClient } = require('@supabase/supabase-js');
const WebSocket = require('ws');

const SUPABASE_URL = "https://lnwwrzydfpybsecrgiay.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imxud3dyenlkZnB5YnNlY3JnaWF5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjU2NTY5MDEsImV4cCI6MjA4MTIzMjkwMX0.YIlTlPl8MigrQJr9shXT_neIuLSWZzRUTfk9nMg5T4g";

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: { storage: null },
  global: { fetch: fetch },
  realtime: { transport: WebSocket }
});

async function testFixedQuery() {
  console.log("=== TESTING FIXED QUERY (category-applicants.tsx) ===");
  const { data: gccCategory, error: err } = await supabase
    .from("app_applications")
    .select("id, applicant_user_id, full_name, ad_title, phone, nationality_code, experience_years, apply_case, applicant_category, profession_other_title, created_at, views_count, status")
    .in("status", ["pending", "active", "reviewed", "accepted"])
    .eq("applicant_category", "gcc_citizen")
    .order("created_at", { ascending: false });

  if (err) console.error("Fixed Query Error:", err);
  else console.log(`SUCCESS! Returned ${gccCategory ? gccCategory.length : 0} item(s):`, JSON.stringify(gccCategory, null, 2));
}

testFixedQuery();
