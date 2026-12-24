// Tracked presentation viewer backend (talentinscope.com/sunum/<token>).
//
// POST (body is JSON, sent as text/plain so the browser skips the CORS
// preflight and navigator.sendBeacon / fetch keepalive work on page close):
//
//   { action: "open", token, own }                 -> { viewId, url, title }
//   { action: "ping", viewId, page, seconds, human } -> { ok: true }
//
// "open" checks that the link is active, records a view and returns a
// 10-minute signed URL for the PDF in the private `decks` bucket.
// `own` is a boolean from pages that also report `human`: it marks the admin's
// own visits.
// "ping" adds up to 60 seconds to a page of an open view. `human` is true once
// the page has seen real mouse, touch, wheel or keyboard input.
//
// Secrets: IP_HASH_SALT (optional, defaults to the service role key).
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by the platform.

import { createClient } from "npm:@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const OPENS_PER_IP_10_MIN = 30;
const SIGNED_URL_SECONDS = 600;
const VIEW_MAX_AGE_MS = 12 * 60 * 60 * 1000;
const TOKEN_RE = /^[a-zA-Z0-9_-]{8,64}$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function json(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, "Content-Type": "application/json" },
  });
}

async function sha256(text: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

function clientIp(req: Request): string {
  const xff = req.headers.get("x-forwarded-for") ?? "";
  return xff.split(",")[0].trim() || req.headers.get("cf-connecting-ip") || "unknown";
}

const supabase = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  { auth: { persistSession: false } },
);

async function open(req: Request, token: unknown, own: unknown) {
  if (typeof token !== "string" || !TOKEN_RE.test(token)) return json(404, { error: "not_found" });

  const salt = Deno.env.get("IP_HASH_SALT") || Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const ipHash = await sha256(`${salt}:${clientIp(req)}`);

  const since = new Date(Date.now() - 10 * 60 * 1000).toISOString();
  const { count } = await supabase
    .from("deck_views")
    .select("id", { count: "exact", head: true })
    .eq("ip_hash", ipHash)
    .gte("started_at", since);
  if ((count ?? 0) >= OPENS_PER_IP_10_MIN) return json(429, { error: "rate_limited" });

  const { data: link, error } = await supabase
    .from("deck_links")
    .select("id, active, deck_documents ( title, storage_path )")
    .eq("token", token)
    .maybeSingle();
  if (error) {
    console.error("link lookup failed", error);
    return json(500, { error: "server_error" });
  }
  // deno-lint-ignore no-explicit-any
  const doc = (link as any)?.deck_documents;
  if (!link || !link.active || !doc) return json(404, { error: "not_found" });

  const { data: signed, error: signErr } = await supabase.storage
    .from("decks")
    .createSignedUrl(doc.storage_path, SIGNED_URL_SECONDS);
  if (signErr || !signed) {
    console.error("sign failed", signErr);
    return json(500, { error: "server_error" });
  }

  const ua = (req.headers.get("user-agent") ?? "").slice(0, 500) || null;
  const { data: view, error: viewErr } = await supabase
    .from("deck_views")
    .insert({
      link_id: link.id,
      user_agent: ua,
      ip_hash: ipHash,
      is_own: own === true,
      // Pages loaded before input was measured send no `own`: leave unknown.
      human_input: typeof own === "boolean" ? false : null,
    })
    .select("id")
    .single();
  if (viewErr) {
    console.error("view insert failed", viewErr);
    return json(500, { error: "server_error" });
  }

  return json(200, { viewId: view.id, url: signed.signedUrl, title: doc.title });
}

async function ping(viewId: unknown, page: unknown, seconds: unknown, human: unknown) {
  if (typeof viewId !== "string" || !UUID_RE.test(viewId)) return json(400, { error: "bad_request" });
  const p = Number(page);
  const s = Number(seconds);
  if (!Number.isInteger(p) || p < 1 || p > 1000 || !Number.isFinite(s) || s < 0) {
    return json(400, { error: "bad_request" });
  }

  const { data: view } = await supabase
    .from("deck_views")
    .select("started_at, human_input")
    .eq("id", viewId)
    .maybeSingle();
  if (!view || Date.now() - new Date(view.started_at).getTime() > VIEW_MAX_AGE_MS) {
    return json(404, { error: "not_found" });
  }

  const { error } = await supabase.rpc("deck_track", {
    p_view: viewId,
    p_page: p,
    p_seconds: Math.round(s),
  });
  if (error) {
    console.error("track failed", error);
    return json(500, { error: "server_error" });
  }

  if (human === true && view.human_input === false) {
    const { error: humanErr } = await supabase
      .from("deck_views")
      .update({ human_input: true })
      .eq("id", viewId);
    if (humanErr) console.error("human_input update failed", humanErr);
  }
  return json(200, { ok: true });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json(405, { error: "method_not_allowed" });

  let body: Record<string, unknown>;
  try {
    const text = await req.text();
    if (text.length > 2000) return json(413, { error: "too_large" });
    body = JSON.parse(text);
  } catch {
    return json(400, { error: "bad_request" });
  }

  if (body.action === "open") return open(req, body.token, body.own);
  if (body.action === "ping") return ping(body.viewId, body.page, body.seconds, body.human);
  return json(400, { error: "bad_request" });
});
