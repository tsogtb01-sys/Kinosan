export default async function handler(req, res) {
  const supabaseUrl = process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const adminKey = process.env.ADMIN_API_KEY;

  if (!supabaseUrl || !serviceKey) {
    return res.status(500).json({ error: "Missing Supabase env vars" });
  }

  const baseUrl = `${supabaseUrl.replace(/\/$/, "")}/rest/v1/movies`;

  if (req.method === "GET") {
    const r = await fetch(`${baseUrl}?select=*`, {
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
      },
    });
    const data = await r.json();
    return res.status(r.status).json(data);
  }

  const providedKey = req.headers["x-admin-key"];
  if (!adminKey || providedKey !== adminKey) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  if (req.method === "POST") {
    const r = await fetch(baseUrl, {
      method: "POST",
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        "Content-Type": "application/json",
        Prefer: "return=representation",
      },
      body: JSON.stringify(req.body),
    });
    const data = await r.json();
    return res.status(r.status).json(data);
  }

  if (req.method === "DELETE") {
    const id = req.query.id;
    const r = await fetch(`${baseUrl}?id=eq.${encodeURIComponent(id)}`, {
      method: "DELETE",
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
      },
    });
    return res.status(r.status).end();
  }

  return res.status(405).json({ error: "Method not allowed" });
}
