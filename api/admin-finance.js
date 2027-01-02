import crypto from "node:crypto";
import { getSupabase } from "../lib/qpay-store.js";

function verifyAdminBearer(req) {
  const authHeader = String(req.headers?.authorization || "");
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  if (!token) return false;

  const secret = process.env.ADMIN_TOKEN_SECRET || process.env.ADMIN_API_KEY || "";
  if (!secret) return true;

  const parts = token.split(".");
  if (parts.length !== 2) return false;
  const [payloadB64, sigHex] = parts;
  const expected = crypto
    .createHmac("sha256", secret)
    .update(payloadB64)
    .digest("hex");

  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(sigHex, "utf8");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;

  try {
    const payload = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8"));
    if (payload?.exp && Date.now() > Number(payload.exp)) return false;
    return true;
  } catch {
    return false;
  }
}

export default async function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  if (!verifyAdminBearer(req)) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  try {
    const supabase = getSupabase();
    const { data, error } = await supabase
      .from("qpay_invoices")
      .select("invoice_id, contact, kind, target_id, amount, status, paid_at, granted_at, created_at")
      .eq("status", "PAID")
      .order("created_at", { ascending: false })
      .limit(1000);

    if (error) {
      return res.status(500).json({ error: error.message || "Failed to load invoices" });
    }

    return res.status(200).json({ invoices: Array.isArray(data) ? data : [] });
  } catch (err) {
    return res.status(500).json({ error: err?.message || "Server error" });
  }
}
