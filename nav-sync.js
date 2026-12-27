(() => {
  const SESSION_KEY = "kinosan_member_v1";
  const page = (location.pathname.split("/").pop() || "index.html").toLowerCase();

  function readSession() {
    try { return JSON.parse(localStorage.getItem(SESSION_KEY) || "null") || { contact: null, name: null, expiresAt: 0 }; }
    catch { return { contact: null, name: null, expiresAt: 0 }; }
  }

  function fmtPhone(c) {
    if (!c) return "";
    const d = c.replace(/^\+976/, "").replace(/\D/g, "");
    return c.startsWith("+976") && d.length === 8 ? `+976 ${d.slice(0, 4)} ${d.slice(4)}` : c;
  }

  const style = document.createElement("style");
  style.textContent = `
    .ks-topbar{position:fixed;top:16px;left:50%;transform:translateX(-50%);z-index:50;width:min(1280px,calc(100% - 28px));display:flex;align-items:center;justify-content:space-between;gap:12px;padding:8px 14px;border-radius:999px;background:rgba(14,17,25,.88);backdrop-filter:blur(16px);border:1px solid rgba(255,255,255,.11);box-shadow:0 12px 32px rgba(0,0,0,.45);font-family:system-ui,-apple-system,sans-serif}
    .ks-brand{display:flex;align-items:center;gap:9px;font-weight:800;text-decoration:none;color:#f5f7fb;padding-left:4px;white-space:nowrap}
    .ks-badge{display:inline-grid;place-items:center;width:30px;height:30px;border-radius:9px;background:#e50914;color:#fff;font-size:.84rem}
    .ks-pills{display:flex;align-items:center;gap:4px;background:rgba(255,255,255,.04);padding:4px;border-radius:999px;border:1px solid rgba(255,255,255,.11)}
    .ks-item{display:inline-flex;align-items:center;gap:6px;color:#9aa4b5;text-decoration:none;font-size:.86rem;padding:7px 14px;border-radius:999px;background:transparent;border:none;cursor:pointer;white-space:nowrap;font-weight:600}
    .ks-item:hover,.ks-item.active{background:#fff;color:#090b10;font-weight:700}
    .ks-dd{position:relative}
    .ks-menu{position:absolute;top:calc(100% + 8px);left:0;min-width:170px;background:#121620;border:1px solid rgba(255,255,255,.11);border-radius:16px;padding:6px;display:grid;gap:2px;box-shadow:0 16px 36px rgba(0,0,0,.55)}
    .ks-menu a{color:#f5f7fb;text-decoration:none;font-size:.86rem;padding:8px 12px;border-radius:10px}
    .ks-menu a:hover{background:rgba(255,255,255,.09)}
    .ks-right{position:relative;display:flex;align-items:center;gap:8px}
    .ks-search{display:inline-flex;align-items:center;gap:6px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.11);border-radius:999px;padding:7px 14px;color:#9aa4b5;font-size:.86rem;text-decoration:none;white-space:nowrap}
    .ks-login-btn{background:#fff;color:#090b10;border:none;border-radius:999px;padding:8px 16px;font-weight:700;cursor:pointer}
    .ks-prof-btn{display:inline-flex;align-items:center;gap:9px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.11);border-radius:999px;padding:4px 12px 4px 5px;color:#f5f7fb;cursor:pointer;font-weight:700}
    .ks-av{width:30px;height:30px;border-radius:999px;background:#e50914;color:#fff;font-weight:800;display:grid;place-items:center}
    .ks-prof-menu{position:absolute;top:calc(100% + 12px);right:0;width:268px;background:#12151c;border:1px solid rgba(255,255,255,.11);border-radius:18px;padding:12px;display:grid;gap:4px;box-shadow:0 22px 48px rgba(0,0,0,.72)}
    .ks-prof-head{display:flex;align-items:center;gap:12px;padding:8px 8px 14px;border-bottom:1px solid rgba(255,255,255,.11);margin-bottom:4px}
    .ks-av-lg{width:42px;height:42px;border-radius:999px;background:#e50914;color:#fff;font-weight:800;font-size:1.08rem;display:grid;place-items:center;flex-shrink:0}
    .ks-p-item{width:100%;display:flex;align-items:center;gap:10px;background:transparent;border:none;border-radius:12px;padding:11px 12px;color:#f5f7fb;text-decoration:none;text-align:left;cursor:pointer;font-weight:600;font-size:.9rem}
    .ks-p-item:hover{background:rgba(255,255,255,.08)}
    .ks-div{height:1px;background:rgba(255,255,255,.11);margin:4px 0}
    [hidden]{display:none!important}
    @media (max-width:760px){.ks-pills,.ks-search{display:none}}
  `;
  document.head.appendChild(style);

  const session = readSession();
  const loggedIn = Boolean(session.contact);
  const label = session.name || session.contact || "Зочин";
  const initial = (label.trim()[0] || "G").toUpperCase();

  const headerHTML = `
    <header class="ks-topbar">
      <a class="ks-brand" href="index.html"><span class="ks-badge">KS</span><span>КИНО САН</span></a>
      <nav class="ks-pills">
        <a class="ks-item ${page === "index.html" ? "active" : ""}" href="index.html">Нүүр</a>
        <div class="ks-dd">
          <button type="button" id="ksGenreBtn" class="ks-item ${page === "genre.html" ? "active" : ""}">Жанр ▾</button>
          <div id="ksGenreMenu" class="ks-menu" hidden>
            <a href="genre.html?genre=Drama">Drama</a>
            <a href="genre.html?genre=Action">Action</a>
            <a href="genre.html?genre=Comedy">Comedy</a>
            <a href="genre.html?genre=Thriller">Thriller</a>
          </div>
        </div>
        <a class="ks-item ${page === "catalog.html" ? "active" : ""}" href="catalog.html">Кино сан</a>
        <a class="ks-item ${page === "plans.html" ? "active" : ""}" href="plans.html">Багц</a>
        <a class="ks-item ${page === "purchased.html" ? "active" : ""}" href="purchased.html">Миний авсан</a>
      </nav>
      <div class="ks-right">
        <a class="ks-search" href="index.html#catalog">🔍 Хайх</a>
        <a id="ksAuthLink" href="login.html" ${loggedIn ? "hidden" : ""}><button type="button" class="ks-login-btn">Нэвтрэх</button></a>
        <button type="button" id="ksProfBtn" class="ks-prof-btn" ${loggedIn ? "" : "hidden"}>
          <span class="ks-av">${initial}</span><span>${label}</span><span>▾</span>
        </button>
        <div id="ksProfMenu" class="ks-prof-menu" hidden>
          <div class="ks-prof-head">
            <div class="ks-av-lg">${initial}</div>
            <div><div style="font-weight:800;">${label}</div><div style="color:#8f99ab;font-size:.82rem;">${fmtPhone(session.contact)}</div></div>
          </div>
          <a class="ks-p-item" href="plans.html">✨ Миний багц</a>
          <a class="ks-p-item" href="settings.html">⚙ Тохиргоо</a>
          <div class="ks-div"></div>
          <button type="button" id="ksLogoutBtn" class="ks-p-item">↪ Гарах</button>
        </div>
      </div>
    </header>
  `;

  document.addEventListener("DOMContentLoaded", () => {
    const existing = document.querySelector("header");
    if (existing) existing.outerHTML = headerHTML;
    else document.body.insertAdjacentHTML("afterbegin", headerHTML);

    const gBtn = document.getElementById("ksGenreBtn"), gMenu = document.getElementById("ksGenreMenu");
    const pBtn = document.getElementById("ksProfBtn"), pMenu = document.getElementById("ksProfMenu");
    gBtn?.addEventListener("click", e => { e.stopPropagation(); const o = gMenu.hidden; gMenu.hidden = !o; pMenu.hidden = true; });
    pBtn?.addEventListener("click", e => { e.stopPropagation(); const o = pMenu.hidden; pMenu.hidden = !o; gMenu.hidden = true; });
    document.addEventListener("click", () => { if (gMenu) gMenu.hidden = true; if (pMenu) pMenu.hidden = true; });
    document.getElementById("ksLogoutBtn")?.addEventListener("click", () => {
      localStorage.removeItem(SESSION_KEY);
      location.href = "index.html";
    });
  });
})();
