(function () {
  const MOVIES_KEY = "kinosan_shared_movies_v1";
  const ADULT_GENRE_LABEL = "+18";

  function escapeHtml(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function isSafeHttpUrl(url) {
    if (!url || typeof url !== "string") return false;
    try {
      const parsed = new URL(url.trim(), location.origin);
      return parsed.protocol === "https:" || parsed.protocol === "http:";
    } catch {
      return false;
    }
  }

  function withVersion(url, version) {
    const clean = String(url || "").trim();
    if (!clean || !version) return clean;
    const sep = clean.includes("?") ? "&" : "?";
    return `${clean}${sep}v=${encodeURIComponent(String(version))}`;
  }

  function isAdultItem(item) {
    if (!item) return false;
    if (Boolean(item.is_adult || item.isAdult || item.adult)) return true;
    const rawGenres = Array.isArray(item.genres) ? item.genres : [item.genre];
    return rawGenres
      .flatMap((g) => String(g || "").split(","))
      .map((g) => g.trim().toLowerCase())
      .some((g) => ["+18", "18+", "adult", "erotic", "насанд хүрэгчдийн"].includes(g));
  }

  function resolvePosterUrl(item) {
    const vid = String(item?.bunny_video_id || item?.video_id || item?.id || "").trim();
    const version = item?.updated_at || "";
    const custom = String(item?.custom_poster_url || "").trim();
    const poster = String(item?.poster_url || item?.posterUrl || item?.poster || "").trim();
    if (custom && isSafeHttpUrl(custom)) return withVersion(custom, version);
    if (poster && (poster.startsWith("/") || isSafeHttpUrl(poster))) return withVersion(poster, version);
    return vid ? `/api/thumbnail?id=${encodeURIComponent(vid)}` : "";
  }

  function resolveFallbackPosterUrl(item) {
    const vid = String(item?.bunny_video_id || item?.video_id || item?.id || "").trim();
    return vid ? `/api/thumbnail?id=${encodeURIComponent(vid)}` : "";
  }

  function readSharedMovies() {
    try {
      const raw = JSON.parse(localStorage.getItem(MOVIES_KEY) || "[]");
      if (!Array.isArray(raw)) return [];
      return raw.map((item, idx) => ({
        ...item,
        id: item && item.id != null ? String(item.id) : String(idx),
        videoUrl: isSafeHttpUrl(item && item.videoUrl) ? item.videoUrl.trim() : "",
        posterUrl: resolvePosterUrl(item),
        fallbackPosterUrl: resolveFallbackPosterUrl(item),
        isAdult: isAdultItem(item)
      }));
    } catch {
      return [];
    }
  }

  function buildPlayerUrl(movie) {
    const params = new URLSearchParams();
    params.set("id", String(movie.id));
    if (movie.videoUrl) {
      params.set("url", movie.videoUrl);
      if (movie.title) params.set("title", String(movie.title));
    }
    if (movie.isAdult) {
      params.set("adult", "1");
    }
    return `player.html?${params.toString()}`;
  }

  function renderSharedMoviesSection() {
    const movies = readSharedMovies().filter((m) => m.videoUrl);
    if (!movies.length) return;

    const host =
      document.getElementById("sharedMoviesGrid") ||
      document.querySelector("[data-shared-movies]") ||
      document.querySelector("main");

    if (!host) return;

    let section = document.getElementById("kinosanSharedSection");
    if (!section) {
      section = document.createElement("section");
      section.id = "kinosanSharedSection";
      section.style.cssText =
        "max-width:1260px;margin:28px auto;padding:0 20px;display:grid;gap:14px;";
      host.appendChild(section);
    }

    section.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
        <h2 style="margin:0;font-size:1.2rem;">Шинэ кинонууд</h2>
        <a href="player.html" style="color:#f5f7fb;font-size:0.9rem;">Тоглуулагч нээх →</a>
      </div>
      <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:12px;">
        ${movies
          .map((m) => {
            const metaParts = [m.isAdult ? ADULT_GENRE_LABEL : null, m.genre, m.duration, m.director]
              .filter(Boolean)
              .filter((v, i, arr) => arr.indexOf(v) === i);
            const meta = metaParts.map(escapeHtml).join(" · ");
            const adultBadge = m.isAdult
              ? `<span style="display:inline-flex;align-items:center;justify-self:start;padding:2px 8px;border-radius:999px;background:rgba(127,29,29,0.65);border:1px solid rgba(244,63,94,0.55);color:#fda4af;font-size:0.72rem;font-weight:800;">${ADULT_GENRE_LABEL}</span>`
              : "";
            const posterImg = m.posterUrl
              ? `<img src="${escapeHtml(m.posterUrl)}"${m.fallbackPosterUrl && m.fallbackPosterUrl !== m.posterUrl ? ` data-fallback="${escapeHtml(m.fallbackPosterUrl)}"` : ""} alt="${escapeHtml(m.title || "Кино")}" loading="lazy" style="width:100%;aspect-ratio:2/3;object-fit:cover;border-radius:10px;background:#0f131d;" />`
              : "";
            return `
              <a href="${escapeHtml(buildPlayerUrl(m))}"
                 style="display:grid;gap:8px;padding:12px;border-radius:14px;background:#151923;border:1px solid ${m.isAdult ? "rgba(244,63,94,0.35)" : "rgba(255,255,255,0.12)"};color:#f5f7fb;text-decoration:none;">
                ${posterImg}
                ${adultBadge}
                <strong style="font-size:0.98rem;">${escapeHtml(m.title || "Нэргүй кино")}</strong>
                <span style="color:#8f99ab;font-size:0.82rem;">${meta || "Гадаад холбоос"}</span>
                <span style="color:#86efac;font-size:0.82rem;font-weight:700;">Үзэх →</span>
              </a>
            `;
          })
          .join("")}
      </div>
    `;

    section.querySelectorAll("img[data-fallback]").forEach((img) => {
      img.addEventListener("error", () => {
        const fb = img.dataset.fallback;
        if (fb && !img.dataset.fbUsed && img.src !== fb) {
          img.dataset.fbUsed = "1";
          img.src = fb;
        } else {
          img.style.opacity = "0";
        }
      });
    });
  }

  function wireExistingCards() {
    const movies = readSharedMovies();
    if (!movies.length) return;

    const links = document.querySelectorAll(
      "a[href*='player'], button[data-movie-id], [data-play-url]"
    );

    links.forEach((el, idx) => {
      if (el.dataset.ksWired === "1") return;
      el.dataset.ksWired = "1";

      const explicitId = el.dataset.movieId;
      const movie =
        (explicitId != null && movies.find((m) => String(m.id) === String(explicitId))) ||
        movies[idx] ||
        movies[0];

      if (!movie) return;
      const href = buildPlayerUrl(movie);

      if (el.tagName === "A") {
        el.setAttribute("href", href);
      } else {
        el.addEventListener("click", (e) => {
          e.preventDefault();
          location.href = href;
        });
      }
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    renderSharedMoviesSection();
    wireExistingCards();
  });
})();
