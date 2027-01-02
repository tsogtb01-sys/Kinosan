import {
  getInvoiceRecord,
  grantEntitlementIdempotent,
  updateInvoiceStatus,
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
    const cached = await getInvoiceRecord(invoiceId);
    if (cached?.granted_at) {
      res.setHeader("Cache-Control", "no-store");
      return res.status(200).json({
        invoiceId,
        status: cached.status,
        paid: true,
        amount: cached.amount,
        granted: true,
        alreadyGranted: true,
        grantedAt: cached.granted_at,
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

    if (cached && !paid && status && status !== cached.status) {
      await updateInvoiceStatus(invoiceId, status);
    }

    let grantResult = null;
    if (paid) {
      grantResult = await grantEntitlementIdempotent({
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
      amount: amount || cached?.amount || 0,
      granted: Boolean(grantResult?.granted || grantResult?.alreadyGranted),
      alreadyGranted: Boolean(grantResult?.alreadyGranted),
      grantedAt: grantResult?.record?.granted_at || null,
      entitlement: grantResult?.entitlement || null,
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || "Серверийн алдаа." });
  }
}
