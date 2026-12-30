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

  if (!apiKey) {
    return res.status(500).json({ error: "Missing BUNNY_STREAM_API_KEY" });
  }

  try {
    const chunks = [];
    for await (const chunk of req) {
      chunks.push(chunk);
    }
    const buffer = Buffer.concat(chunks);

    if (!buffer.length) {
      return res.status(400).json({ error: "Empty file" });
    }

    const rawName = String(req.headers["x-file-name"] || `video-${Date.now()}`);
    let title = rawName;
    try {
      title = decodeURIComponent(rawName);
    } catch {
      title = rawName;
    }
    title = title.trim() || `video-${Date.now()}`;

    const createRes = await fetch(
      `https://video.bunnycdn.com/library/${libraryId}/videos`,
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

    const videoId = created.guid;

    const uploadRes = await fetch(
      `https://video.bunnycdn.com/library/${libraryId}/videos/${videoId}`,
      {
        method: "PUT",
        headers: {
          AccessKey: apiKey,
          "Content-Type": "application/octet-stream",
        },
        body: buffer,
      }
    );

    if (!uploadRes.ok) {
      const errText = await uploadRes.text().catch(() => "");
      return res.status(uploadRes.status).json({
        error: errText || "Bunny Stream upload failed",
        bunny_video_id: videoId,
      });
    }

    return res.status(200).json({
      id: videoId,
      bunny_video_id: videoId,
      video_url: `https://iframe.mediadelivery.net/embed/${libraryId}/${videoId}`,
      embed_url: `https://iframe.mediadelivery.net/embed/${libraryId}/${videoId}`,
      poster_url: `https://vz-${libraryId}.b-cdn.net/${videoId}/thumbnail.jpg`,
      thumbnail_url: `https://vz-${libraryId}.b-cdn.net/${videoId}/thumbnail.jpg`,
    });
  } catch (err) {
    console.error("Bunny upload error:", err);
    return res.status(500).json({ error: err?.message || "Upload failed" });
  }
}

export const config = {
  api: {
    bodyParser: false,
  },
};
