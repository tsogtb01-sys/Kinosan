import { getSupabase } from "../lib/qpay-store.js";

export default async function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const adminToken = process.env.ADMIN_API_TOKEN;
  if (adminToken) {
    const authHeader = String(req.headers.authorization || "");
    const bearer = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
    const queryToken = String(req.query?.token || "").trim();
    if (bearer !== adminToken && queryToken !== adminToken) {
      return res.status(401).json({ error: "Unauthorized" });
    }
  }

  try {
    const supabase = getSupabase();
    res.setHeader("Cache-Control", "no-store");

    if (req.query?.view === "finance") {
      const { data, error } = await supabase
        .from("qpay_invoices")
        .select("invoice_id, contact, kind, target_id, amount, status, paid_at, granted_at, created_at")
        .eq("status", "PAID")
        .order("created_at", { ascending: false })
        .limit(1000);

      if (error) throw error;

      return res.status(200).json({ invoices: Array.isArray(data) ? data : [] });
    }

    const { data, error } = await supabase
      .from("app_users")
      .select("contact, name, expires_at, permanent, purchased_ids, updated_at")
      .order("updated_at", { ascending: false });

    if (error) throw error;

    const users = (data || []).map((row) => ({
      contact: row.contact,
      name: row.name,
      expiresAt: Number(row.expires_at || 0),
      permanent: Boolean(row.permanent),
      purchasedIds: Array.isArray(row.purchased_ids) ? row.purchased_ids : [],
      updatedAt: row.updated_at,
    }));

    return res.status(200).json({ users });
  } catch (err) {
    return res.status(500).json({ error: err.message || "Серверийн алдаа." });
  }
}
