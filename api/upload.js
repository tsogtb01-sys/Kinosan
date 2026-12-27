import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";

const s3 = new S3Client({
  region: "auto",
  endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
  credentials: {
    accessKeyId: process.env.R2_ACCESS_KEY_ID,
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY,
  },
});

function sanitizeFileName(name = "file") {
  const clean = name
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  return clean || "file";
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const adminKey = req.headers["x-admin-key"];
  if (!adminKey || adminKey !== process.env.ADMIN_API_KEY) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  try {
    const contentType = req.headers["content-type"] || "";
    const fileNameHeader = req.headers["x-file-name"] || "upload.bin";
    const folder = req.headers["x-folder"] === "posters" ? "posters" : "videos";

    const chunks = [];
    for await (const chunk of req) {
      chunks.push(chunk);
    }
    const buffer = Buffer.concat(chunks);

    if (!buffer.length) {
      return res.status(400).json({ error: "Empty file" });
    }

    const key = `${folder}/${Date.now()}-${sanitizeFileName(fileNameHeader)}`;
    const baseUrl = (process.env.R2_PUBLIC_BASE_URL || "").replace(/\/$/, "");

    await s3.send(
      new PutObjectCommand({
        Bucket: process.env.R2_BUCKET_NAME || "mnkino-media",
        Key: key,
        Body: buffer,
        ContentType: contentType || "application/octet-stream",
      })
    );

    return res.status(200).json({
      key,
      url: `${baseUrl}/${key}`,
    });
  } catch (err) {
    console.error("R2 upload error:", err);
    return res.status(500).json({ error: err?.message || "Upload failed" });
  }
}

export const config = {
  api: {
    bodyParser: false,
  },
};
