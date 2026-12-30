const CUSTOM_POSTERS = {
  // "3cedcb2d-9ad5-4d92-abf5-cd9721c93e9e": "https://YOUR_POSTER_URL.jpg",
};

export default async function handler(req, res) {
  const libraryId = process.env.BUNNY_STREAM_LIBRARY_ID || "857768";
  const apiKey = process.env.BUNNY_STREAM_API_KEY;
  const pullZone = process.env.BUNNY_STREAM_CDN_HOSTNAME || `vz-${libraryId}.b-cdn.net`;

  const videoId = String(req.query?.id || "").trim();
  const posterParam = String(req.query?.poster || "").trim();

  if (!apiKey && !posterParam && !CUSTOM_POSTERS[videoId]) {
    return res.status(500).json({ error: "Missing BUNNY_STREAM_API_KEY" });
  }
  if (!videoId && !posterParam) {
    return res.status(400).json({ error: "id is required" });
  }

  const customUrl = posterParam || CUSTOM_POSTERS[videoId];
  if (customUrl && /^https?:\/\//i.test(customUrl)) {
    try {
      const posterRes = await fetch(customUrl);
      if (posterRes.ok) {
        const buf = Buffer.from(await posterRes.arrayBuffer());
        res.setHeader("Content-Type", posterRes.headers.get("content-type") || "image/jpeg");
        res.setHeader("Cache-Control", "public, max-age=300");
        return res.status(200).send(buf);
      }
    } catch {}
    return res.redirect(302, customUrl);
  }

  let video = {};
  if (apiKey && videoId) {
    const r = await fetch(
      `https://video.bunnycdn.com/library/${libraryId}/videos/${encodeURIComponent(videoId)}`,
      { headers: { AccessKey: apiKey } }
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
      const imgRes = await fetch(url);
      if (imgRes.ok) {
        const buf = Buffer.from(await imgRes.arrayBuffer());
        res.setHeader("Content-Type", imgRes.headers.get("content-type") || "image/jpeg");
        res.setHeader("Cache-Control", "public, max-age=300");
        return res.status(200).send(buf);
      }
    } catch {}
  }

  return res.status(404).end();
}
