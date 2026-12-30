export default async function handler(req, res) {
  const libraryId = process.env.BUNNY_STREAM_LIBRARY_ID || "857768";
  const apiKey = process.env.BUNNY_STREAM_API_KEY;
  const videoId = String(req.query?.id || "").trim();

  if (!apiKey) {
    return res.status(500).json({ error: "Missing BUNNY_STREAM_API_KEY" });
  }
  if (!videoId) {
    return res.status(400).json({ error: "id is required" });
  }

  const r = await fetch(
    `https://video.bunnycdn.com/library/${libraryId}/videos/${encodeURIComponent(videoId)}`,
    { headers: { AccessKey: apiKey } }
  );
  if (!r.ok) {
    return res.status(r.status).end();
  }

  const video = await r.json().catch(() => ({}));
  const thumbName = String(video?.thumbnailFileName || "thumbnail.jpg").trim();
  const candidates = [
    video?.thumbnailUrl,
    `https://vz-${libraryId}.b-cdn.net/${videoId}/${thumbName}`,
    `https://vz-${libraryId}.b-cdn.net/${videoId}/thumbnail.jpg`,
  ].filter(Boolean);

  for (const url of candidates) {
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
