export default async function handler(req, res) {
  const libraryId = process.env.BUNNY_STREAM_LIBRARY_ID || "857768";
  const apiKey = process.env.BUNNY_STREAM_API_KEY;
  const videoId = String(req.query?.id || "").trim();

  if (!videoId) {
    return res.status(400).json({ error: "id is required" });
  }

  const fallbackPullZone = process.env.BUNNY_STREAM_CDN_HOSTNAME || `vz-${libraryId}.b-cdn.net`;
  const fallbackUrl = `https://${fallbackPullZone}/${videoId}/thumbnail.jpg`;

  if (!apiKey) {
    return res.redirect(302, fallbackUrl);
  }

  try {
    const r = await fetch(
      `https://video.bunnycdn.com/library/${libraryId}/videos/${encodeURIComponent(videoId)}`,
      { headers: { AccessKey: apiKey } }
    );
    if (r.ok) {
      const video = await r.json().catch(() => ({}));
      const thumbName = String(video?.thumbnailFileName || "thumbnail.jpg").trim();
      const target =
        video?.thumbnailUrl ||
        `https://${fallbackPullZone}/${videoId}/${thumbName}`;
      return res.redirect(302, target);
    }
  } catch {}

  return res.redirect(302, fallbackUrl);
}
