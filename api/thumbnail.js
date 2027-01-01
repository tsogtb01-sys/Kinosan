const CUSTOM_POSTERS = {
  // "3cedcb2d-9ad5-4d92-abf5-cd9721c93e9e": "https://YOUR_POSTER_URL.jpg",
};

function sanitizeHttpUrl(raw) {
  const value = String(raw || "").trim();
  if (!value) return "";
  try {
    const parsed = new URL(value);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
  } catch {}
  return "";
}

async function fetchSupabasePosterUrl(videoId) {
  const supabaseUrl = (process.env.SUPABASE_URL || "").replace(/\/$/, "");
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey || !videoId) return "";

  try {
    const endpoint = `${supabaseUrl}/rest/v1/movie_meta?select=poster_url&bunny_video_id=eq.${encodeURIComponent(videoId)}&limit=1`;
    const r = await fetch(endpoint, {
      headers: {
        Authorization: `Bearer ${serviceKey}`,
        apikey: serviceKey,
      },
      cache: "no-store",
    });
    if (!r.ok) return "";
    const rows = await r.json().catch(() => []);
    if (Array.isArray(rows) && rows[0]?.poster_url) {
      return sanitizeHttpUrl(rows[0].poster_url);
    }
  } catch {}
  return "";
}

export default async function handler(req, res) {
  const libraryId = process.env.BUNNY_STREAM_LIBRARY_ID || "857768";
  const apiKey = process.env.BUNNY_STREAM_API_KEY;
  const pullZone = process.env.BUNNY_STREAM_CDN_HOSTNAME || `vz-${libraryId}.b-cdn.net`;

  const videoId = String(req.query?.id || "").trim();
  const posterParam = sanitizeHttpUrl(req.query?.poster || "");

  if (!videoId && !posterParam) {
    return res.status(400).json({ error: "id is required" });
  }

  let customUrl = posterParam || sanitizeHttpUrl(CUSTOM_POSTERS[videoId] || "");
  if (!customUrl && videoId) {
    customUrl = await fetchSupabasePosterUrl(videoId);
  }

  if (!apiKey && !customUrl) {
    return res.status(500).json({ error: "Missing BUNNY_STREAM_API_KEY" });
  }

  if (customUrl) {
    try {
      const posterRes = await fetch(customUrl, { cache: "no-store" });
      if (posterRes.ok) {
        const buf = Buffer.from(await posterRes.arrayBuffer());
        res.setHeader("Content-Type", posterRes.headers.get("content-type") || "image/jpeg");
        res.setHeader("Cache-Control", "public, max-age=60, s-maxage=60, stale-while-revalidate=300");
        return res.status(200).send(buf);
      }
    } catch {}
    // customUrl ажиллахгүй бол доорх Bunny thumbnail fallback руу үргэлжлүүлнэ
  }

  let video = {};
  if (apiKey && videoId) {
    const r = await fetch(
      `https://video.bunnycdn.com/library/${libraryId}/videos/${encodeURIComponent(videoId)}`,
      { headers: { AccessKey: apiKey }, cache: "no-store" }
    );
    if (!r.ok) {
      return res.status(r.status).end();
    }
    video = await r.json().catch(() => ({}));
  }

  const thumbName = String(video?.thumbnailFileName || "thumbnail.jpg").trim();
  const candidates = [
    video?.thumbnailUrl,
    `https://${pullZone}/${videoId}/${thumbName}`,
    `https://${pullZone}/${videoId}/thumbnail.jpg`,
  ].filter(Boolean);

  for (const url of [...new Set(candidates)]) {
    try {
      const imgRes = await fetch(url, { cache: "no-store" });
      if (imgRes.ok) {
        const buf = Buffer.from(await imgRes.arrayBuffer());
        res.setHeader("Content-Type", imgRes.headers.get("content-type") || "image/jpeg");
        res.setHeader("Cache-Control", "public, max-age=60, s-maxage=60, stale-while-revalidate=300");
        return res.status(200).send(buf);
      }
    } catch {}
  }

  return res.status(404).end();
}
