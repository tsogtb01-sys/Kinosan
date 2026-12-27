(function () {
  const MOVIES_KEY = "kinosan_shared_movies_v1";

  function readSharedMovies() {
    try {
      const raw = JSON.parse(localStorage.getItem(MOVIES_KEY) || "[]");
      return Array.isArray(raw) ? raw : [];
    } catch {
      return [];
    }
  }

  function buildPlayerUrl(index, movie) {
    const params = new URLSearchParams();
    params.set("id", String(index));
    if (movie && movie.videoUrl) {
      params.set("url", movie.videoUrl);
      if (movie.title) params.set("title", movie.title);
    }
    return `player.html?${params.toString()}`;
  }

  function renderSharedMoviesSection() {
    const movies = readSharedMovies();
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
          .map(
            (m, idx) => `
          <a href="${buildPlayerUrl(idx, m)}"
             style="display:grid;gap:6px;padding:14px;border-radius:14px;background:#151923;border:1px solid rgba(255,255,255,0.12);color:#f5f7fb;text-decoration:none;">
            <strong style="font-size:0.98rem;">${m.title || "Нэргүй кино"}</strong>
            <span style="color:#8f99ab;font-size:0.82rem;">${[m.genre, m.duration, m.director].filter(Boolean).join(" · ") || "Гадаад холбоос"}</span>
            <span style="color:#86efac;font-size:0.82rem;font-weight:700;">Үзэх →</span>
          </a>
        `
          )
          .join("")}
      </div>
    `;
  }

  function wireExistingCards() {
    const movies = readSharedMovies();
    if (!movies.length) return;

    const links = document.querySelectorAll("a[href*='player'], button[data-movie-id], [data-play-url]");
    links.forEach((el, idx) => {
      const targetIdx = Number(el.dataset.movieId ?? idx);
      const movie = movies[targetIdx] || movies[0];
      const href = buildPlayerUrl(movies.indexOf(movie) >= 0 ? movies.indexOf(movie) : 0, movie);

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
