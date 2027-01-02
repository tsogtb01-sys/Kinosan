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

    res.setHeader("Cache-Control", "no-store");
    return res.status(200).json({ users });
  } catch (err) {
    return res.status(500).json({ error: err.message || "Серверийн алдаа." });
  }
}
