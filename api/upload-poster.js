export const config = {
  api: { bodyParser: { sizeLimit: "10mb" } },
};

const MAX_POSTER_BYTES = 6 * 1024 * 1024;

const ALLOWED_ORIGINS = new Set([
  "https://mndrama.site",
  "https://www.mndrama.site",
  "https://kinosan.vercel.app",
  "https://www.kinosan.vercel.app",
]);

function isAllowedOrigin(origin) {
  if (!origin) return true;
  if (ALLOWED_ORIGINS.has(origin)) return true;
  try {
    const parsed = new URL(origin);
    return (
      parsed.hostname === "localhost" ||
      parsed.hostname === "127.0.0.1" ||
      parsed.hostname === "mndrama.site" ||
      parsed.hostname.endsWith(".mndrama.site") ||
      (parsed.hostname.endsWith(".vercel.app") &&
        (parsed.hostname.includes("kinosan") || parsed.hostname.includes("mndrama")))
    );
  } catch {
    return false;
  }
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const origin = req.headers.origin || "";
  if (!isAllowedOrigin(origin)) {
    return res.status(403).json({ error: "Forbidden origin" });
  }

  const adminKey = req.headers["x-admin-key"];
  if (!process.env.ADMIN_API_KEY || adminKey !== process.env.ADMIN_API_KEY) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  const supabaseUrl = (process.env.SUPABASE_URL || "").replace(/\/$/, "");
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey) {
    return res.status(500).json({
      error: "SUPABASE_URL эсвэл SUPABASE_SERVICE_ROLE_KEY тохируулаагүй байна.",
    });
  }

  try {
    let body = req.body || {};
    if (typeof req.body === "string") {
      try {
        body = JSON.parse(req.body || "{}");
      } catch {
        return res.status(400).json({ error: "JSON body буруу байна." });
      }
    }

    const rawId = body.bunny_video_id || body.videoId || "poster";
    const dataUrl = String(body.dataUrl || body.base64Data || body.image || "").trim();
    const fileName = String(body.fileName || "");

    if (!dataUrl) {
      return res.status(400).json({ error: "dataUrl эсвэл base64Data шаардлагатай." });
    }

    const cleanId = String(rawId).replace(/[^a-zA-Z0-9_-]/g, "") || "poster";
    const match = dataUrl.match(/^data:(image\/(png|jpeg|jpg|webp));base64,(.+)$/i);

    let mimeType = "image/jpeg";
    let ext = "jpg";
    let base64Payload = "";

    if (match) {
      mimeType = match[1].toLowerCase() === "image/jpg" ? "image/jpeg" : match[1].toLowerCase();
      ext = match[2].toLowerCase() === "jpeg" ? "jpg" : match[2].toLowerCase();
      base64Payload = match[3];
    } else {
      const extMatch = fileName.toLowerCase().match(/\.(png|jpe?g|webp)$/);
      ext = extMatch ? (extMatch[1] === "jpeg" ? "jpg" : extMatch[1]) : "jpg";
      mimeType = ext === "png" ? "image/png" : ext === "webp" ? "image/webp" : "image/jpeg";
      base64Payload = dataUrl.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/i, "");
    }

    base64Payload = base64Payload.replace(/\s+/g, "");
    const buffer = Buffer.from(base64Payload, "base64");
    if (!buffer.length) {
      return res.status(400).json({ error: "Зургийн өгөгдөл хоосон эсвэл буруу байна." });
    }
    if (buffer.length > MAX_POSTER_BYTES) {
      return res.status(413).json({ error: "Постер зургийн хэмжээ 6MB-аас хэтэрсэн байна." });
    }

    const timestamp = Date.now();
    const filePath = `${cleanId}-${timestamp}.${ext}`;

    const uploadRes = await fetch(
      `${supabaseUrl}/storage/v1/object/posters/${encodeURIComponent(filePath)}`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${serviceKey}`,
          apikey: serviceKey,
          "Content-Type": mimeType,
          "cache-control": "public, max-age=31536000, immutable",
          "x-upsert": "true",
        },
        body: buffer,
      }
    );

    if (!uploadRes.ok) {
      const errText = await uploadRes.text().catch(() => "Upload failed");
      return res.status(uploadRes.status).json({ error: errText });
    }

    const publicUrl = `${supabaseUrl}/storage/v1/object/public/posters/${encodeURIComponent(filePath)}`;
    return res.status(200).json({
      ok: true,
      videoId: cleanId,
      poster_url: publicUrl,
      custom_poster_url: publicUrl,
      posterPath: `/posters/${filePath}`,
      updated_at: timestamp,
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || "Upload failed" });
  }
}
