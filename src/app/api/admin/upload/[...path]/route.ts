import { createWriteStream } from "node:fs";
import { mkdir, unlink } from "node:fs/promises";
import path from "node:path";
import { Readable, Transform } from "node:stream";
import type { ReadableStream as WebStream } from "node:stream/web";
import { pipeline } from "node:stream/promises";
import { currentUser } from "@/lib/auth";
import { UPLOAD_DIR } from "@/lib/storage";
import { MAX_PDF_MB, MAX_VIDEO_MB } from "@/lib/video";

// Only the addresses made by getVideoUploadTarget / getPdfUploadTarget (upload-actions.ts).
const VIDEO = /^videos\/\d+-[0-9a-f]{8}\.(mp4|webm|mov)$/;
const PDF = /^pages\/\d+-[0-9a-f]{8}\.pdf$/;

/** Saves an admin's video or PDF to ./uploads on our own server, piece by piece so big files don't fill the memory. */
export async function PUT(req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  if (!(await currentUser())) return new Response("Please sign in again.", { status: 401 });
  const name = (await params).path.join("/");
  const maxMb = VIDEO.test(name) ? MAX_VIDEO_MB : PDF.test(name) ? MAX_PDF_MB : 0;
  if (!maxMb || !req.body) return new Response("Invalid upload.", { status: 400 });

  const max = maxMb * 1024 * 1024;
  let size = 0;
  const limit = new Transform({
    transform(chunk: Buffer, _enc, done) {
      size += chunk.length;
      done(size > max ? new Error("too big") : null, chunk);
    },
  });

  const file = path.join(UPLOAD_DIR, name);
  await mkdir(path.dirname(file), { recursive: true });
  let created = false;
  try {
    const out = createWriteStream(file, { flags: "wx" }); // never overwrites an existing file
    out.once("open", () => (created = true));
    await pipeline(Readable.fromWeb(req.body as unknown as WebStream), limit, out);
    return new Response(null, { status: 201 });
  } catch {
    if (created) await unlink(file).catch(() => {});
    return new Response("Upload failed.", { status: size > max ? 413 : 500 });
  }
}
