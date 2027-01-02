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
  if (
    lower === "хятад кино" ||
    lower === "хятад" ||
    lower === "china" ||
    lower === "chinese"
  ) {
    return "Хятад кино";
  }
  if (lower === "олон ангит" || lower === "series") return "Олон ангит";
  if (lower === "+18" || lower === "18+" || lower === "adult" || lower === "erotic") return "+18";
  return raw;
}

function normalizeGenres(input) {
  let rawList = [];
  if (Array.isArray(input)) {
    rawList = input;
  } else if (typeof input === "string" && input.trim().startsWith("[")) {
    try {
      const parsed = JSON.parse(input);
      if (Array.isArray(parsed)) rawList = parsed;
    } catch {
      rawList = [input];
    }
  } else if (input) {
    rawList = [input];
  }

  const out = [];
  for (const item of rawList) {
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

function parseViewsInput(body) {
  const raw =
    body?.views !== undefined
      ? body.views
      : body?.view_count !== undefined
        ? body.view_count
        : body?.views_count;
  if (raw === undefined || raw === null || String(raw).trim() === "") {
    return { provided: false, value: 0 };
  }
  const n = Number(String(raw).replace(/[^\d.-]/g, ""));
  if (!Number.isFinite(n) || n < 0) {
    return { provided: false, value: 0 };
  }
  return { provided: true, value: Math.floor(n) };
}

function normalizeViewsOutput(meta, extraViews = 0) {
  const raw = meta?.views ?? meta?.view_count ?? extraViews ?? 0;
  const n = Number(String(raw).replace(/[^\d.-]/g, ""));
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0;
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
      if (!r.ok) {
        const txt = await r.text().catch(() => "");
        console.error("Supabase GET movie_meta error:", r.status, txt);
        return map;
      }
      const rows = await r.json().catch(() => []);
      if (Array.isArray(rows)) {
        for (const row of rows) {
          if (row?.bunny_video_id) {
            map.set(row.bunny_video_id, row);
          }
        }
      }
    } catch (err) {
      console.error("Supabase GET movie_meta exception:", err);
    }
    return map;
  };

  const fetchSingleMeta = async (videoId) => {
    if (!supabaseUrl || !serviceKey || !videoId) return null;
    try {
      const r = await fetch(
        `${supabaseUrl}/rest/v1/movie_meta?bunny_video_id=eq.${encodeURIComponent(videoId)}&select=*`,
        { headers: supabaseHeaders }
      );
      if (!r.ok) return null;
      const rows = await r.json().catch(() => []);
      return Array.isArray(rows) && rows[0] ? rows[0] : null;
    } catch {
      return null;
    }
  };

  const upsertMeta = async (
    videoId,
    {
      genres,
      genresProvided,
      poster_url,
      clear_poster,
      description,
      director,
      is_adult,
      is_series,
      views,
      viewsProvided,
    }
  ) => {
    if (!supabaseUrl || !serviceKey || !videoId) {
      return { row: null, error: "Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY" };
    }
    const payload = {
      bunny_video_id: videoId,
      updated_at: new Date().toISOString(),
    };
    if (genresProvided && Array.isArray(genres)) {
      payload.genres = genres;
    }
    if (poster_url) {
      payload.poster_url = poster_url;
    } else if (clear_poster) {
      payload.poster_url = null;
    }
    if (typeof description === "string" && description.trim() !== "") {
      payload.description = description.trim();
    }
    if (typeof director === "string" && director.trim() !== "") {
      payload.director = director.trim();
    }
    if (typeof is_adult === "boolean") {
      payload.is_adult = is_adult;
    }
    if (typeof is_series === "boolean") {
      payload.is_series = is_series;
    }
    if (viewsProvided) {
      payload.views = Math.max(0, Math.floor(Number(views) || 0));
    }

    const r = await fetch(
      `${supabaseUrl}/rest/v1/movie_meta?on_conflict=bunny_video_id`,
      {
        method: "POST",
        headers: {
          ...supabaseHeaders,
          Prefer: "resolution=merge-duplicates,return=representation",
        },
        body: JSON.stringify(payload),
      }
    );
    if (!r.ok) {
      const errText = await r.text().catch(() => "");
      console.error("Supabase upsert movie_meta error:", r.status, errText);
      return { row: null, error: `Supabase ${r.status}: ${errText}` };
    }
    const data = await r.json().catch(() => []);
    const row = Array.isArray(data) ? data[0] : data;
    return { row: row || payload, error: null };
  };

  const mapVideo = (
    v,
    metaMap,
    extraPosterUrl = "",
    extraGenres = [],
    extraDirector = "",
    extraIsAdult = false,
    extraIsSeries = false,
    extraViews = 0
  ) => {
    const meta = metaMap.get(v.guid) || {};
    const genres = normalizeGenres(
      Array.isArray(meta.genres) && meta.genres.length ? meta.genres : extraGenres
    );
    const primaryGenre = genres.length ? genres[0] : "Бусад";
    const metaPoster = sanitizeUrl(meta.poster_url || "");
    const extraPoster = sanitizeUrl(extraPosterUrl || "");
    const customPoster = metaPoster || extraPoster;
    const encodedId = encodeURIComponent(v.guid);
    const isAdult = Boolean(meta.is_adult ?? extraIsAdult) || genres.includes("+18");
    const isSeries = Boolean(meta.is_series ?? extraIsSeries) || genres.includes("Олон ангит");
    const views = normalizeViewsOutput(meta, extraViews);

    return {
      id: v.guid,
      bunny_video_id: v.guid,
      collection_id: v.collectionId || null,
      title: v.title || "",
      duration: v.length ? `${Math.round(v.length / 60)} мин` : "",
      genre: primaryGenre,
      genres,
      is_adult: isAdult,
      is_series: isSeries,
      director: meta.director || extraDirector || "",
      description: meta.description || "",
      views,
      view_count: views,
      video_url: `https://iframe.mediadelivery.net/embed/${libraryId}/${v.guid}`,
      custom_poster_url: customPoster,
      poster_url: customPoster || `/api/thumbnail?id=${encodedId}`,
      updated_at: meta.updated_at || null,
      status: v.status,
    };
  };

  if (req.method === "GET") {
    res.setHeader("Cache-Control", "no-store");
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

    const hasGenresField =
      Object.prototype.hasOwnProperty.call(body, "genres") ||
      Object.prototype.hasOwnProperty.call(body, "genre");
    const rawGenres = normalizeGenres(body.genres ?? body.genre);
    const isAdult =
      Boolean(body.is_adult || body.isAdult || body.adult) || rawGenres.includes("+18");
    const isSeries =
      Boolean(body.is_series || body.isSeries || body.series) ||
      rawGenres.includes("Олон ангит");
    const genres = [
      ...new Set([
        ...rawGenres,
        ...(isAdult ? ["+18"] : []),
        ...(isSeries ? ["Олон ангит"] : []),
      ]),
    ];
    const genresProvided = hasGenresField && (genres.length > 0 || isAdult || isSeries);

    const requestedPosterUrl = sanitizeUrl(
      body.poster_url || body.posterUrl || body.custom_poster_url || ""
    );
    const clearPoster = Boolean(body.clear_poster || body.clearPoster);
    const description = String(body.description || body.storyline || "").trim();
    const director = String(body.director || "").trim();
    const parsedViews = parseViewsInput(body);

    if (existingVideoId) {
      const [checkRes, prevMeta] = await Promise.all([
        fetch(`${bunnyBase}/${encodeURIComponent(existingVideoId)}`, {
          headers: { AccessKey: apiKey },
        }),
        fetchSingleMeta(existingVideoId),
      ]);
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

      const effectiveGenres = genresProvided
        ? genres
        : normalizeGenres(prevMeta?.genres || []);

      const saved = await upsertMeta(existingVideoId, {
        genres: effectiveGenres,
        genresProvided: genresProvided || Boolean(prevMeta),
        poster_url: requestedPosterUrl,
        clear_poster: clearPoster,
        description,
        director,
        is_adult: isAdult,
        is_series: isSeries,
        views: parsedViews.value,
        viewsProvided: parsedViews.provided,
      });

      const metaMap = new Map();
      if (saved.row) {
        metaMap.set(existingVideoId, saved.row);
      } else if (prevMeta) {
        metaMap.set(existingVideoId, prevMeta);
      }

      const mapped = mapVideo(
        videoData,
        metaMap,
        saved.error ? requestedPosterUrl : "",
        effectiveGenres,
        director,
        isAdult,
        isSeries,
        parsedViews.provided ? parsedViews.value : normalizeViewsOutput(prevMeta)
      );
      mapped.meta_saved = !saved.error;
      if (saved.error) mapped.meta_error = saved.error;
      return res.status(200).json(mapped);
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
      genresProvided: true,
      poster_url: requestedPosterUrl,
      clear_poster: clearPoster,
      description,
      director,
      is_adult: isAdult,
      is_series: isSeries,
      views: parsedViews.value,
      viewsProvided: true,
    });

    const metaMap = new Map();
    if (saved.row) metaMap.set(created.guid, saved.row);

    const mapped = mapVideo(
      created,
      metaMap,
      saved.error ? requestedPosterUrl : "",
      genres,
      director,
      isAdult,
      isSeries,
      parsedViews.value
    );
    mapped.meta_saved = !saved.error;
    if (saved.error) mapped.meta_error = saved.error;
    return res.status(201).json(mapped);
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
