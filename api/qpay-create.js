const PLAN_PRICES = {
  "7d": { amount: 9500, label: "MNKINO 7 хоног" },
  "1m": { amount: 19500, label: "MNKINO 1 сар" },
  "3m": { amount: 39500, label: "MNKINO 3 сар" },
  perm: { amount: 199500, label: "MNKINO Үүрдийн эрх" },
};

const DEFAULT_MOVIE_PRICE = 4500;
const MAX_MOVIE_PRICE = 500000;

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const apiKey = process.env.VERIFY_MN_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: "VERIFY_MN_API_KEY тохируулаагүй байна." });
  }

  try {
    const { type, planId, movieId, movieTitle, contact, customAmount } = req.body || {};
    const cleanContact = String(contact || "").trim();
    if (!cleanContact) {
      return res.status(400).json({ error: "Хэрэглэгчийн дугаар шаардлагатай." });
    }

    let amount = 0;
    let description = "MNKINO";

    if (type === "plan") {
      const plan = PLAN_PRICES[planId];
      if (!plan) {
        return res.status(400).json({ error: "Багц буруу байна." });
      }
      amount = plan.amount;
      description = `${plan.label} (${cleanContact})`;
    } else if (type === "movie") {
      const parsed = Number(customAmount);
      amount =
        Number.isFinite(parsed) && parsed > 0
          ? Math.min(Math.floor(parsed), MAX_MOVIE_PRICE)
          : DEFAULT_MOVIE_PRICE;
      const titlePart = String(movieTitle || "").trim().slice(0, 50);
      const idPart = movieId ? `#${String(movieId).slice(0, 16)} ` : "";
      description = `MNKINO кино ${idPart}${titlePart}`.trim();
    } else {
      return res.status(400).json({ error: "Төлбөрийн төрөл буруу байна." });
    }

    const orderId = `${type}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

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

    return res.status(200).json({
      orderId,
      amount,
      invoiceId: data.invoiceId || data.invoice_id || data.id,
      qrImage: data.qrImage || data.qr_image || "",
      qrText: data.qrText || data.qr_text || "",
      urls: Array.isArray(data.urls) ? data.urls : [],
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || "Серверийн алдаа." });
  }
}
