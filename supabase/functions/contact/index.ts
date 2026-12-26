// Landing page contact form ("Bilgi Talep Et" / "Request Information").
//
// POST JSON { email, companyUrl?, profileUrl?, language?, website?, source?, turnstileToken }
//
// 1. Honeypot: `website` is a hidden field; if a bot fills it we pretend success.
// 2. Cloudflare Turnstile token is verified server side (fails closed).
// 3. Rate limit per hashed client IP, plus a global hourly cap.
// 4. Row is stored in public.contact_requests (service role; RLS blocks clients).
// 5. A plain-text notification mail goes to NOTIFY_TO over SMTP (port 465).
//
// Secrets (Supabase Dashboard -> Edge Functions -> Secrets):
//   TURNSTILE_SECRET_KEY  required
//   SMTP_USER             e.g. hello@talentinscope.com (Google Workspace)
//   SMTP_PASS             Google app password for SMTP_USER
//   SMTP_HOST             optional, default smtp.gmail.com
//   NOTIFY_TO             optional, default hello@talentinscope.com
//   IP_HASH_SALT          optional, defaults to the service role key
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by the platform.

import { createClient } from "npm:@supabase/supabase-js@2";
import nodemailer from "npm:nodemailer@6.9.16";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const PER_IP_10_MIN = 3;
const PER_IP_24_H = 10;
const GLOBAL_PER_HOUR = 60;

const EMAIL_RE = /^[^\s@<>()",;:]+@[^\s@<>()",;:]+\.[^\s@<>()",;:]{2,}$/;

function json(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, "Content-Type": "application/json" },
  });
}

function cleanText(v: unknown, max: number): string | null {
  if (typeof v !== "string") return null;
  const s = v.replace(/[\r\n\t\u0000-\u001f\u007f]/g, " ").trim();
  if (!s) return null;
  return s.length > max ? null : s;
}

function cleanUrl(v: unknown): string | null | undefined {
  // undefined = invalid, null = empty
  const s = cleanText(v, 500);
  if (s === null) return typeof v === "string" && v.trim().length > 500 ? undefined : null;
  try {
    const u = new URL(s);
    if (u.protocol !== "https:" && u.protocol !== "http:") return undefined;
    return u.toString();
  } catch {
    return undefined;
  }
}

async function sha256(text: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

function clientIp(req: Request): string {
  const xff = req.headers.get("x-forwarded-for") ?? "";
  return xff.split(",")[0].trim() || req.headers.get("cf-connecting-ip") || "unknown";
}

async function verifyTurnstile(token: string, ip: string): Promise<boolean> {
  const secret = Deno.env.get("TURNSTILE_SECRET_KEY");
  if (!secret) {
    console.error("TURNSTILE_SECRET_KEY is not set; rejecting submission");
    return false;
  }
  const form = new FormData();
  form.append("secret", secret);
  form.append("response", token);
  if (ip !== "unknown") form.append("remoteip", ip);
  try {
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body: form,
    });
    const data = await res.json();
    if (!data.success) console.warn("Turnstile rejected", data["error-codes"]);
    return data.success === true;
  } catch (e) {
    console.error("Turnstile verify failed", e);
    return false;
  }
}

