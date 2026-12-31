function sanitizeUrl(raw) {
  const value = String(raw || "").trim();
  if (!value) return "";
  if (/^https?:\/\//i.test(value) || value.startsWith("/")) {
    return value;
  }
  return "";
}

function normalizeGenre(name) {
  const raw = String(name || "").trim();
  if (!raw) return "";
  const lower = raw.toLowerCase();
  if (lower === "drama" || lower === "драм") return "Drama";
  if (lower === "action" || lower === "тулаан" || lower === "тулаант") return "Action";
  if (lower === "comedy" || lower === "инээд" || lower === "инээдмийн") return "Comedy";
  if (lower === "thriller" || lower === "аймшиг" || lower === "триллер") return "Thriller";
  return raw;
}

function normalizeGenres(input) {
  const arr = Array.isArray(input) ? input : (input ? [input] : []);
  const out = [];
  for (const item of arr) {
    const parts = String(item || "").split(",");
    for (const part of parts) {
      const g = normalizeGenre(part);
      if (g && g !== "Бусад" && !out.includes(g)) {
        out.push(g);
      }
    }
  }
  return out;
}

export default async function handler(req, res) {
  const libraryId = process.env.BUNNY_STREAM_LIBRARY_ID || "857768";
  const apiKey = process.env.BUNNY_STREAM_API_KEY;
  const supabaseUrl = (process.env.SUPABASE_URL || "").replace(/\/$/, "");
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!apiKey) {
    return res.status(500).json({ error: "Missing BUNNY_STREAM_API_KEY" });
  }

  const bunnyBase = `https://video.bunnycdn.com/library/${libraryId}/videos`;

  const supabaseHeaders = {
    Authorization: `Bearer ${serviceKey}`,
    apikey: serviceKey,
    "Content-Type": "application/json",
  };

  const fetchMetaMap = async () => {
    const map = new Map();
    if (!supabaseUrl || !serviceKey) return map;
    try {
      const r = await fetch(`${supabaseUrl}/rest/v1/movie_meta?select=*`, {
        headers: supabaseHeaders,
      });
      if (!r.ok) return map;
      const rows = await r.json().catch(() => []);
      if (Array.isArray(rows)) {
        for (const row of rows) {
          if (row?.bunny_video_id) {
            map.set(row.bunny_video_id, row);
          }
        }
      }
    } catch {
      // Supabase уншихад алдаа гарвал Bunny-ийн өгөгдлөөр үргэлжилнэ
    }
    return map;
  };

  const upsertMeta = async (videoId, { genres, poster_url, description, director }) => {
    if (!supabaseUrl || !serviceKey || !videoId) return null;
    const payload = {
      bunny_video_id: videoId,
      updated_at: new Date().toISOString(),
    };
    if (Array.isArray(genres) && genres.length > 0) payload.genres = genres;
    if (poster_url) payload.poster_url = poster_url;
    if (typeof description === "string" && description.trim() !== "") {
      payload.description = description.trim();
    }
    if (typeof director === "string" && director.trim() !== "") {
      payload.director = director.trim();
    }

    const r = await fetch(`${supabaseUrl}/rest/v1/movie_meta`, {
      method: "POST",
      headers: {
        ...supabaseHeaders,
        Prefer: "resolution=merge-duplicates,return=representation",
      },
      body: JSON.stringify(payload),
    });
    if (!r.ok) return null;
    const data = await r.json().catch(() => []);
    return Array.isArray(data) ? data[0] : data;
  };

  const mapVideo = (v, metaMap, extraPosterUrl = "") => {
    const meta = metaMap.get(v.guid) || {};
    const genres = normalizeGenres(meta.genres);
    const primaryGenre = genres.length ? genres[0] : "Бусад";
    const customPoster = sanitizeUrl(meta.poster_url || extraPosterUrl || "");
    const encodedId = encodeURIComponent(v.guid);

    return {
      id: v.guid,
      bunny_video_id: v.guid,
      collection_id: v.collectionId || null,
      title: v.title || "",
      duration: v.length ? `${Math.round(v.length / 60)} мин` : "",
      genre: primaryGenre,
      genres,
      director: meta.director || "",
      description: meta.description || "",
      video_url: `https://iframe.mediadelivery.net/embed/${libraryId}/${v.guid}`,
      custom_poster_url: customPoster,
      poster_url: customPoster || `/api/thumbnail?id=${encodedId}`,
      status: v.status,
    };
  };

  if (req.method === "GET") {
    const [r, metaMap] = await Promise.all([
      fetch(`${bunnyBase}?page=1&itemsPerPage=100`, {
        headers: { AccessKey: apiKey },
      }),
      fetchMetaMap(),
    ]);
    const data = await r.json().catch(() => ({}));
    if (!r.ok) return res.status(r.status).json(data);
    const items = Array.isArray(data.items) ? data.items : [];
    return res.status(200).json(items.map((v) => mapVideo(v, metaMap)));
  }

  const adminKey = req.headers["x-admin-key"];
  if (!process.env.ADMIN_API_KEY || adminKey !== process.env.ADMIN_API_KEY) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  if (req.method === "POST") {
    const body =
      typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});
    const title = String(body.title || "").trim();
    const existingVideoId = String(body.bunny_video_id || "").trim();
    const genres = normalizeGenres(body.genres || body.genre);
    const requestedPosterUrl = sanitizeUrl(body.poster_url || body.posterUrl || "");
    const description = String(body.description || body.storyline || "").trim();
    const director = String(body.director || "").trim();

    if (existingVideoId) {
      const checkRes = await fetch(`${bunnyBase}/${encodeURIComponent(existingVideoId)}`, {
        headers: { AccessKey: apiKey },
      });
      let videoData = await checkRes.json().catch(() => ({}));
      if (!checkRes.ok) return res.status(checkRes.status).json(videoData);

      if (title && title !== videoData.title) {
        const updateRes = await fetch(`${bunnyBase}/${encodeURIComponent(existingVideoId)}`, {
          method: "POST",
          headers: { AccessKey: apiKey, "Content-Type": "application/json" },
          body: JSON.stringify({ title }),
        });
        if (updateRes.ok) {
          videoData = { ...videoData, title };
        }
      }

      const saved = await upsertMeta(existingVideoId, {
        genres,
        poster_url: requestedPosterUrl,
        description,
        director,
      });
      const metaMap = new Map();
      if (saved) metaMap.set(existingVideoId, saved);
      return res.status(200).json(mapVideo(videoData, metaMap, requestedPosterUrl));
    }

    if (!title) return res.status(400).json({ error: "title is required" });

    const createRes = await fetch(bunnyBase, {
      method: "POST",
      headers: { AccessKey: apiKey, "Content-Type": "application/json" },
      body: JSON.stringify({ title }),
    });
    const created = await createRes.json().catch(() => ({}));
    if (!createRes.ok) return res.status(createRes.status).json(created);

    const saved = await upsertMeta(created.guid, {
      genres,
      poster_url: requestedPosterUrl,
      description,
      director,
    });
    const metaMap = new Map();
    if (saved) metaMap.set(created.guid, saved);
    return res.status(201).json(mapVideo(created, metaMap, requestedPosterUrl));
  }

  if (req.method === "DELETE") {
    const id = String(req.query?.id || "").trim();
    if (!id) return res.status(400).json({ error: "id is required" });

    const delRes = await fetch(`${bunnyBase}/${encodeURIComponent(id)}`, {
      method: "DELETE",
      headers: { AccessKey: apiKey },
    });

    if (supabaseUrl && serviceKey) {
      await fetch(
        `${supabaseUrl}/rest/v1/movie_meta?bunny_video_id=eq.${encodeURIComponent(id)}`,
        { method: "DELETE", headers: supabaseHeaders }
      ).catch(() => {});
    }

    return res.status(delRes.status).end();
  }

  return res.status(405).json({ error: "Method not allowed" });
}
