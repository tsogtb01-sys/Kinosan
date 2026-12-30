const DEFAULT_POSTER_OVERRIDES = {};

function sanitizeUrl(raw) {
  const value = String(raw || "").trim();
  if (!value) return "";
  if (/^https?:\/\//i.test(value) || value.startsWith("/")) {
    return value;
  }
  return "";
}

function getPosterOverrides() {
  const merged = { ...DEFAULT_POSTER_OVERRIDES };
  const rawEnvJson = process.env.POSTER_OVERRIDES_JSON;
  if (rawEnvJson) {
    try {
      const parsed = JSON.parse(rawEnvJson);
      if (parsed && typeof parsed === "object") {
        for (const [videoId, url] of Object.entries(parsed)) {
          const cleanId = String(videoId || "").trim();
          const cleanUrl = sanitizeUrl(url);
          if (cleanId && cleanUrl) {
            merged[cleanId] = cleanUrl;
          }
        }
      }
    } catch {
      // Буруу JSON байвал алдаа унагахгүй
    }
  }
  return merged;
}

export default async function handler(req, res) {
  const libraryId = process.env.BUNNY_STREAM_LIBRARY_ID || "857768";
  const apiKey = process.env.BUNNY_STREAM_API_KEY;

  if (!apiKey) {
    return res.status(500).json({ error: "Missing BUNNY_STREAM_API_KEY" });
  }

  const libraryBase = `https://video.bunnycdn.com/library/${libraryId}`;
  const bunnyBase = `${libraryBase}/videos`;
  const posterOverrides = getPosterOverrides();

  const normalizeGenre = (name) => {
    const raw = String(name || "").trim();
    if (!raw) return "Бусад";
    const lower = raw.toLowerCase();
    if (lower === "drama" || lower === "драм") return "Drama";
    if (lower === "action" || lower === "тулаан" || lower === "тулаант") return "Action";
    if (lower === "comedy" || lower === "инээд" || lower === "инээдмийн") return "Comedy";
    if (lower === "thriller" || lower === "аймшиг" || lower === "триллер") return "Thriller";
    return raw;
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
    } catch {}
    return map;
  };

  const ensureCollectionId = async (requestedGenre, collectionMap) => {
    const normalized = normalizeGenre(requestedGenre);
    if (!normalized || normalized === "Бусад") return "";
    const target = normalized.toLowerCase();

    const colsRes = await fetch(`${libraryBase}/collections?page=1&itemsPerPage=100`, {
      headers: { AccessKey: apiKey },
    });
    const colsData = await colsRes.json().catch(() => ({}));
    const cols = Array.isArray(colsData.items) ? colsData.items : [];
    const matched = cols.find((c) => normalizeGenre(c?.name).toLowerCase() === target);
    if (matched?.guid) return matched.guid;

    const createColRes = await fetch(`${libraryBase}/collections`, {
      method: "POST",
      headers: { AccessKey: apiKey, "Content-Type": "application/json" },
      body: JSON.stringify({ name: normalized }),
    });
    const createdCol = await createColRes.json().catch(() => ({}));
    if (createColRes.ok && createdCol?.guid) {
      collectionMap.set(createdCol.guid, normalized);
      return createdCol.guid;
    }
    return "";
  };

  const buildPosterUrl = (videoId, extraPosterUrl = "") => {
    const encodedId = encodeURIComponent(videoId);
    const customPoster = sanitizeUrl(extraPosterUrl || posterOverrides[videoId] || "");
    if (!customPoster) return `/api/thumbnail?id=${encodedId}`;
    if (customPoster.startsWith("/")) return customPoster;
    return `/api/thumbnail?id=${encodedId}&poster=${encodeURIComponent(customPoster)}`;
  };

  const mapVideo = (v, collectionMap, extraPosterUrl = "") => {
    const colId = String(v?.collectionId || "").trim();
    const genre = (colId && collectionMap.get(colId)) || "Бусад";
    const customPoster = sanitizeUrl(extraPosterUrl || posterOverrides[v.guid] || "");

    return {
      id: v.guid,
      bunny_video_id: v.guid,
      collection_id: colId || null,
      title: v.title || "",
      duration: v.length ? `${Math.round(v.length / 60)} мин` : "",
      genre,
      genres: genre === "Бусад" ? [] : [genre],
      director: "",
      video_url: `https://iframe.mediadelivery.net/embed/${libraryId}/${v.guid}`,
      custom_poster_url: customPoster,
      poster_url: buildPosterUrl(v.guid, customPoster),
      status: v.status,
    };
  };

  if (req.method === "GET") {
    const [r, collectionMap] = await Promise.all([
      fetch(`${bunnyBase}?page=1&itemsPerPage=100`, { headers: { AccessKey: apiKey } }),
      fetchCollectionMap(),
    ]);
    const data = await r.json().catch(() => ({}));
    if (!r.ok) return res.status(r.status).json(data);
    const items = Array.isArray(data.items) ? data.items : [];
    return res.status(200).json(items.map((v) => mapVideo(v, collectionMap)));
  }

  const adminKey = req.headers["x-admin-key"];
  if (!process.env.ADMIN_API_KEY || adminKey !== process.env.ADMIN_API_KEY) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  if (req.method === "POST") {
    const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});
    const title = String(body.title || "").trim();
    const existingVideoId = String(body.bunny_video_id || "").trim();
    const requestedGenre = Array.isArray(body.genres) && body.genres.length
      ? String(body.genres[0] || "").trim()
      : String(body.genre || "").trim();
    const requestedPosterUrl = sanitizeUrl(body.poster_url || body.posterUrl || "");
    const collectionMap = await fetchCollectionMap();

    let collectionId = String(body.collection_id || body.collectionId || "").trim();
    if (!collectionId && requestedGenre) {
      collectionId = await ensureCollectionId(requestedGenre, collectionMap);
    }

    if (existingVideoId) {
      const checkRes = await fetch(`${bunnyBase}/${encodeURIComponent(existingVideoId)}`, {
        headers: { AccessKey: apiKey },
      });
      let videoData = await checkRes.json().catch(() => ({}));
      if (!checkRes.ok) return res.status(checkRes.status).json(videoData);

      if (collectionId && videoData.collectionId !== collectionId) {
        const updateRes = await fetch(`${bunnyBase}/${encodeURIComponent(existingVideoId)}`, {
          method: "POST",
          headers: { AccessKey: apiKey, "Content-Type": "application/json" },
          body: JSON.stringify({ collectionId, title: title || videoData.title || "" }),
        });
        if (updateRes.ok) {
          videoData = { ...videoData, collectionId };
        }
      }

      return res.status(200).json(mapVideo(videoData, collectionMap, requestedPosterUrl));
    }

    if (!title) return res.status(400).json({ error: "title is required" });

    const payload = collectionId ? { title, collectionId } : { title };
    const createRes = await fetch(bunnyBase, {
      method: "POST",
      headers: { AccessKey: apiKey, "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const created = await createRes.json().catch(() => ({}));
    if (!createRes.ok) return res.status(createRes.status).json(created);

    return res.status(201).json(mapVideo(created, collectionMap, requestedPosterUrl));
  }

  if (req.method === "DELETE") {
    const id = String(req.query?.id || "").trim();
    if (!id) return res.status(400).json({ error: "id is required" });
    const delRes = await fetch(`${bunnyBase}/${encodeURIComponent(id)}`, {
      method: "DELETE",
      headers: { AccessKey: apiKey },
    });
    return res.status(delRes.status).end();
  }

  return res.status(405).json({ error: "Method not allowed" });
}
