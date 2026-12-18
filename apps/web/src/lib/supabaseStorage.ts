const BUCKET_NAME = "kwality-media";

function getSupabaseConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/$/, "");
  const key = process.env.SUPABASE_SECRET_KEY?.trim();
  if (!url || !key) return null;
  return { url, key };
}

async function ensureBucketExists(url: string, key: string) {
  try {
    await fetch(`${url}/storage/v1/bucket`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        apikey: key,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        id: BUCKET_NAME,
        name: BUCKET_NAME,
        public: true,
      }),
    });
  } catch {
    // bucket may already exist
  }
}

export async function uploadBase64ImageToSupabase(
  folder: "menu" | "deliveries",
  filenameStem: string,
  base64Data: string,
  mimeType = "image/jpeg"
): Promise<string | null> {
  const cfg = getSupabaseConfig();
  if (!cfg || !base64Data) return null;

  const cleanBase64 = base64Data.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, "");
  const buffer = Buffer.from(cleanBase64, "base64");
  if (buffer.length === 0 || buffer.length > 6 * 1024 * 1024) return null;

  const ext = mimeType.includes("png") ? "png" : mimeType.includes("webp") ? "webp" : "jpg";
  const safeStem = filenameStem.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 48) || "img";
  const objectPath = `${folder}/${safeStem}-${Date.now()}.${ext}`;

  await ensureBucketExists(cfg.url, cfg.key);

  try {
    const res = await fetch(
      `${cfg.url}/storage/v1/object/${BUCKET_NAME}/${objectPath}`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${cfg.key}`,
          apikey: cfg.key,
          "Content-Type": mimeType,
          "x-upsert": "true",
        },
        body: buffer,
      }
    );
    if (!res.ok) return null;
    return `${cfg.url}/storage/v1/object/public/${BUCKET_NAME}/${objectPath}`;
  } catch (err) {
    console.error("Supabase upload error:", err);
    return null;
  }
}
