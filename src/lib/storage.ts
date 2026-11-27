import "server-only";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

/**
 * Penyimpanan foto timbang.
 * - S3_BUCKET diisi → S3 / S3-kompatibel (Cloudflare R2, MinIO, dll). Wajib di Vercel.
 * - Kosong → disk lokal (UPLOAD_DIR). Di Vercel: /tmp (sementara, hilang saat server dimulai ulang; cukup untuk demo).
 * Foto tetap privat: dibaca server lalu dikirim lewat /api/foto/:id setelah cek hak akses.
 */
const pakaiS3 = () => Boolean(process.env.S3_BUCKET);
const localDir = () =>
  process.env.VERCEL ? "/tmp/iob-uploads" : path.resolve(process.cwd(), process.env.UPLOAD_DIR ?? "storage/uploads");

let client: import("@aws-sdk/client-s3").S3Client | null = null;
async function s3() {
  const mod = await import("@aws-sdk/client-s3");
  if (!client) {
    client = new mod.S3Client({
      region: process.env.S3_REGION ?? "auto",
      endpoint: process.env.S3_ENDPOINT || undefined,
      forcePathStyle: Boolean(process.env.S3_ENDPOINT),
      credentials:
        process.env.S3_ACCESS_KEY_ID && process.env.S3_SECRET_ACCESS_KEY
          ? { accessKeyId: process.env.S3_ACCESS_KEY_ID, secretAccessKey: process.env.S3_SECRET_ACCESS_KEY }
          : undefined,
    });
  }
  return { mod, client };
}
const key = (rel: string) => `${process.env.S3_PREFIX ?? "iob-farm/"}${rel}`;

export function storageReady(): string | null {
  if (pakaiS3()) return null;
  // Produksi sungguhan di Vercel (ada DATABASE_URL) wajib S3: /tmp tidak permanen.
  if (process.env.VERCEL && process.env.DATABASE_URL) return "Penyimpanan foto belum diatur (S3_BUCKET kosong). Hubungi admin.";
  return null;
}

export async function putFile(rel: string, body: Buffer, mime: string) {
  if (pakaiS3()) {
    const { mod, client: c } = await s3();
    await c.send(new mod.PutObjectCommand({ Bucket: process.env.S3_BUCKET, Key: key(rel), Body: body, ContentType: mime }));
    return;
  }
  const full = path.join(localDir(), rel);
  await mkdir(path.dirname(full), { recursive: true });
  await writeFile(full, body);
}

export async function getFile(rel: string): Promise<Uint8Array> {
  if (pakaiS3()) {
    const { mod, client: c } = await s3();
    const res = await c.send(new mod.GetObjectCommand({ Bucket: process.env.S3_BUCKET, Key: key(rel) }));
    return res.Body!.transformToByteArray();
  }
  return new Uint8Array(await readFile(path.join(localDir(), rel)));
}
