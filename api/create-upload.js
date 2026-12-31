import crypto from "crypto";

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).end();

  const adminKey = req.headers["x-admin-key"];
  if (!process.env.ADMIN_API_KEY || adminKey !== process.env.ADMIN_API_KEY) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  const body =
    typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});
  const title = String(body.title || "").trim();
  if (!title) return res.status(400).json({ error: "Title is required" });

  const libraryId =
    process.env.BUNNY_STREAM_LIBRARY_ID ||
    process.env.BUNNY_LIBRARY_ID ||
    "857768";
  const apiKey = process.env.BUNNY_STREAM_API_KEY;

  if (!apiKey) {
    return res.status(500).json({ error: "Missing BUNNY_STREAM_API_KEY" });
  }

  const createRes = await fetch(
    `https://video.bunnycdn.com/library/${libraryId}/videos`,
    {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        AccessKey: apiKey,
      },
      body: JSON.stringify({ title }),
    }
  );

  if (!createRes.ok) {
    const errText = await createRes.text();
    return res.status(502).json({ error: "Bunny create failed", details: errText });
  }

  const video = await createRes.json();
  const videoId = video.guid;
  const expirationTime = Math.floor(Date.now() / 1000) + 86400; // 24 цаг
  const signature = crypto
    .createHash("sha256")
    .update(`${libraryId}${apiKey}${expirationTime}${videoId}`)
    .digest("hex");

  return res.status(200).json({
    videoId,
    libraryId,
    expirationTime,
    signature,
  });
}
