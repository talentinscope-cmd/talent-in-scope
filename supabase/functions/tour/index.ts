// Anonymous visit counter for the ad link talentinscope.com/tur.
//
// POST (JSON sent as text/plain, so there is no CORS preflight and the last
// report can go out while the page closes):
//
//   { id, language, ref, own, human, seconds, step, cta, form } -> { ok: true }
//
// `id` is a random UUID made on each page load. The other fields are the
// running totals of that visit. The user agent is only used here to tell phone,
// LinkedIn app and crawler apart; neither it nor the IP address is stored.

import { createClient } from "npm:@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MOBILE_RE = /Mobi|Android|iPhone|iPad/i;
const BOT_RE = /bot\b|crawl|spider|slurp|headless|preview|facebookexternalhit|lighthouse/i;

function json(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, "Content-Type": "application/json" },
  });
}

const supabase = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  { auth: { persistSession: false } },
);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json(405, { error: "method_not_allowed" });

  let body: Record<string, unknown>;
  try {
    const text = await req.text();
    if (text.length > 1000) return json(413, { error: "too_large" });
    body = JSON.parse(text);
  } catch {
    return json(400, { error: "bad_request" });
  }

  const seconds = Number(body?.seconds);
  const step = Number(body?.step);
  if (
    typeof body?.id !== "string" || !UUID_RE.test(body.id) ||
    !Number.isFinite(seconds) || seconds < 0 ||
    !Number.isInteger(step) || step < 1 || step > 20
  ) {
    return json(400, { error: "bad_request" });
  }

  const ua = req.headers.get("user-agent") ?? "";
  const source = body.ref === "linkedin" || /LinkedInApp/i.test(ua)
    ? "linkedin"
    : body.ref === "other" ? "other" : "direct";

  const { error } = await supabase.rpc("tour_track", {
    p_id: body.id,
    p_language: body.language === "tr" || body.language === "en" ? body.language : null,
    p_source: source,
    p_device: MOBILE_RE.test(ua) ? "mobile" : "desktop",
    p_own: body.own === true,
    p_bot: BOT_RE.test(ua),
    p_human: body.human === true,
    p_seconds: Math.min(Math.round(seconds), 3600),
    p_step: step,
    p_cta: body.cta === true,
    p_form: body.form === true,
  });
  if (error) {
    console.error("tour_track failed", error);
    return json(500, { error: "server_error" });
  }
  return json(200, { ok: true });
});
