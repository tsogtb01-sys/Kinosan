export const config = {
  api: {
    bodyParser: false,
  },
};

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const adminKey = req.headers["x-admin-key"];
  if (!process.env.ADMIN_API_KEY || adminKey !== process.env.ADMIN_API_KEY) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  const libraryId = process.env.BUNNY_STREAM_LIBRARY_ID || "857768";
  const apiKey = process.env.BUNNY_STREAM_API_KEY;
  const pullZone = process.env.BUNNY_STREAM_CDN_HOSTNAME || `vz-${libraryId}.b-cdn.net`;

  if (!apiKey) {
    return res.status(500).json({ error: "Missing BUNNY_STREAM_API_KEY" });
  }

  const contentLength = Number(req.headers["content-length"] || 0);
  if (req.headers["content-length"] !== undefined && contentLength <= 0) {
    return res.status(400).json({ error: "Empty file" });
  }

  let videoId = "";

  try {
    const rawName = String(req.headers["x-file-name"] || `video-${Date.now()}`);
    let title = rawName;
    try {
      title = decodeURIComponent(rawName);
    } catch {
      title = rawName;
    }
    title = title.replace(/\.[^./\\]+$/, "").trim().slice(0, 200) || `video-${Date.now()}`;

    const createRes = await fetch(
      `https://video.bunnycdn.com/library/${encodeURIComponent(libraryId)}/videos`,
      {
        method: "POST",
        headers: {
          AccessKey: apiKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ title }),
      }
    );

    const created = await createRes.json().catch(() => ({}));
    if (!createRes.ok || !created?.guid) {
      return res.status(createRes.status || 500).json({
        error: created?.message || "Failed to create Bunny Stream video",
      });
    }

    videoId = created.guid;
    const encodedId = encodeURIComponent(videoId);

    const uploadRes = await fetch(
      `https://video.bunnycdn.com/library/${encodeURIComponent(libraryId)}/videos/${encodedId}`,
      {
        method: "PUT",
        headers: {
          AccessKey: apiKey,
          "Content-Type": "application/octet-stream",
        },
        body: req,
        duplex: "half",
      }
    );

    if (!uploadRes.ok) {
      const errText = await uploadRes.text().catch(() => "");
      await fetch(
        `https://video.bunnycdn.com/library/${encodeURIComponent(libraryId)}/videos/${encodedId}`,
        {
          method: "DELETE",
          headers: { AccessKey: apiKey },
        }
      ).catch(() => {});

      return res.status(uploadRes.status).json({
        error: errText || "Bunny Stream upload failed",
        bunny_video_id: videoId,
      });
    }

    const fallbackPosterUrl = `/api/thumbnail?id=${encodedId}`;
    const cdnPosterUrl = `https://${pullZone}/${encodedId}/thumbnail.jpg`;
    const embedUrl = `https://iframe.mediadelivery.net/embed/${encodeURIComponent(libraryId)}/${encodedId}`;

    return res.status(200).json({
      id: videoId,
      bunny_video_id: videoId,
      title,
      video_url: embedUrl,
      embed_url: embedUrl,
      poster_url: fallbackPosterUrl,
      thumbnail_url: cdnPosterUrl,
    });
  } catch (err) {
    if (videoId) {
      await fetch(
        `https://video.bunnycdn.com/library/${encodeURIComponent(libraryId)}/videos/${encodeURIComponent(videoId)}`,
        {
          method: "DELETE",
          headers: { AccessKey: apiKey },
        }
      ).catch(() => {});
    }
    console.error("Bunny upload error:", err);
    return res.status(500).json({ error: err?.message || "Upload failed" });
  }
}
