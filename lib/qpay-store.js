import crypto from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

export function getSupabase() {
  if (!supabaseUrl || !supabaseKey) {
    throw new Error("SUPABASE_URL эсвэл SUPABASE_SERVICE_ROLE_KEY тохируулаагүй байна.");
  }
  return createClient(supabaseUrl, supabaseKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export function normalizeContact(contact) {
  return String(contact || "").replace(/\D/g, "").slice(0, 32);
}

export function verifyWebhookSignature(rawBody, signatureHeader, secret) {
  if (!secret) return true;
  if (!signatureHeader) return false;

  const expected = crypto
    .createHmac("sha256", secret)
    .update(rawBody)
    .digest("hex");

  const actual = String(signatureHeader).replace(/^sha256=/i, "").trim();
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(actual, "utf8");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export async function getInvoiceRecord(invoiceId) {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("qpay_invoices")
    .select("*")
    .eq("invoice_id", String(invoiceId))
    .maybeSingle();

  if (error) throw error;
  return data || null;
}

export async function saveInvoiceMeta(invoiceId, meta) {
  const supabase = getSupabase();
  const row = {
    invoice_id: String(invoiceId),
    order_id: String(meta.orderId || `inv_${invoiceId}`),
    contact: normalizeContact(meta.contact),
    kind: meta.type || meta.kind || "movie",
    target_id: String(meta.targetId || meta.planId || meta.seriesId || meta.movieId || "unknown"),
    episode_number:
      meta.episodeNumber && Number.isInteger(Number(meta.episodeNumber))
        ? Number(meta.episodeNumber)
        : null,
    amount: Math.max(1, Math.floor(Number(meta.amount || 0))),
    status: String(meta.status || "PENDING").toUpperCase(),
  };

  const { data, error } = await supabase
    .from("qpay_invoices")
    .upsert(row, { onConflict: "invoice_id", ignoreDuplicates: false })
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function updateInvoiceStatus(invoiceId, status) {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("qpay_invoices")
    .update({ status: String(status || "PENDING").toUpperCase() })
    .eq("invoice_id", String(invoiceId))
    .select()
    .maybeSingle();

  if (error) throw error;
  return data || null;
}

export async function grantEntitlementIdempotent({
  invoiceId,
  amount = 0,
  source = "status",
  meta = {},
}) {
  const supabase = getSupabase();
  const cleanInvoiceId = String(invoiceId);
  const nowIso = new Date().toISOString();

  // 1. Нэг л удаа granted_at тавих атомик шинэчлэлт (race condition хамгаалалт)
  const { data: claimed, error: claimErr } = await supabase
    .from("qpay_invoices")
    .update({
      status: "PAID",
      paid_at: nowIso,
      granted_at: nowIso,
      grant_source: source,
    })
    .eq("invoice_id", cleanInvoiceId)
    .is("granted_at", null)
    .select("*")
    .maybeSingle();

  if (claimErr) throw claimErr;

  // Хэрэв аль хэдийн granted_at тавигдсан бол давхар эрх олгохгүй
  if (!claimed) {
    const existing = await getInvoiceRecord(cleanInvoiceId);
    return {
      granted: false,
      alreadyGranted: Boolean(existing?.granted_at),
      record: existing,
    };
  }

  const contact = normalizeContact(claimed.contact || meta.contact);
  const kind = claimed.kind || meta.type || "movie";
  const targetId = String(claimed.target_id || meta.planId || meta.seriesId || meta.movieId || "");

  let entitlement = null;

  if (contact && targetId) {
    if (kind === "plan") {
      const durationsMs = {
        "7d": 7 * 86400e3,
        "1m": 30 * 86400e3,
        "3m": 90 * 86400e3,
      };

      const { data: prevPlan } = await supabase
        .from("user_entitlements")
        .select("*")
        .eq("contact", contact)
        .eq("kind", "plan")
        .eq("target_id", "active_plan")
        .maybeSingle();

      const isPermanent = Boolean(targetId === "perm" || prevPlan?.is_permanent);
      let expiresAt = null;

      if (!isPermanent && durationsMs[targetId]) {
        const nowMs = Date.now();
        const prevMs = prevPlan?.expires_at ? new Date(prevPlan.expires_at).getTime() : 0;
        const baseMs = Math.max(nowMs, Number.isFinite(prevMs) ? prevMs : 0);
        expiresAt = new Date(baseMs + durationsMs[targetId]).toISOString();
      }

      const { data: upserted, error: entErr } = await supabase
        .from("user_entitlements")
        .upsert(
          {
            contact,
            kind: "plan",
            target_id: "active_plan",
            expires_at: expiresAt,
            is_permanent: isPermanent,
            source_invoice: cleanInvoiceId,
          },
          { onConflict: "contact,kind,target_id" }
        )
        .select()
        .single();

      if (entErr) throw entErr;
      entitlement = upserted;
    } else {
      const { data: upserted, error: entErr } = await supabase
        .from("user_entitlements")
        .upsert(
          {
            contact,
            kind,
            target_id: targetId,
            expires_at: null,
            is_permanent: true,
            source_invoice: cleanInvoiceId,
          },
          { onConflict: "contact,kind,target_id" }
        )
        .select()
        .single();

      if (entErr) throw entErr;
      entitlement = upserted;
    }
  }

  return {
    granted: true,
    alreadyGranted: false,
    record: { ...claimed, amount: Number(amount) || claimed.amount },
    entitlement,
  };
}

export async function checkUserEntitlement({ contact, movieId, seriesId }) {
  const supabase = getSupabase();
  const cleanContact = normalizeContact(contact);
  if (!cleanContact) return { hasAccess: false, reason: "NO_CONTACT" };

  const { data, error } = await supabase
    .from("user_entitlements")
    .select("*")
    .eq("contact", cleanContact);

  if (error) throw error;
  const rows = Array.isArray(data) ? data : [];
  const nowMs = Date.now();

  const plan = rows.find((r) => r.kind === "plan");
  if (plan) {
    if (plan.is_permanent) return { hasAccess: true, reason: "PERMANENT_PLAN", entitlement: plan };
    if (plan.expires_at && new Date(plan.expires_at).getTime() > nowMs) {
      return { hasAccess: true, reason: "ACTIVE_PLAN", entitlement: plan };
    }
  }

  if (movieId) {
    const movie = rows.find((r) => r.kind === "movie" && r.target_id === String(movieId));
    if (movie) return { hasAccess: true, reason: "PURCHASED_MOVIE", entitlement: movie };
  }

  if (seriesId) {
    const series = rows.find((r) => r.kind === "series" && r.target_id === String(seriesId));
    if (series) return { hasAccess: true, reason: "PURCHASED_SERIES", entitlement: series };
  }

  return { hasAccess: false, reason: "NOT_ENTITLED" };
}
