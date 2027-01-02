import { checkUserEntitlement } from "../lib/qpay-store.js";

export default async function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const contact = String(req.query?.contact || "").trim().slice(0, 32);
  const movieId = String(req.query?.movieId || "").trim().slice(0, 64);
  const seriesId = String(req.query?.seriesId || "").trim().slice(0, 64);

  if (!contact) {
    return res.status(400).json({ error: "contact шаардлагатай." });
  }

  try {
    const result = await checkUserEntitlement({ contact, movieId, seriesId });
    res.setHeader("Cache-Control", "no-store");
    return res.status(200).json(result);
  } catch (err) {
    return res.status(500).json({ error: err.message || "Серверийн алдаа." });
  }
}
