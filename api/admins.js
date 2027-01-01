import crypto from "crypto";

const SUPABASE_URL = (process.env.SUPABASE_URL || "").replace(/\/+$/, "");
const SUPABASE_SERVICE_ROLE_KEY = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
const SUPER_PHONE = normalizePhone(process.env.SUPER_ADMIN_PHONE || "+97694299283");
const SUPER_PIN = String(process.env.SUPER_ADMIN_PIN || "1011").trim();
const AUTH_SECRET = (process.env.ADMIN_SESSION_SECRET || "").trim();

function normalizePhone(raw = "") {
  const d = String(raw).replace(/\D/g, "");
  if (d.startsWith("976") && d.length === 11) return `+${d}`;
  if (d.length === 8) return `+976${d}`;
  return String(raw).trim();
}

function hashPin(pin) {
  return crypto.createHash("sha256").update(`${AUTH_SECRET}:${String(pin).trim()}`).digest("hex");
}

function signPermanentToken(payload) {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = crypto.createHmac("sha256", AUTH_SECRET).update(body).digest("base64url");
  return `${body}.${sig}`;
}

function verifyPermanentToken(token = "") {
  const parts = String(token).split(".");
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  const expected = crypto.createHmac("sha256", AUTH_SECRET).update(body).digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    return JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
  } catch {
    return null;
  }
}

async function sbRequest(path, options = {}) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    ...options,
    headers: {
      apikey: SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });

  const rawText = await res.text();
  if (!res.ok) {
    throw new Error(`Supabase error ${res.status}: ${rawText}`);
  }
  if (!rawText || res.status === 204) return null;

  try {
    return JSON.parse(rawText);
  } catch {
    return null;
  }
}

function parseBody(req) {
  if (!req.body) return {};
  if (typeof req.body === "string") {
    const trimmed = req.body.trim();
    if (!trimmed) return {};
    try {
      return JSON.parse(trimmed);
    } catch {
      return {};
    }
  }
  return typeof req.body === "object" ? req.body : {};
}

export default async function handler(req, res) {
  try {
    if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY || !AUTH_SECRET) {
      return res.status(500).json({ error: "Server env хувьсагчууд дутуу байна." });
    }

    const body = parseBody(req);

    // 1. Нэвтрэх
    if (req.method === "POST" && body.action === "login") {
      const phone = normalizePhone(body.phone);
      const pin = String(body.pin || "").trim();

      if (phone === SUPER_PHONE && pin === SUPER_PIN) {
        const admin = { phone: SUPER_PHONE, name: "Үндсэн Админ", isRoot: true };
        const token = signPermanentToken(admin);
        return res.status(200).json({ token, admin });
      }

      const rows = await sbRequest(
        `admin_users?phone=eq.${encodeURIComponent(phone)}&select=name,phone,pin_hash,is_root&limit=1`
      );
      const row = rows?.[0];
      if (!row || row.pin_hash !== hashPin(pin)) {
        return res.status(401).json({ error: "Дугаар эсвэл PIN буруу байна." });
      }

      const admin = { phone: row.phone, name: row.name, isRoot: Boolean(row.is_root) };
      const token = signPermanentToken(admin);
      return res.status(200).json({ token, admin });
    }

    // 2. Токен шалгах
    const authHeader = req.headers.authorization || "";
    const token = authHeader.replace(/^Bearer\s+/i, "").trim();
    const session = verifyPermanentToken(token);
    if (!session?.phone) {
      return res.status(401).json({ error: "Нэвтрэх шаардлагатай." });
    }

    const sessionPhone = normalizePhone(session.phone);
    const isRoot = sessionPhone === SUPER_PHONE;
    if (!isRoot) {
      const existing = await sbRequest(
        `admin_users?phone=eq.${encodeURIComponent(sessionPhone)}&select=phone&limit=1`
      );
      if (!existing?.length) {
        return res.status(403).json({ error: "Админ эрх хасагдсан байна." });
      }
    }

    // 3. Жагсаалт
    if (req.method === "GET") {
      if (!isRoot) return res.status(403).json({ error: "Зөвхөн үндсэн админ харна." });
      const rows = await sbRequest("admin_users?select=name,phone,is_root,created_at&order=created_at.asc");
      return res.status(200).json([
        { name: "Үндсэн Админ", phone: SUPER_PHONE, is_root: true },
        ...(rows || []).filter((r) => normalizePhone(r.phone) !== SUPER_PHONE),
      ]);
    }

    // 4. Админ эрх олгох
    if (req.method === "POST") {
      if (!isRoot) return res.status(403).json({ error: "Зөвхөн үндсэн админ эрх олгоно." });
      const name = String(body.name || "").trim();
      const phone = normalizePhone(body.phone);
      const pin = String(body.pin || "").trim();

      if (name.length < 2 || !/^\+976\d{8}$/.test(phone) || !/^\d{4}$/.test(pin)) {
        return res.status(400).json({ error: "Нэр, дугаар эсвэл 4 оронтой PIN буруу." });
      }
      if (phone === SUPER_PHONE) {
        return res.status(409).json({ error: "Үндсэн админ аль хэдийн байна." });
      }

      await sbRequest("admin_users?on_conflict=phone", {
        method: "POST",
        headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
        body: JSON.stringify([{
          name,
          phone,
          pin_hash: hashPin(pin),
          is_root: false,
        }]),
      });

      return res.status(201).json({ ok: true, admin: { name, phone, isRoot: false } });
    }

    // 5. Эрх хасах
    if (req.method === "DELETE") {
      if (!isRoot) return res.status(403).json({ error: "Зөвхөн үндсэн админ эрх хасна." });
      const phone = normalizePhone(req.query?.phone || body.phone || "");
      if (!phone || phone === SUPER_PHONE) {
        return res.status(400).json({ error: "Устгах боломжгүй." });
      }
      await sbRequest(`admin_users?phone=eq.${encodeURIComponent(phone)}`, { method: "DELETE" });
      return res.status(200).json({ ok: true });
    }

    return res.status(405).json({ error: "Method not allowed" });
  } catch (err) {
    console.error("/api/admins error:", err);
    return res.status(500).json({ error: err?.message || "Internal server error" });
  }
}
