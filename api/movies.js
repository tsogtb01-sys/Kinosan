let cachedCdnHost = "";

export default async function handler(req, res) {
  const libraryId = process.env.BUNNY_STREAM_LIBRARY_ID || "857768";
  const apiKey = process.env.BUNNY_STREAM_API_KEY;

  if (!apiKey) {
    return res.status(500).json({ error: "Missing BUNNY_STREAM_API_KEY" });
  }

  const libraryBase = `https://video.bunnycdn.com/library/${libraryId}`;
  const bunnyBase = `${libraryBase}/videos`;

  const normalizeGenre = (name) => {
    const raw = String(name || "").trim();
    if (!raw) return "Бусад";
    const lower = raw.toLowerCase();
    if (lower === "drama" || lower === "драм") return "Drama";
    if (lower === "action" || lower === "тулаан") return "Action";
    if (lower === "comedy" || lower === "инээд") return "Comedy";
    if (lower === "thriller" || lower === "аймшиг") return "Thriller";
    return raw;
  };

  const resolveCdnHost = async () => {
    if (process.env.BUNNY_CDN_HOSTNAME) {
      return process.env.BUNNY_CDN_HOSTNAME.replace(/^https?:\/\//, "").replace(/\/+$/, "");
    }
    if (cachedCdnHost) return cachedCdnHost;

    try {
      const r = await fetch(libraryBase, {
        headers: { AccessKey: apiKey },
      });
      if (r.ok) {
        const info = await r.json().catch(() => ({}));
        const host =
          info?.PullZoneHostname ||
          info?.pullZoneHostname ||
          info?.CdnHostname ||
          info?.cdnHostname ||
          (Array.isArray(info?.Hostnames) && info.Hostnames[0]) ||
          "";
        if (typeof host === "string" && host.trim()) {
          cachedCdnHost = host.trim().replace(/^https?:\/\//, "").replace(/\/+$/, "");
          return cachedCdnHost;
        }
      }
    } catch {
      // Fallback доор ажиллана
    }

    return `vz-${libraryId}.b-cdn.net`;
  };

  const fetchCollectionMap = async () => {
    const map = new Map();
    try {
      const r = await fetch(`${libraryBase}/collections?page=1&itemsPerPage=100`, {
        headers: { AccessKey: apiKey },
      });
      if (!r.ok) return map;
      const data = await r.json().catch(() => ({}));
      const items = Array.isArray(data.items) ? data.items : [];
      for (const col of items) {
        const guid = String(col?.guid || col?.id || "").trim();
        if (guid) {
          map.set(guid, normalizeGenre(col?.name));
        }
      }
    } catch {
      // Collection байхгүй үед хоосон map буцаана
    }
    return map;
  };

  const mapVideo = (v, collectionMap, cdnHost) => {
    const colId = String(v?.collectionId || "").trim();
    const genre = (colId && collectionMap.get(colId)) || "Бусад";
    const thumb = String(v?.thumbnailFileName || "thumbnail.jpg").trim();
    return {
      id: v.guid,
      bunny_video_id: v.guid,
      collection_id: colId || null,
      title: v.title || "",
      duration: v.length ? `${Math.round(v.length / 60)} мин` : "",
      genre,
      director: "",
      video_url: `https://iframe.mediadelivery.net/embed/${libraryId}/${v.guid}`,
      poster_url: `https://${cdnHost}/${v.guid}/${thumb}`,
      status: v.status,
    };
  };

  if (req.method === "GET") {
    const [r, collectionMap, cdnHost] = await Promise.all([
      fetch(`${bunnyBase}?page=1&itemsPerPage=100`, {
        headers: { AccessKey: apiKey },
      }),
      fetchCollectionMap(),
      resolveCdnHost(),
    ]);

    const data = await r.json().catch(() => ({}));
    if (!r.ok) {
      return res.status(r.status).json(data);
    }

    const items = Array.isArray(data.items) ? data.items : [];
    return res.status(200).json(items.map((v) => mapVideo(v, collectionMap, cdnHost)));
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
    const requestedGenre = String(body.genre || "").trim();
    const [collectionMap, cdnHost] = await Promise.all([
      fetchCollectionMap(),
      resolveCdnHost(),
    ]);

    if (existingVideoId) {
      const checkRes = await fetch(
        `${bunnyBase}/${encodeURIComponent(existingVideoId)}`,
        { headers: { AccessKey: apiKey } }
      );
      const videoData = await checkRes.json().catch(() => ({}));
      if (!checkRes.ok) {
        return res.status(checkRes.status).json(videoData);
      }
      return res.status(200).json(mapVideo(videoData, collectionMap, cdnHost));
    }

    if (!title) {
      return res.status(400).json({ error: "title is required" });
    }

    let collectionId = String(body.collection_id || body.collectionId || "").trim();
    if (!collectionId && requestedGenre && normalizeGenre(requestedGenre) !== "Бусад") {
      const target = normalizeGenre(requestedGenre).toLowerCase();
      const colsRes = await fetch(`${libraryBase}/collections?page=1&itemsPerPage=100`, {
        headers: { AccessKey: apiKey },
      });
      const colsData = await colsRes.json().catch(() => ({}));
      const cols = Array.isArray(colsData.items) ? colsData.items : [];
      const matched = cols.find((c) => normalizeGenre(c?.name).toLowerCase() === target);
      if (matched?.guid) {
        collectionId = matched.guid;
      } else {
        const createColRes = await fetch(`${libraryBase}/collections`, {
          method: "POST",
          headers: { AccessKey: apiKey, "Content-Type": "application/json" },
          body: JSON.stringify({ name: normalizeGenre(requestedGenre) }),
        });
        const createdCol = await createColRes.json().catch(() => ({}));
        if (createColRes.ok && createdCol?.guid) {
          collectionId = createdCol.guid;
          collectionMap.set(createdCol.guid, normalizeGenre(requestedGenre));
        }
      }
    }

    const payload = collectionId ? { title, collectionId } : { title };
    const createRes = await fetch(bunnyBase, {
      method: "POST",
      headers: {
        AccessKey: apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    const created = await createRes.json().catch(() => ({}));
    if (!createRes.ok) {
      return res.status(createRes.status).json(created);
    }

    return res.status(201).json(mapVideo(created, collectionMap, cdnHost));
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
