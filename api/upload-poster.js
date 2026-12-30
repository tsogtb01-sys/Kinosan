export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const token = process.env.GITHUB_TOKEN;
  const repo = process.env.GITHUB_REPO; // жишээ: "username/mnkino"
  const branch = process.env.GITHUB_BRANCH || "main";

  if (!token || !repo) {
    return res.status(500).json({ error: "GITHUB_TOKEN эсвэл GITHUB_REPO тохируулаагүй байна." });
  }

  try {
    const { videoId, fileName, base64Data, adminKey } = req.body || {};
    if (process.env.ADMIN_UPLOAD_KEY && adminKey !== process.env.ADMIN_UPLOAD_KEY) {
      return res.status(401).json({ error: "Unauthorized" });
    }
    if (!videoId || !base64Data) {
      return res.status(400).json({ error: "videoId болон base64Data шаардлагатай." });
    }

    const cleanId = String(videoId).replace(/[^a-zA-Z0-9_-]/g, "");
    const extMatch = String(fileName || "poster.jpg").toLowerCase().match(/\.(jpg|jpeg|png|webp)$/);
    const ext = extMatch ? extMatch[1] : "jpg";
    const path = `posters/${cleanId}.${ext}`;
    const content = String(base64Data).replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, "");

    const apiUrl = `https://api.github.com/repos/${repo}/contents/${path}`;
    const headers = {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "Content-Type": "application/json",
    };

    // Байгаа файлын sha-г авна (дахин бичихэд хэрэгтэй)
    let sha;
    const existing = await fetch(`${apiUrl}?ref=${encodeURIComponent(branch)}`, { headers });
    if (existing.ok) {
      const json = await existing.json();
      sha = json.sha;
    }

    const putRes = await fetch(apiUrl, {
      method: "PUT",
      headers,
      body: JSON.stringify({
        message: `chore: update poster for ${cleanId}`,
        content,
        branch,
        ...(sha ? { sha } : {}),
      }),
    });

    if (!putRes.ok) {
      const errText = await putRes.text();
      return res.status(putRes.status).json({ error: errText });
    }

    return res.status(200).json({
      ok: true,
      videoId: cleanId,
      posterPath: `/${path}`,
      note: "GitHub руу хадгалагдлаа. Vercel rebuild дуусахад бүх хэрэглэгчид харагдана.",
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || "Upload failed" });
  }
}
