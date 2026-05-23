import { createBrowserClient } from "@supabase/ssr";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!.trim();
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!.trim();

// createBrowserClient automatically syncs the user's session into secure cookies
export const supabase = createBrowserClient(supabaseUrl, supabaseAnonKey);
