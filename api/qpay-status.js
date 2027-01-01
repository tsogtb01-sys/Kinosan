const PAID_STATUSES = new Set(["PAID", "COMPLETED", "SETTLED"]);

export default async function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const apiKey = process.env.VERIFY_MN_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: "VERIFY_MN_API_KEY тохируулаагүй байна." });
  }

  const invoiceId = String(req.query?.invoiceId || "").trim();
  if (!invoiceId) {
    return res.status(400).json({ error: "invoiceId шаардлагатай." });
  }

  try {
    const verifyRes = await fetch(
      `https://api.verify.mn/qpay/invoices/${encodeURIComponent(invoiceId)}`,
      {
        headers: { Authorization: `Bearer ${apiKey}` },
        cache: "no-store",
      }
    );

    const data = await verifyRes.json().catch(() => ({}));
    if (!verifyRes.ok) {
      return res.status(verifyRes.status).json({
        error: data.message || data.error || "Төлөв шалгахад алдаа гарлаа.",
      });
    }

    const status = String(data.status || "").toUpperCase();
    res.setHeader("Cache-Control", "no-store");
    return res.status(200).json({
      invoiceId,
      status,
      paid: PAID_STATUSES.has(status),
      amount: Number(data.amount || 0),
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || "Серверийн алдаа." });
  }
}
