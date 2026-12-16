
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-import-secret",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const jsonResponse = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

type AnalyticsRow = {
  date: string;
  video_views: number;
  profile_views: number;
  likes: number;
  comments: number;
  shares: number;
};

const fields = [
  "video_views",
  "profile_views",
  "likes",
  "comments",
  "shares",
] as const;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  const importSecret = Deno.env.get("IMPORT_SECRET");
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

  if (!importSecret || !supabaseUrl || !serviceRoleKey) {
    return jsonResponse({ error: "Server configuration missing" }, 500);
  }

  if (req.headers.get("x-import-secret") !== importSecret) {
    return jsonResponse({ error: "Unauthorized" }, 401);
  }

  try {
    const body = await req.json();
    const rows = body.rows;
    const overwriteDates = body.overwriteDates ?? [];

    if (!Array.isArray(rows) || !Array.isArray(overwriteDates)) {
      return jsonResponse({ error: "Invalid request format" }, 400);
    }

    if (rows.length === 0 || rows.length > 1000) {
      return jsonResponse({ error: "Rows must contain 1–1000 records" }, 400);
    }

    const seenDates = new Set<string>();

    for (const row of rows) {
      if (!row || typeof row.date !== "string" ||
          !/^\d{4}-\d{2}-\d{2}$/.test(row.date)) {
        return jsonResponse({ error: "Invalid date format" }, 400);
      }

      const parsedDate = new Date(`${row.date}T00:00:00Z`);
      if (
        Number.isNaN(parsedDate.getTime()) ||
        parsedDate.toISOString().slice(0, 10) !== row.date
      ) {
        return jsonResponse({ error: `Invalid date: ${row.date}` }, 400);
      }

      if (seenDates.has(row.date)) {
        return jsonResponse({ error: `Duplicate date in CSV: ${row.date}` }, 400);
      }
      seenDates.add(row.date);

      for (const field of fields) {
        if (
          !Number.isInteger(row[field]) ||
          !Number.isSafeInteger(row[field])
        ) {
          return jsonResponse({
            error: `Invalid ${field} value on ${row.date}`,
          }, 400);
        }
      }
    }

    if (
      overwriteDates.some(
        (date: unknown) => typeof date !== "string" || !seenDates.has(date),
      )
    ) {
      return jsonResponse({
        error: "overwriteDates must contain dates included in rows",
      }, 400);
    }

    const supabase = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false },
    });

    const dates = rows.map((row: AnalyticsRow) => row.date);

    const { data: existing, error: selectError } = await supabase
      .from("daily_account_analytics")
      .select("date, video_views, profile_views, likes, comments, shares")
      .in("date", dates);

    if (selectError) {
      return jsonResponse({ error: selectError.message }, 500);
    }

    const existingByDate = new Map(
      (existing ?? []).map((row) => [row.date, row]),
    );

    const overwriteSet = new Set(overwriteDates);

    const insertedRows: AnalyticsRow[] = [];
    const updatedRows: AnalyticsRow[] = [];
    const conflicts: Array<{
      date: string;
      existing: unknown;
      incoming: AnalyticsRow;
    }> = [];
    const unchanged: string[] = [];

    for (const row of rows as AnalyticsRow[]) {
      const old = existingByDate.get(row.date);

      if (!old) {
        insertedRows.push(row);
        continue;
      }

      const isSame = fields.every((field) => old[field] === row[field]);

      if (isSame) {
        unchanged.push(row.date);
        continue;
      }

      if (overwriteSet.has(row.date)) {
        updatedRows.push(row);
      } else {
        conflicts.push({
          date: row.date,
          existing: old,
          incoming: row,
        });
      }
    }

    if (insertedRows.length > 0) {
      const { error } = await supabase
        .from("daily_account_analytics")
        .insert(insertedRows);

      if (error) {
        return jsonResponse({ error: error.message }, 500);
      }
    }

    if (updatedRows.length > 0) {
      const { error } = await supabase
        .from("daily_account_analytics")
        .upsert(updatedRows, { onConflict: "date" });

      if (error) {
        return jsonResponse({ error: error.message }, 500);
      }
    }

    return jsonResponse({
      success: true,
      summary: {
        received: rows.length,
        inserted: insertedRows.length,
        updated: updatedRows.length,
        unchanged: unchanged.length,
        conflicts: conflicts.length,
      },
      conflicts,
      unchanged,
    });
  } catch (error) {
    return jsonResponse({
      error: error instanceof Error ? error.message : "Unexpected error",
    }, 500);
  }
});
