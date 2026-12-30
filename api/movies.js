export default async function handler(req, res) {
  const libraryId = process.env.BUNNY_STREAM_LIBRARY_ID || "857768";
  const apiKey = process.env.BUNNY_STREAM_API_KEY;

  if (!apiKey) {
    return res.status(500).json({ error: "Missing BUNNY_STREAM_API_KEY" });
  }

  const bunnyBase = `https://video.bunnycdn.com/library/${libraryId}/videos`;

  const mapVideo = (v) => ({
    id: v.guid,
    bunny_video_id: v.guid,
    title: v.title || "",
    duration: v.length ? `${Math.round(v.length / 60)} мин` : "",
    genre: "",
    director: "",
    video_url: `https://iframe.mediadelivery.net/embed/${libraryId}/${v.guid}`,
    poster_url: `https://vz-${libraryId}.b-cdn.net/${v.guid}/thumbnail.jpg`,
    status: v.status,
  });

  if (req.method === "GET") {
    const r = await fetch(`${bunnyBase}?page=1&itemsPerPage=100`, {
      headers: { AccessKey: apiKey },
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) {
      return res.status(r.status).json(data);
    }

    const items = Array.isArray(data.items) ? data.items : [];
    return res.status(200).json(items.map(mapVideo));
  }

  const adminKey = req.headers["x-admin-key"];
  if (!process.env.ADMIN_API_KEY || adminKey !== process.env.ADMIN_API_KEY) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  if (req.method === "POST") {
    const body =
      typeof req.body === "string"
        ? JSON.parse(req.body || "{}")
        : (req.body || {});

    const title = String(body.title || "").trim();
    const existingVideoId = String(body.bunny_video_id || "").trim();

    if (existingVideoId) {
      const checkRes = await fetch(
        `${bunnyBase}/${encodeURIComponent(existingVideoId)}`,
        { headers: { AccessKey: apiKey } }
      );
      const videoData = await checkRes.json().catch(() => ({}));
      if (!checkRes.ok) {
        return res.status(checkRes.status).json(videoData);
      }
      return res.status(200).json(mapVideo(videoData));
    }

    if (!title) {
      return res.status(400).json({ error: "title is required" });
    }

    const createRes = await fetch(bunnyBase, {
      method: "POST",
      headers: {
        AccessKey: apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ title }),
    });

    const created = await createRes.json().catch(() => ({}));
    if (!createRes.ok) {
      return res.status(createRes.status).json(created);
    }

    return res.status(201).json(mapVideo(created));
  }

  if (req.method === "DELETE") {
    const id = String(req.query?.id || "").trim();
    if (!id) {
      return res.status(400).json({ error: "id is required" });
    }

    const delRes = await fetch(`${bunnyBase}/${encodeURIComponent(id)}`, {
      method: "DELETE",
      headers: { AccessKey: apiKey },
    });
    return res.status(delRes.status).end();
  }

  return res.status(405).json({ error: "Method not allowed" });
}
