import {
  grantEntitlementIdempotent,
  updateInvoiceStatus,
  verifyWebhookSignature,
} from "../lib/qpay-store.js";

const PAID_STATUSES = new Set(["PAID", "COMPLETED", "SETTLED", "SUCCESS"]);

async function readRawBody(req) {
  if (typeof req.rawBody === "string") return req.rawBody;
  if (Buffer.isBuffer(req.body)) return req.body.toString("utf8");
  if (req.body && typeof req.body === "object") return JSON.stringify(req.body);

  const chunks = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  return Buffer.concat(chunks).toString("utf8");
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const rawBody = await readRawBody(req);
    const signature =
      req.headers["x-qpay-signature"] ||
      req.headers["x-verify-signature"] ||
      req.headers["x-signature"];

    if (!verifyWebhookSignature(rawBody, signature, process.env.QPAY_WEBHOOK_SECRET)) {
      return res.status(401).json({ error: "Invalid webhook signature" });
    }

    let payload = {};
    try {
      payload = rawBody ? JSON.parse(rawBody) : {};
    } catch {
      return res.status(400).json({ error: "Invalid JSON payload" });
    }

    const invoiceId = String(
      payload.invoiceId || payload.invoice_id || payload.object_id || payload.id || ""
    )
      .trim()
      .slice(0, 128);

    if (!invoiceId) {
      return res.status(400).json({ error: "invoiceId шаардлагатай." });
    }

    const status = String(payload.status || payload.payment_status || "").toUpperCase();
    const paid = Boolean(payload.paid === true || PAID_STATUSES.has(status));
    const amount = Number(payload.amount ?? payload.paid_amount ?? 0) || 0;

    if (!paid) {
      if (status) {
        await updateInvoiceStatus(invoiceId, status);
      }
      return res.status(200).json({ ok: true, invoiceId, paid: false, granted: false });
    }

    const meta = payload.metadata || payload.meta || {};
    const result = await grantEntitlementIdempotent({
      invoiceId,
      amount,
      source: "webhook",
      meta,
    });

    return res.status(200).json({
      ok: true,
      invoiceId,
      paid: true,
      granted: Boolean(result.granted || result.alreadyGranted),
      alreadyGranted: Boolean(result.alreadyGranted),
      grantedAt: result.record?.granted_at || null,
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || "Серверийн алдаа." });
  }
}
