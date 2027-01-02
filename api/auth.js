import crypto from "node:crypto";
import { getSupabase } from "../lib/qpay-store.js";

function normalizePhone(raw) {
  const digits = String(raw || "").replace(/\D/g, "");
  if (digits.startsWith("976") && digits.length === 11) return `+${digits}`;
  if (digits.length === 8) return `+976${digits}`;
  return String(raw || "").trim();
}

function hashPin(pin) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(String(pin), salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

function verifyPin(pin, storedHash) {
  const [salt, keyHex] = String(storedHash || "").split(":");
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(String(pin), salt, 64);
  const stored = Buffer.from(keyHex, "hex");
  return derived.length === stored.length && crypto.timingSafeEqual(derived, stored);
}

function toPublicUser(row) {
  return {
    contact: row.contact,
    name: row.name,
    expiresAt: Number(row.expires_at || 0),
    permanent: Boolean(row.permanent),
    purchasedIds: Array.isArray(row.purchased_ids) ? row.purchased_ids : [],
  };
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const { action, contact: rawContact, name, pin } = req.body || {};
    const contact = normalizePhone(rawContact);

    if (!contact) {
      return res.status(400).json({ error: "Утасны дугаар шаардлагатай." });
    }

    const supabase = getSupabase();

    if (action === "check") {
      const { data, error } = await supabase
        .from("app_users")
        .select("contact")
        .eq("contact", contact)
        .maybeSingle();

      if (error) throw error;
      return res.status(200).json({ exists: Boolean(data) });
    }

    if (action === "register") {
      const cleanName = String(name || "").trim();
      const cleanPin = String(pin || "").trim();

      if (cleanName.length < 2) {
        return res.status(400).json({ error: "Бүтэн нэрээ оруулна уу." });
      }
      if (!/^\d{4}$/.test(cleanPin)) {
        return res.status(400).json({ error: "PIN код 4 оронтой тоо байх ёстой." });
      }

      const { data: existing, error: checkErr } = await supabase
        .from("app_users")
        .select("contact")
        .eq("contact", contact)
        .maybeSingle();

      if (checkErr) throw checkErr;
      if (existing) {
        return res.status(409).json({
          error: "Энэ дугаараар аль хэдийн хаяг нээгдсэн байна. Дахин бүртгэх боломжгүй.",
        });
      }

      const { data: created, error: insertErr } = await supabase
        .from("app_users")
        .insert({
          contact,
          name: cleanName,
          pin_hash: hashPin(cleanPin),
          expires_at: 0,
          permanent: false,
          purchased_ids: [],
          updated_at: new Date().toISOString(),
        })
        .select("contact, name, expires_at, permanent, purchased_ids")
        .single();

      if (insertErr) throw insertErr;
      return res.status(201).json({ user: toPublicUser(created) });
    }

    if (action === "login") {
      const cleanPin = String(pin || "").trim();
      if (!/^\d{4}$/.test(cleanPin)) {
        return res.status(400).json({ error: "4 оронтой PIN кодоо оруулна уу." });
      }

      const { data: user, error } = await supabase
        .from("app_users")
        .select("contact, name, pin_hash, expires_at, permanent, purchased_ids")
        .eq("contact", contact)
        .maybeSingle();

      if (error) throw error;
      if (!user) {
        return res.status(404).json({ error: "Хэрэглэгч олдсонгүй." });
      }
      if (!verifyPin(cleanPin, user.pin_hash)) {
        return res.status(401).json({ error: "PIN код буруу байна." });
      }

      return res.status(200).json({ user: toPublicUser(user) });
    }

    return res.status(400).json({ error: "Буруу үйлдэл." });
  } catch (err) {
    return res.status(500).json({ error: err.message || "Серверийн алдаа." });
  }
}
