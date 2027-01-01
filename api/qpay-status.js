import {
  getInvoiceRecord,
  grantEntitlementIdempotent,
  saveInvoiceMeta,
} from "../lib/qpay-store.js";

const PAID_STATUSES = new Set(["PAID", "COMPLETED", "SETTLED", "SUCCESS"]);

export default async function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const apiKey = process.env.VERIFY_MN_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: "VERIFY_MN_API_KEY тохируулаагүй байна." });
  }

  const invoiceId = String(req.query?.invoiceId || "").trim().slice(0, 128);
  if (!invoiceId) {
    return res.status(400).json({ error: "invoiceId шаардлагатай." });
  }

  try {
    const cached = getInvoiceRecord(invoiceId);
    if (cached?.granted) {
      res.setHeader("Cache-Control", "no-store");
      return res.status(200).json({
        invoiceId,
        status: cached.status,
        paid: true,
        amount: cached.amount,
        granted: true,
        alreadyGranted: true,
        grantedAt: cached.grantedAt,
        entitlement: cached.entitlement,
      });
    }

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

    const rawStatus =
      data.status ??
      data.payment_status ??
      data.invoice?.status ??
      "";
    const status = String(rawStatus).toUpperCase();
    const paid = Boolean(data.paid === true || PAID_STATUSES.has(status));

    const rawAmount = Number(
      data.amount ?? data.paid_amount ?? data.invoice?.amount ?? 0
    );
    const amount = Number.isFinite(rawAmount) ? rawAmount : 0;

    saveInvoiceMeta(invoiceId, {
      status: status || (paid ? "PAID" : "PENDING"),
      paid,
      amount,
    });

    let grantResult = null;
    if (paid) {
      grantResult = grantEntitlementIdempotent({
        invoiceId,
        amount,
        source: "status",
        meta: {
          contact: req.query?.contact,
          type: req.query?.type,
          planId: req.query?.planId,
          movieId: req.query?.movieId,
          seriesId: req.query?.seriesId,
        },
      });
    }

    res.setHeader("Cache-Control", "no-store");
    return res.status(200).json({
      invoiceId,
      status: status || (paid ? "PAID" : "PENDING"),
      paid,
      amount,
      granted: Boolean(grantResult?.record?.granted),
      alreadyGranted: Boolean(grantResult?.alreadyGranted),
      grantedAt: grantResult?.record?.grantedAt || null,
      entitlement: grantResult?.record?.entitlement || null,
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || "Серверийн алдаа." });
  }
}
