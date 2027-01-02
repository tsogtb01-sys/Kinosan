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

function isTrustedPosterUrl(rawUrl, supabaseUrl, pullZone) {
  const clean = sanitizeHttpUrl(rawUrl);
  if (!clean) return "";
  try {
    const parsed = new URL(clean);
    const supaHost = supabaseUrl ? new URL(supabaseUrl).hostname : "";
    const allowedHosts = new Set([supaHost, pullZone].filter(Boolean));
    return allowedHosts.has(parsed.hostname) ? clean : "";
  } catch {
    return "";
  }
}

async function fetchSupabasePosterUrl(videoId, supabaseUrl, serviceKey) {
  if (!supabaseUrl || !serviceKey || !videoId) return "";

  const queries = [
    "select=custom_poster_url,poster_url",
    "select=poster_url",
  ];

  for (const selectQuery of queries) {
    try {
      const endpoint =
        `${supabaseUrl}/rest/v1/movie_meta` +
        `?${selectQuery}&bunny_video_id=eq.${encodeURIComponent(videoId)}&limit=1`;
      const r = await fetch(endpoint, {
        headers: {
          Authorization: `Bearer ${serviceKey}`,
          apikey: serviceKey,
        },
        cache: "no-store",
        signal: AbortSignal.timeout(5000),
      });
      if (!r.ok) continue;
      const rows = await r.json().catch(() => []);
      const row = Array.isArray(rows) ? rows[0] : null;
      const found = sanitizeHttpUrl(row?.custom_poster_url || row?.poster_url || "");
      if (found) return found;
    } catch {}
  }

  return "";
}

function sendImage(res, req, buf, contentType, cacheControl) {
  res.setHeader("Content-Type", contentType || "image/jpeg");
  res.setHeader("Cache-Control", cacheControl);
  if (req.method === "HEAD") {
    return res.status(200).end();
  }
  return res.status(200).send(buf);
}

export default async function handler(req, res) {
  if (req.method !== "GET" && req.method !== "HEAD") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const supabaseUrl = (process.env.SUPABASE_URL || "").replace(/\/$/, "");
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const libraryId = process.env.BUNNY_STREAM_LIBRARY_ID || "857768";
  const apiKey = process.env.BUNNY_STREAM_API_KEY;
  const pullZone = process.env.BUNNY_STREAM_CDN_HOSTNAME || `vz-${libraryId}.b-cdn.net`;

  const videoId = String(req.query?.id || "").trim();
  const posterParam = isTrustedPosterUrl(req.query?.poster || "", supabaseUrl, pullZone);

  if (!videoId && !posterParam) {
    return res.status(400).json({ error: "id is required" });
  }

  let customUrl = posterParam || sanitizeHttpUrl(CUSTOM_POSTERS[videoId] || "");
  if (!customUrl && videoId) {
    customUrl = await fetchSupabasePosterUrl(videoId, supabaseUrl, serviceKey);
  }

  if (!apiKey && !customUrl) {
    return res.status(500).json({ error: "Missing BUNNY_STREAM_API_KEY" });
  }

  if (customUrl) {
    try {
      const posterRes = await fetch(customUrl, {
        cache: "no-store",
        signal: AbortSignal.timeout(6000),
      });
      if (posterRes.ok) {
        const buf = Buffer.from(await posterRes.arrayBuffer());
        return sendImage(
          res,
          req,
          buf,
          posterRes.headers.get("content-type") || "image/jpeg",
          "public, max-age=60, s-maxage=60, stale-while-revalidate=300"
        );
      }
    } catch {}
  }

  let video = {};
  if (apiKey && videoId) {
    try {
      const r = await fetch(
        `https://video.bunnycdn.com/library/${libraryId}/videos/${encodeURIComponent(videoId)}`,
        {
          headers: { AccessKey: apiKey },
          cache: "no-store",
          signal: AbortSignal.timeout(6000),
        }
      );
      if (!r.ok) {
        return res.status(r.status).end();
      }
      video = await r.json().catch(() => ({}));
    } catch {
      return res.status(504).end();
    }
  }

  const encodedId = encodeURIComponent(videoId);
  const thumbName = encodeURIComponent(String(video?.thumbnailFileName || "thumbnail.jpg").trim());
  const candidates = [
    sanitizeHttpUrl(video?.thumbnailUrl || ""),
    videoId ? `https://${pullZone}/${encodedId}/${thumbName}` : "",
    videoId ? `https://${pullZone}/${encodedId}/thumbnail.jpg` : "",
  ].filter(Boolean);

  for (const url of [...new Set(candidates)]) {
    try {
      const imgRes = await fetch(url, {
        cache: "no-store",
        signal: AbortSignal.timeout(6000),
      });
      if (imgRes.ok) {
        const buf = Buffer.from(await imgRes.arrayBuffer());
        return sendImage(
          res,
          req,
          buf,
          imgRes.headers.get("content-type") || "image/jpeg",
          "public, max-age=60, s-maxage=60, stale-while-revalidate=300"
        );
      }
    } catch {}
  }

  return res.status(404).end();
}