async function sendNotification(row: {
  id: string;
  email: string;
  company_url: string | null;
  profile_url: string | null;
  language: string | null;
  created_at: string;
}): Promise<boolean> {
  const user = Deno.env.get("SMTP_USER");
  const pass = Deno.env.get("SMTP_PASS");
  if (!user || !pass) {
    console.error("SMTP_USER / SMTP_PASS not set; notification not sent");
    return false;
  }
  const to = Deno.env.get("NOTIFY_TO") || "hello@talentinscope.com";
  const transporter = nodemailer.createTransport({
    host: Deno.env.get("SMTP_HOST") || "smtp.gmail.com",
    port: 465, // Supabase Edge Functions block outbound 25 and 587
    secure: true,
    auth: { user, pass },
  });
  const text = [
    "Web sitesinden yeni bir bilgi talebi geldi.",
    "",
    `E-posta:          ${row.email}`,
    `Şirket LinkedIn:  ${row.company_url ?? "-"}`,
    `Kişisel LinkedIn: ${row.profile_url ?? "-"}`,
    `Dil:              ${row.language ?? "-"}`,
    `Zaman (UTC):      ${row.created_at}`,
    `Kayıt no:         ${row.id}`,
    "",
    "Bu e-postayı yanıtlarsanız yanıt doğrudan talep sahibine gider.",
  ].join("\n");
  try {
    await transporter.sendMail({
      from: `"Talent In Scope Web" <${user}>`,
      to,
      replyTo: row.email,
      subject: `Yeni bilgi talebi: ${row.email}`,
      text,
    });
    return true;
  } catch (e) {
    console.error("SMTP send failed", e);
    return false;
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json(405, { error: "method_not_allowed" });

  let body: Record<string, unknown>;
  try {
    const raw = await req.text();
    if (raw.length > 5000) return json(413, { error: "too_large" });
    body = JSON.parse(raw);
  } catch {
    return json(400, { error: "invalid_json" });
  }

  // Honeypot: real users never see this field.
  if (typeof body.website === "string" && body.website.trim() !== "") {
    return json(200, { ok: true });
  }

  const email = cleanText(body.email, 254)?.toLowerCase() ?? null;
  const companyUrl = cleanUrl(body.companyUrl);
  const profileUrl = cleanUrl(body.profileUrl);
  const language = body.language === "tr" || body.language === "en" ? body.language : null;
  const token = typeof body.turnstileToken === "string" ? body.turnstileToken : "";

  if (!email || !EMAIL_RE.test(email)) return json(400, { error: "invalid_email" });
  if (companyUrl === undefined || profileUrl === undefined) return json(400, { error: "invalid_url" });
  if (!companyUrl && !profileUrl) return json(400, { error: "link_required" });
  if (!token || token.length > 2048) return json(400, { error: "captcha_required" });

  const ip = clientIp(req);
  if (!(await verifyTurnstile(token, ip))) return json(403, { error: "captcha_failed" });

  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, serviceKey, {
    auth: { persistSession: false },
  });
  const ipHash = await sha256(`${Deno.env.get("IP_HASH_SALT") || serviceKey}:${ip}`);

  const now = Date.now();
  const since = (ms: number) => new Date(now - ms).toISOString();
  const [ip10, ip24, global1h] = await Promise.all([
    supabase.from("contact_requests").select("id", { count: "exact", head: true })
      .eq("ip_hash", ipHash).gte("created_at", since(10 * 60 * 1000)),
    supabase.from("contact_requests").select("id", { count: "exact", head: true })
      .eq("ip_hash", ipHash).gte("created_at", since(24 * 60 * 60 * 1000)),
    supabase.from("contact_requests").select("id", { count: "exact", head: true })
      .gte("created_at", since(60 * 60 * 1000)),
  ]);
  if (ip10.error || ip24.error || global1h.error) {
    console.error("Rate limit query failed", ip10.error ?? ip24.error ?? global1h.error);
    return json(500, { error: "server_error" });
  }
  if ((ip10.count ?? 0) >= PER_IP_10_MIN || (ip24.count ?? 0) >= PER_IP_24_H ||
      (global1h.count ?? 0) >= GLOBAL_PER_HOUR) {
    return json(429, { error: "rate_limited" });
  }

  const { data: row, error: insertError } = await supabase
    .from("contact_requests")
    .insert({
      email,
      company_url: companyUrl,
      profile_url: profileUrl,
      language,
      source: body.source === "tur" ? "tur" : null, // sent from the ad page /tur
      ip_hash: ipHash,
      user_agent: (req.headers.get("user-agent") ?? "").slice(0, 500) || null,
    })
    .select("id, email, company_url, profile_url, language, created_at")
    .single();
  if (insertError || !row) {
    console.error("Insert failed", insertError);
    return json(500, { error: "server_error" });
  }

  // The request is saved either way; mail is a best-effort notification.
  const sent = await sendNotification(row);
  if (sent) {
    await supabase.from("contact_requests").update({ email_sent: true }).eq("id", row.id);
  }

  return json(200, { ok: true });
});
