<!DOCTYPE html>
<html lang="mn">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Кино Сан — Нэвтрэх</title>
  <link rel="icon" type="image/svg+xml" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='14' fill='%23e50914'/%3E%3Ctext x='50%25' y='56%25' dominant-baseline='middle' text-anchor='middle' fill='white' font-family='Arial,sans-serif' font-weight='bold' font-size='30'%3EKS%3C/text%3E%3C/svg%3E" />
  <style>
    :root {
      --bg: #090b10;
      --panel: #10131a;
      --card: #181c26;
      --text: #f5f7fb;
      --muted: #8f99ab;
      --accent: #e50914;
      --danger: #f87171;
      --border: rgba(255, 255, 255, 0.11);
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    [hidden] { display: none !important; }
    body {
      font-family: system-ui, -apple-system, sans-serif;
      background: var(--bg);
      color: var(--text);
      min-height: 100vh;
      display: grid;
      grid-template-columns: 1.15fr 0.85fr;
      overflow-x: hidden;
    }

    /* Left poster showcase */
    .visual-side {
      position: relative;
      min-height: 100vh;
      background:
        radial-gradient(circle at 60% 28%, rgba(229, 9, 20, 0.24), transparent 45%),
        linear-gradient(160deg, #1b1824 0%, #0d1018 55%, #07090e 100%);
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      padding: 28px;
      border-right: 1px solid var(--border);
      overflow: hidden;
    }
    .poster-art {
      position: absolute;
      inset: 0;
      background:
        radial-gradient(ellipse at 52% 38%, rgba(235, 195, 125, 0.16), transparent 42%),
        linear-gradient(180deg, rgba(9, 11, 16, 0.25) 0%, rgba(9, 11, 16, 0.15) 50%, rgba(9, 11, 16, 0.92) 100%);
      pointer-events: none;
    }
    .top-bar {
      position: relative;
      z-index: 2;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }
    .brand {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      text-decoration: none;
      color: var(--text);
      font-weight: 800;
      letter-spacing: 0.04em;
      background: rgba(14, 17, 25, 0.72);
      border: 1px solid var(--border);
      padding: 7px 14px 7px 8px;
      border-radius: 999px;
      backdrop-filter: blur(10px);
    }
    .brand-badge {
      display: inline-grid;
      place-items: center;
      width: 28px;
      height: 28px;
      border-radius: 9px;
      background: var(--accent);
      color: #fff;
      font-size: 0.82rem;
    }
    .back-link {
      text-decoration: none;
      color: var(--text);
      font-size: 0.88rem;
      font-weight: 600;
      background: rgba(14, 17, 25, 0.72);
      border: 1px solid var(--border);
      padding: 8px 16px;
      border-radius: 999px;
      backdrop-filter: blur(10px);
    }
    .back-link:hover { background: #fff; color: #090b10; }
    .visual-caption {
      position: relative;
      z-index: 2;
      max-width: 440px;
    }
    .visual-caption span {
      display: inline-block;
      font-size: 0.74rem;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      color: #fca5a5;
      margin-bottom: 8px;
    }
    .visual-caption h2 {
      font-size: clamp(1.6rem, 2.8vw, 2.35rem);
      line-height: 1.15;
      margin-bottom: 8px;
    }
    .visual-caption p { color: #cbd3e1; font-size: 0.95rem; }

    /* Right keypad login panel */
    .auth-side {
      background: var(--panel);
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 36px clamp(22px, 4vw, 56px);
    }
    .auth-box {
      width: min(420px, 100%);
      display: grid;
      gap: 16px;
    }
    .kicker {
      font-size: 0.74rem;
      font-weight: 700;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      color: var(--muted);
    }
    h1 { font-size: clamp(1.9rem, 3vw, 2.4rem); line-height: 1.12; }
    .subtitle { color: var(--muted); font-size: 0.92rem; line-height: 1.5; }

    .phone-box {
      display: flex;
      align-items: center;
      gap: 12px;
      background: rgba(255, 255, 255, 0.03);
      border: 1px solid var(--border);
      border-radius: 14px;
      padding: 15px 18px;
      margin-top: 4px;
    }
    .prefix {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      color: var(--muted);
      font-weight: 700;
      font-size: 0.98rem;
      padding-right: 12px;
      border-right: 1px solid var(--border);
      user-select: none;
    }
    .phone-display {
      flex: 1;
      font-size: 1.35rem;
      font-weight: 700;
      letter-spacing: 0.08em;
      color: var(--text);
      min-height: 1.9rem;
    }
    .phone-display.placeholder { color: rgba(143, 153, 171, 0.45); font-weight: 500; }

    .otp-display {
      display: grid;
      grid-template-columns: repeat(6, 1fr);
      gap: 8px;
      margin-top: 4px;
    }
    .otp-cell {
      height: 54px;
      border-radius: 12px;
      border: 1px solid var(--border);
      background: rgba(255, 255, 255, 0.03);
      display: grid;
      place-items: center;
      font-size: 1.35rem;
      font-weight: 800;
    }
    .otp-cell.filled { border-color: rgba(255, 255, 255, 0.42); }

    /* Numeric keypad below input */
    .keypad {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 10px;
    }
    .key-btn {
      height: 56px;
      border-radius: 12px;
      background: var(--card);
      border: 1px solid var(--border);
      color: var(--text);
      font-size: 1.18rem;
      font-weight: 700;
      cursor: pointer;
      display: grid;
      place-items: center;
      transition: background 0.12s ease, transform 0.08s ease;
      user-select: none;
    }
    .key-btn:hover { background: #222837; }
    .key-btn:active { transform: scale(0.97); }
    .key-btn.empty { background: transparent; border-color: transparent; cursor: default; pointer-events: none; }
    .key-btn.backspace { background: transparent; border-color: transparent; color: var(--muted); }
    .key-btn.backspace:hover { color: var(--text); background: rgba(255, 255, 255, 0.05); }

    .submit-btn {
      width: 100%;
      height: 50px;
      border-radius: 12px;
      border: none;
      background: #9ca3af;
      color: #090b10;
      font-size: 0.98rem;
      font-weight: 800;
      cursor: pointer;
      transition: background 0.15s ease, opacity 0.15s ease;
    }
    .submit-btn.ready { background: #fff; color: #090b10; }
    .submit-btn:disabled { opacity: 0.65; cursor: not-allowed; }

    .meta-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 0.84rem;
      color: var(--muted);
    }
    .link-btn {
      background: none;
      border: none;
      color: #fca5a5;
      font: inherit;
      font-weight: 600;
      text-decoration: underline;
      cursor: pointer;
    }
    .link-btn:disabled { color: var(--muted); text-decoration: none; cursor: not-allowed; }
    .error-text { color: var(--danger); font-size: 0.85rem; min-height: 1.2em; }
    .legal {
      text-align: center;
      font-size: 0.78rem;
      color: var(--muted);
      line-height: 1.5;
    }
    .legal a { color: #f87171; text-decoration: none; }
    .legal a:hover { text-decoration: underline; }

    .toast {
      position: fixed;
      bottom: 22px;
      right: 22px;
      z-index: 70;
      background: var(--card);
      border: 1px solid rgba(229, 9, 20, 0.55);
      padding: 12px 16px;
      border-radius: 12px;
      font-size: 0.9rem;
    }

    @media (max-width: 920px) {
      body { grid-template-columns: 1fr; }
      .visual-side { min-height: 240px; border-right: none; border-bottom: 1px solid var(--border); }
    }
  </style>
</head>
<body>
  <section class="visual-side">
    <div class="poster-art"></div>
    <div class="top-bar">
      <a class="brand" href="index.html">
        <span class="brand-badge">KS</span>
        <span>КИНО САН</span>
      </a>
      <a class="back-link" href="catalog.html">Кино сан →</a>
    </div>
    <div class="visual-caption">
      <span>Онцгой үзвэр</span>
      <h2>Нэг эрхээр бүх кино, цуврал</h2>
      <p>Утасны дугаараараа нэвтэрч баталгаажуулаад багцаа идэвхжүүлнэ үү.</p>
    </div>
  </section>

  <main class="auth-side">
    <div class="auth-box">
      <!-- Step 1: Phone -->
      <div id="phoneStep" style="display:grid;gap:14px;">
        <div class="kicker">Нэвтрэх</div>
        <h1>Тавтай морил</h1>
        <p class="subtitle">Утасны дугаараа оруулна уу. Бүртгэлгүй бол автоматаар шинэ бүртгэл үүснэ.</p>

        <div class="phone-box" aria-live="polite">
          <div class="prefix"><span>MN</span><span>+976</span></div>
          <div id="phoneDisplay" class="phone-display placeholder">9999 9999</div>
        </div>

        <div class="keypad" id="phoneKeypad"></div>

        <div id="phoneError" class="error-text"></div>
        <button id="phoneContinueBtn" class="submit-btn" type="button" disabled>Үргэлжлүүлэх</button>
      </div>

      <!-- Step 2: OTP -->
      <div id="otpStep" style="display:grid;gap:14px;" hidden>
        <div class="kicker">Баталгаажуулалт</div>
        <h1>Код оруулах</h1>
        <p id="otpSubtitle" class="subtitle">+976 дугаарт илгээсэн 6 оронтой кодыг оруулна уу (demo: 123456).</p>

        <div class="otp-display" id="otpCells"></div>

        <div class="meta-row">
          <span id="otpTimer">Үлдсэн хугацаа: 05:00</span>
          <button id="resendOtpBtn" class="link-btn" type="button" disabled>Дахин илгээх</button>
        </div>

        <div class="keypad" id="otpKeypad"></div>

        <div id="otpError" class="error-text"></div>
        <button id="otpVerifyBtn" class="submit-btn" type="button" disabled>Баталгаажуулах</button>
        <button id="backPhoneBtn" class="link-btn" type="button" style="justify-self:center;">Дугаар өөрчлөх</button>
      </div>

      <p class="legal">
        Үргэлжлүүлснээр та <a href="plans.html">Үйлчилгээний нөхцөл</a> болон <a href="index.html">Нууцлалын бодлого</a>-г зөвшөөрч байна.
      </p>
    </div>
  </main>

  <div id="toast" class="toast" hidden></div>

  <script>
    const SESSION_KEY = "kinosan_member_v1";
    const USERS_KEY = "kinosan_users_v1";
    const DEMO_OTP = "123456";

    let phoneDigits = "";
    let otpDigits = "";
    let otpDeadline = 0;
    let otpInterval = null;
    let toastTimer = null;

    function readJSON(key, fallback) {
      try { const r = localStorage.getItem(key); return r ? JSON.parse(r) : fallback; } catch { return fallback; }
    }
    function showToast(msg) {
      const el = document.getElementById("toast");
      el.textContent = msg; el.hidden = false;
      clearTimeout(toastTimer); toastTimer = setTimeout(() => { el.hidden = true; }, 2600);
    }

    function buildKeypad(containerId, onDigit, onBackspace) {
      const layout = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "back"];
      const el = document.getElementById(containerId);
      el.innerHTML = layout.map(k => {
        if (k === "") return `<span class="key-btn empty" aria-hidden="true"></span>`;
        if (k === "back") {
          return `<button type="button" class="key-btn backspace" data-key="back" aria-label="Устгах">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M21 6H8l-5 6 5 6h13a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2Z"/><path d="m17 9-6 6M11 9l6 6"/>
            </svg>
          </button>`;
        }
        return `<button type="button" class="key-btn" data-key="${k}">${k}</button>`;
      }).join("");

      el.addEventListener("click", e => {
        const btn = e.target.closest(".key-btn");
        if (!btn) return;
        const key = btn.dataset.key;
        if (key === "back") onBackspace();
        else if (key) onDigit(key);
      });
    }

    function renderPhone() {
      const display = document.getElementById("phoneDisplay");
      if (!phoneDigits) {
        display.textContent = "9999 9999";
        display.classList.add("placeholder");
      } else {
        const formatted = phoneDigits.length > 4
          ? `${phoneDigits.slice(0, 4)} ${phoneDigits.slice(4)}`
          : phoneDigits;
        display.textContent = formatted;
        display.classList.remove("placeholder");
      }
      const btn = document.getElementById("phoneContinueBtn");
      const ready = phoneDigits.length === 8;
      btn.disabled = !ready;
      btn.classList.toggle("ready", ready);
    }

    function renderOtpCells() {
      const el = document.getElementById("otpCells");
      el.innerHTML = Array.from({ length: 6 }, (_, i) => {
        const ch = otpDigits[i] || "";
        return `<div class="otp-cell ${ch ? "filled" : ""}">${ch}</div>`;
      }).join("");
      const btn = document.getElementById("otpVerifyBtn");
      const ready = otpDigits.length === 6;
      btn.disabled = !ready;
      btn.classList.toggle("ready", ready);
    }

    function startOtpTimer() {
      clearInterval(otpInterval);
      otpDeadline = Date.now() + 5 * 60 * 1000;
      const timerEl = document.getElementById("otpTimer");
      const resendBtn = document.getElementById("resendOtpBtn");
      resendBtn.disabled = true;

      const tick = () => {
        const left = Math.max(0, Math.ceil((otpDeadline - Date.now()) / 1000));
        timerEl.textContent = `Үлдсэн хугацаа: ${String(Math.floor(left / 60)).padStart(2, "0")}:${String(left % 60).padStart(2, "0")}`;
        if (left === 0) {
          clearInterval(otpInterval);
          resendBtn.disabled = false;
          document.getElementById("otpError").textContent = "Кодын хугацаа дууссан. Дахин илгээнэ үү.";
        }
      };
      tick();
      otpInterval = setInterval(tick, 1000);
    }

    function openOtpStep() {
      otpDigits = "";
      renderOtpCells();
      document.getElementById("otpError").textContent = "";
      document.getElementById("otpSubtitle").textContent =
        `+976 ${phoneDigits.slice(0, 4)} ${phoneDigits.slice(4)} дугаарт илгээсэн 6 оронтой кодыг оруулна уу (demo: 123456).`;
      document.getElementById("phoneStep").hidden = true;
      document.getElementById("otpStep").hidden = false;
      startOtpTimer();
      showToast("Баталгаажуулах код илгээгдлээ (demo: 123456).");
    }

    buildKeypad(
      "phoneKeypad",
      d => { if (phoneDigits.length < 8) { phoneDigits += d; document.getElementById("phoneError").textContent = ""; renderPhone(); } },
      () => { phoneDigits = phoneDigits.slice(0, -1); renderPhone(); }
    );

    buildKeypad(
      "otpKeypad",
      d => { if (otpDigits.length < 6) { otpDigits += d; document.getElementById("otpError").textContent = ""; renderOtpCells(); } },
      () => { otpDigits = otpDigits.slice(0, -1); renderOtpCells(); }
    );

    document.getElementById("phoneContinueBtn").addEventListener("click", () => {
      if (phoneDigits.length !== 8) {
        document.getElementById("phoneError").textContent = "8 оронтой утасны дугаар оруулна уу.";
        return;
      }
      openOtpStep();
    });

    document.getElementById("resendOtpBtn").addEventListener("click", () => {
      document.getElementById("otpError").textContent = "";
      otpDigits = "";
      renderOtpCells();
      startOtpTimer();
      showToast("Код дахин илгээгдлээ (demo: 123456).");
    });

    document.getElementById("backPhoneBtn").addEventListener("click", () => {
      clearInterval(otpInterval);
      document.getElementById("otpStep").hidden = true;
      document.getElementById("phoneStep").hidden = false;
    });

    document.getElementById("otpVerifyBtn").addEventListener("click", () => {
      const errEl = document.getElementById("otpError");
      if (Date.now() > otpDeadline) {
        errEl.textContent = "Кодын хугацаа дууссан. Дахин илгээнэ үү.";
        return;
      }
      if (otpDigits !== DEMO_OTP) {
        errEl.textContent = "Код буруу байна (demo код: 123456).";
        return;
      }

      const contact = `+976${phoneDigits}`;
      const users = readJSON(USERS_KEY, []);
      let user = users.find(u => u.contact === contact);
      if (!user) {
        user = { name: `+976 ${phoneDigits.slice(0, 4)} ${phoneDigits.slice(4)}`, contact, verified: true, expiresAt: 0 };
        users.push(user);
        localStorage.setItem(USERS_KEY, JSON.stringify(users));
      }

      const session = { contact: user.contact, name: user.name, expiresAt: user.expiresAt || 0 };
      localStorage.setItem(SESSION_KEY, JSON.stringify(session));
      showToast("Амжилттай нэвтэрлээ!");
      setTimeout(() => { window.location.href = "index.html"; }, 500);
    });

    renderPhone();
  </script>
</body>
</html>
