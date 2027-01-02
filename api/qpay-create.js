import { saveInvoiceMeta } from "../lib/qpay-store.js";

const PLAN_PRICES = {
  "7d": { amount: 9500, label: "MNDRAMA 7 хоног" },
  "1m": { amount: 19500, label: "MNDRAMA 1 сар" },
  "3m": { amount: 39500, label: "MNDRAMA 3 сар" },
  perm: { amount: 199500, label: "MNDRAMA Үүрдийн эрх" },
};

const DEFAULT_MOVIE_PRICE = 4500;
const MIN_MOVIE_PRICE = 500;
const MAX_MOVIE_PRICE = 500000;

function sanitizeText(value, maxLen = 60) {
  return String(value ?? "")
    .replace(/[\r\n\t]+/g, " ")
    .trim()
    .slice(0, maxLen);
}

function normalizeMoviePrice(customAmount) {
  if (customAmount === undefined || customAmount === null || customAmount === "") {
    return DEFAULT_MOVIE_PRICE;
  }
  const parsed = Number(customAmount);
  if (!Number.isFinite(parsed)) {
    return null;
  }
  const rounded = Math.floor(parsed);
  if (rounded < MIN_MOVIE_PRICE || rounded > MAX_MOVIE_PRICE) {
    return null;
  }
  return rounded;
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const apiKey = process.env.VERIFY_MN_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: "VERIFY_MN_API_KEY тохируулаагүй байна." });
  }

  try {
    const {
      type,
      planId,
      movieId,
      movieTitle,
      seriesId,
      episodeNumber,
      contact,
      customAmount,
    } = req.body || {};

    const cleanContact = sanitizeText(contact, 32);
    if (!cleanContact) {
      return res.status(400).json({ error: "Хэрэглэгчийн дугаар шаардлагатай." });
    }

    let amount = 0;
    let description = "MNDRAMA";
    let normalizedType = type;
    let targetId = "";
    let cleanEpisodeNumber = null;

    if (type === "plan") {
      const plan = PLAN_PRICES[planId];
      if (!plan) {
        return res.status(400).json({ error: "Багц буруу байна." });
      }
      amount = plan.amount;
      targetId = String(planId);
      description = `${plan.label} (${cleanContact})`;
    } else if (type === "movie" || type === "series") {
      const contentId = sanitizeText(type === "series" ? (seriesId || movieId) : movieId, 64);
      if (!contentId) {
        return res.status(400).json({
          error: type === "series" ? "Цувралын ID шаардлагатай." : "Киноны ID шаардлагатай.",
        });
      }

      const validatedPrice = normalizeMoviePrice(customAmount);
      if (validatedPrice === null) {
        return res.status(400).json({
          error: `Төлбөрийн дүн ${MIN_MOVIE_PRICE.toLocaleString()}₮ - ${MAX_MOVIE_PRICE.toLocaleString()}₮ хооронд байх ёстой.`,
        });
      }

      amount = validatedPrice;
      targetId = contentId;
      const titlePart = sanitizeText(movieTitle, 50) || (type === "series" ? "Олон ангит" : "Кино");
      const epNum = Number(episodeNumber);
      if (type === "series" && Number.isInteger(epNum) && epNum > 0) {
        cleanEpisodeNumber = epNum;
      }
      const epPart = cleanEpisodeNumber ? ` ${cleanEpisodeNumber}-р анги` : "";
      const prefix = type === "series" ? "MNDRAMA цуврал" : "MNDRAMA кино";
      description = `${prefix} #${contentId.slice(0, 16)} ${titlePart}${epPart}`.trim();
    } else {
      return res.status(400).json({ error: "Төлбөрийн төрөл буруу байна." });
    }

    const orderId = `${normalizedType}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    const verifyRes = await fetch("https://api.verify.mn/qpay/invoices", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Idempotency-Key": orderId,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        amount,
        description: description.slice(0, 100),
      }),
    });

    const data = await verifyRes.json().catch(() => ({}));
    if (!verifyRes.ok) {
      return res.status(verifyRes.status).json({
        error: data.message || data.error || "Нэхэмжлэх үүсгэхэд алдаа гарлаа.",
      });
    }

    const invoiceId = sanitizeText(data.invoiceId || data.invoice_id || data.id, 128);
    if (!invoiceId) {
      return res.status(502).json({
        error: "QPay нэхэмжлэхийн дугаар (invoiceId) буцаагдсангүй.",
      });
    }

    // Supabase qpay_invoices хүснэгтэд нэхэмжлэхийн мета мэдээллийг хадгалах
    await saveInvoiceMeta(invoiceId, {
      orderId,
      contact: cleanContact,
      type: normalizedType,
      targetId,
      episodeNumber: cleanEpisodeNumber,
      amount,
      status: "PENDING",
    });

    return res.status(200).json({
      orderId,
      type: normalizedType,
      targetId,
      amount,
      invoiceId,
      qrImage: data.qrImage || data.qr_image || "",
      qrText: data.qrText || data.qr_text || "",
      urls: Array.isArray(data.urls) ? data.urls : [],
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || "Серверийн алдаа." });
  }
}
