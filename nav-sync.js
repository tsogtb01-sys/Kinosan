(() => {
  const SESSION_KEY = "kinosan_member_v1";
  const MOVIES_KEY = "kinosan_shared_movies_v1";
  const ADULT_GENRE = "+18";
  const CHINESE_GENRE = "Хятад кино";
  const SERIES_GENRE = "Олон ангит";
  const page = (location.pathname.split("/").pop() || "index.html").toLowerCase();

  const GENRE_MAP = {
    drama: "Drama",
    "драм": "Drama",
    action: "Action",
    "тулаан": "Action",
    "тулаант": "Action",
    comedy: "Comedy",
    "инээд": "Comedy",
    "инээдмийн": "Comedy",
    thriller: "Thriller",
    "аймшиг": "Thriller",
    "триллер": "Thriller",
    "хятад кино": CHINESE_GENRE,
    "хятад": CHINESE_GENRE,
    china: CHINESE_GENRE,
    chinese: CHINESE_GENRE,
    "олон ангит": SERIES_GENRE,
    series: SERIES_GENRE,
    "цуврал": SERIES_GENRE,
    "+18": ADULT_GENRE,
    "18+": ADULT_GENRE,
    adult: ADULT_GENRE,
    erotic: ADULT_GENRE,
    "насанд хүрэгчдийн": ADULT_GENRE,
  };

  function safeReadJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function readSession() {
    const s = safeReadJSON(SESSION_KEY, null);
    return s && typeof s === "object"
      ? {
          contact: s.contact || null,
          name: s.name || null,
          expiresAt: Number(s.expiresAt || 0),
          permanent: Boolean(s.permanent),
          purchasedIds: Array.isArray(s.purchasedIds) ? s.purchasedIds : [],
        }
      : { contact: null, name: null, expiresAt: 0, permanent: false, purchasedIds: [] };
  }

  function fmtPhone(contact) {
    if (!contact) return "";
    const digits = String(contact).replace(/^\+976/, "").replace(/\D/g, "");
    return String(contact).startsWith("+976") && digits.length === 8
      ? `+976 ${digits.slice(0, 4)} ${digits.slice(4)}`
      : String(contact);
  }

  function escapeAttr(value) {
    return String(value || "")
      .replace(/&/g, "&amp;")
      .replace(/"/g, "&quot;")
      .replace(/</g, "&lt;");
  }

  function normalizeGenreLabel(raw) {
    const clean = String(raw || "").trim();
    if (!clean) return "";
    return GENRE_MAP[clean.toLowerCase()] || clean;
  }

  function getDynamicGenres() {
    const movies = safeReadJSON(MOVIES_KEY, []);
    const seen = new Map();
    for (const g of ["Drama", "Action", "Comedy", "Thriller", CHINESE_GENRE, SERIES_GENRE]) {
      seen.set(g.toLowerCase(), g);
    }
    if (Array.isArray(movies)) {
      for (const m of movies) {
        const items = Array.isArray(m?.genres) && m.genres.length ? m.genres : [m?.genre];
        for (const item of items) {
          const g = normalizeGenreLabel(item);
          if (!g) continue;
          const key = g.toLowerCase();
          if (!seen.has(key)) seen.set(key, g);
        }
        if (Boolean(m?.is_series || m?.isSeries || m?.series)) {
          seen.set(SERIES_GENRE.toLowerCase(), SERIES_GENRE);
        }
        if (Boolean(m?.is_adult || m?.isAdult || m?.adult)) {
          seen.set(ADULT_GENRE.toLowerCase(), ADULT_GENRE);
        }
      }
    }
    seen.set(ADULT_GENRE.toLowerCase(), ADULT_GENRE);
    return Array.from(seen.values());
  }

  const style = document.createElement("style");
  style.textContent = `
    .ks-topbar{position:fixed;top:16px;left:50%;transform:translateX(-50%);z-index:50;width:min(1280px,calc(100% - 28px));display:flex;align-items:center;justify-content:space-between;gap:12px;padding:8px 14px;border-radius:999px;background:rgba(14,17,25,.88);backdrop-filter:blur(16px);border:1px solid rgba(255,255,255,.11);box-shadow:0 12px 32px rgba(0,0,0,.45);font-family:system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}
    .ks-brand{display:flex;align-items:center;gap:9px;font-weight:800;text-decoration:none;color:#f5f7fb;padding-left:4px;white-space:nowrap}
    .ks-badge{display:inline-grid;place-items:center;width:30px;height:30px;border-radius:9px;background:#e50914;color:#fff;font-size:.84rem}
    .ks-pills{display:flex;align-items:center;gap:4px;background:rgba(255,255,255,.04);padding:4px;border-radius:999px;border:1px solid rgba(255,255,255,.11)}
    .ks-item{display:inline-flex;align-items:center;gap:6px;color:#9aa4b5;text-decoration:none;font-size:.86rem;padding:7px 14px;border-radius:999px;background:transparent;border:none;cursor:pointer;white-space:nowrap;font-weight:600;touch-action:manipulation}
    .ks-item:hover,.ks-item.active{background:#fff;color:#090b10;font-weight:700}
    .ks-dd{position:relative}
    .ks-menu{position:absolute;top:calc(100% + 8px);left:0;min-width:180px;max-height:320px;overflow-y:auto;background:#121620;border:1px solid rgba(255,255,255,.11);border-radius:16px;padding:6px;display:grid;gap:2px;box-shadow:0 16px 36px rgba(0,0,0,.55)}
    .ks-menu a{color:#f5f7fb;text-decoration:none;font-size:.86rem;padding:8px 12px;border-radius:10px}
    .ks-menu a:hover{background:rgba(255,255,255,.09)}
    .ks-menu a.ks-adult{color:#fda4af;font-weight:700}
    .ks-right{position:relative;display:flex;align-items:center;gap:8px}
    .ks-search{display:inline-flex;align-items:center;gap:6px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.11);border-radius:999px;padding:7px 14px;color:#9aa4b5;font-size:.86rem;text-decoration:none;white-space:nowrap}
    .ks-search:hover{color:#f5f7fb;background:rgba(255,255,255,.09)}
    .ks-login-btn{background:#fff;color:#090b10;border:none;border-radius:999px;padding:8px 16px;font-weight:700;cursor:pointer;touch-action:manipulation}
    .ks-prof-btn{display:inline-flex;align-items:center;gap:9px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.11);border-radius:999px;padding:4px 12px 4px 5px;color:#f5f7fb;cursor:pointer;font-weight:700;touch-action:manipulation}
    .ks-av{width:30px;height:30px;border-radius:999px;background:#e50914;color:#fff;font-weight:800;display:grid;place-items:center}
    .ks-prof-menu{position:absolute;top:calc(100% + 12px);right:0;width:268px;background:#12151c;border:1px solid rgba(255,255,255,.11);border-radius:18px;padding:12px;display:grid;gap:4px;box-shadow:0 22px 48px rgba(0,0,0,.72)}
    .ks-prof-head{display:flex;align-items:center;gap:12px;padding:8px 8px 14px;border-bottom:1px solid rgba(255,255,255,.11);margin-bottom:4px}
    .ks-av-lg{width:42px;height:42px;border-radius:999px;background:#e50914;color:#fff;font-weight:800;font-size:1.08rem;display:grid;place-items:center;flex-shrink:0}
    .ks-pass-tag{display:inline-block;margin-top:4px;font-size:.74rem;font-weight:700;color:#86efac}
    .ks-p-item{width:100%;display:flex;align-items:center;gap:10px;background:transparent;border:none;border-radius:12px;padding:11px 12px;color:#f5f7fb;text-decoration:none;text-align:left;cursor:pointer;font-weight:600;font-size:.9rem}
    .ks-p-item:hover{background:rgba(255,255,255,.08)}
    .ks-div{height:1px;background:rgba(255,255,255,.11);margin:4px 0}
    [hidden]{display:none!important}
    @media (max-width:760px){
      .ks-search{display:none}
      .ks-topbar{flex-wrap:wrap;border-radius:24px;padding:8px 10px}
      .ks-pills{display:flex;order:3;width:100%;overflow-x:auto;scrollbar-width:none;-webkit-overflow-scrolling:touch}
      .ks-pills::-webkit-scrollbar{display:none}
      .ks-item{font-size:.78rem;padding:6px 10px}
    }
  `;
  document.head.appendChild(style);

  function buildHeaderHTML() {
    const session = readSession();
    const loggedIn = Boolean(session.contact);
    const label = session.name || session.contact || "Зочин";
    const initial = (String(label).trim()[0] || "G").toUpperCase();
    const hasPass = loggedIn && (session.permanent || Date.now() < session.expiresAt);
    const passLabel = !loggedIn
      ? ""
      : session.permanent
        ? "Үүрдийн эрх"
        : hasPass
          ? `${new Date(session.expiresAt).toLocaleDateString("mn-MN")} хүртэл`
          : "Эрх идэвхгүй";
    const genres = getDynamicGenres();
    const genreLinks = genres
      .map(g => {
        const isAdult = g === ADULT_GENRE;
        const param = isAdult ? "18%2B" : encodeURIComponent(g);
        return `<a href="genre.html?genre=${param}" class="${isAdult ? "ks-adult" : ""}">${escapeAttr(g)}</a>`;
      })
      .join("");

    return `
      <header class="ks-topbar">
        <a class="ks-brand" href="index.html"><span class="ks-badge">MK</span><span>MNKINO</span></a>
        <nav class="ks-pills" aria-label="Үндсэн цэс">
          <a class="ks-item ${page === "index.html" ? "active" : ""}" href="index.html">Нүүр</a>
          <div class="ks-dd">
            <button type="button" id="ksGenreBtn" class="ks-item ${page === "genre.html" ? "active" : ""}" aria-expanded="false">Жанр ▾</button>
            <div id="ksGenreMenu" class="ks-menu" hidden>${genreLinks}</div>
          </div>
          <a class="ks-item ${page === "catalog.html" ? "active" : ""}" href="catalog.html">MNKINO</a>
          <a class="ks-item ${page === "plans.html" ? "active" : ""}" href="plans.html">Багц</a>
          <a class="ks-item ${page === "purchased.html" ? "active" : ""}" href="purchased.html">Миний авсан</a>
        </nav>
        <div class="ks-right">
          <a class="ks-search" href="index.html#catalog">🔍 Хайх</a>
          <a id="ksAuthLink" href="login.html" ${loggedIn ? "hidden" : ""}><button type="button" class="ks-login-btn">Нэвтрэх</button></a>
          <button type="button" id="ksProfBtn" class="ks-prof-btn" aria-expanded="false" ${loggedIn ? "" : "hidden"}>
            <span class="ks-av">${escapeAttr(initial)}</span><span>${escapeAttr(label)}</span><span>▾</span>
          </button>
          <div id="ksProfMenu" class="ks-prof-menu" hidden>
            <div class="ks-prof-head">
              <div class="ks-av-lg">${escapeAttr(initial)}</div>
              <div>
                <div style="font-weight:800;">${escapeAttr(label)}</div>
                <div style="color:#8f99ab;font-size:.82rem;">${escapeAttr(fmtPhone(session.contact))}</div>
                ${loggedIn ? `<div class="ks-pass-tag">${escapeAttr(passLabel)}</div>` : ""}
              </div>
            </div>
            <a class="ks-p-item" href="plans.html">✨ Миний багц</a>
            <a class="ks-p-item" href="settings.html">⚙ Тохиргоо</a>
            <a class="ks-p-item" href="admin.html">🛠 Админ</a>
            <div class="ks-div"></div>
            <button type="button" id="ksLogoutBtn" class="ks-p-item">↪ Гарах</button>
          </div>
        </div>
      </header>
    `;
  }

  function bindHeaderEvents() {
    const gBtn = document.getElementById("ksGenreBtn");
    const gMenu = document.getElementById("ksGenreMenu");
    const pBtn = document.getElementById("ksProfBtn");
    const pMenu = document.getElementById("ksProfMenu");

    gBtn?.addEventListener("click", e => {
      e.stopPropagation();
      const open = Boolean(gMenu?.hidden);
      if (gMenu) gMenu.hidden = !open;
      if (pMenu) pMenu.hidden = true;
      gBtn.setAttribute("aria-expanded", String(open));
      pBtn?.setAttribute("aria-expanded", "false");
    });

    pBtn?.addEventListener("click", e => {
      e.stopPropagation();
      const open = Boolean(pMenu?.hidden);
      if (pMenu) pMenu.hidden = !open;
      if (gMenu) gMenu.hidden = true;
      pBtn.setAttribute("aria-expanded", String(open));
      gBtn?.setAttribute("aria-expanded", "false");
    });

    document.addEventListener("click", () => {
      if (gMenu) gMenu.hidden = true;
      if (pMenu) pMenu.hidden = true;
      gBtn?.setAttribute("aria-expanded", "false");
      pBtn?.setAttribute("aria-expanded", "false");
    });

    document.getElementById("ksLogoutBtn")?.addEventListener("click", () => {
      try { localStorage.removeItem(SESSION_KEY); } catch {}
      location.href = "index.html";
    });
  }

  function mountOrSyncHeader() {
    if (!document.body) return;
    const html = buildHeaderHTML();
    const existing = document.querySelector("header.ks-topbar") || document.querySelector("header");
    if (existing) existing.outerHTML = html;
    else document.body.insertAdjacentHTML("afterbegin", html);
    bindHeaderEvents();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mountOrSyncHeader);
  } else {
    mountOrSyncHeader();
  }

  window.addEventListener("storage", e => {
    if (e.key === SESSION_KEY || e.key === MOVIES_KEY) {
      mountOrSyncHeader();
    }
  });
})();
