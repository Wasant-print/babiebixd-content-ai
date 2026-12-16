import { createClient } from "npm:@supabase/supabase-js@2";

async function rpc(req: Request, name: string) {
  const key = req.headers.get("apikey") ?? Deno.env.get("SUPABASE_ANON_KEY")!;
  const token = req.headers.get("Authorization") ?? "";
  const headers: Record<string, string> = token.startsWith("Bearer eyJ") ? { Authorization: token } : {};
  const client = createClient(Deno.env.get("SUPABASE_URL")!, key, {
    auth: { persistSession: false },
    global: { headers },
  });
  const { data, error } = await client.rpc(name);
  return !error && data === true;
}

export const accessAllowed = (req: Request) => rpc(req, "access_allowed");
export const isOwner = (req: Request) => rpc(req, "is_owner");
