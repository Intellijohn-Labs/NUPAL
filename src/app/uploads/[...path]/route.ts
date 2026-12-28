import { open, stat } from "node:fs/promises";
import path from "node:path";
import { UPLOAD_DIR } from "@/lib/storage";

const TYPES: Record<string, string> = {
  jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", avif: "image/avif", svg: "image/svg+xml",
  mp4: "video/mp4", webm: "video/webm", mov: "video/quicktime", pdf: "application/pdf",
};

const CHUNK = 256 * 1024;

/** Sends bytes start–end piece by piece, and closes the file if the visitor stops early (e.g. skips in a video). */
async function part(file: string, start: number, end: number) {
  const handle = await open(file, "r");
  let at = start;
  return new ReadableStream<Uint8Array>({
    async pull(ctrl) {
      try {
        const buf = new Uint8Array(Math.min(CHUNK, end - at + 1));
        const { bytesRead } = await handle.read(buf, 0, buf.length, at);
        if (!bytesRead) throw new Error("file ended early");
        at += bytesRead;
        ctrl.enqueue(buf.subarray(0, bytesRead));
        if (at > end) {
          await handle.close();
          ctrl.close();
        }
      } catch (e) {
        await handle.close().catch(() => {});
        try { ctrl.error(e); } catch {} // the visitor has already left
      }
    },
    cancel: () => handle.close().catch(() => {}),
  });
}

// Serves files saved to ./uploads when the site runs on its own server. (There, Nginx normally serves them first.)
// Answers "Range" requests, which iPhones need to play a video.
export async function GET(req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const file = path.normalize(path.join(UPLOAD_DIR, ...(await params).path));
  if (!file.startsWith(UPLOAD_DIR + path.sep)) return new Response("Not found", { status: 404 });
  const info = await stat(file).catch(() => null);
  if (!info?.isFile()) return new Response("Not found", { status: 404 });

  const headers: Record<string, string> = {
    "Content-Type": TYPES[file.split(".").pop()?.toLowerCase() ?? ""] ?? "application/octet-stream",
    "Cache-Control": "public, max-age=31536000, immutable",
    "Accept-Ranges": "bytes",
    "X-Content-Type-Options": "nosniff",
  };
  const send = async (start: number, end: number, status: number) =>
    new Response(await part(file, start, end), {
      status,
      headers: { ...headers, "Content-Length": String(end - start + 1) },
    });

  const range = req.headers.get("range")?.match(/^bytes=(\d*)-(\d*)$/);
  if (range && (range[1] || range[2])) {
    const start = range[1] ? Number(range[1]) : Math.max(0, info.size - Number(range[2]));
    const end = range[1] && range[2] ? Math.min(Number(range[2]), info.size - 1) : info.size - 1;
    if (start > end) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${info.size}` } });
    headers["Content-Range"] = `bytes ${start}-${end}/${info.size}`;
    return send(start, end, 206);
  }
  return info.size ? send(0, info.size - 1, 200) : new Response(null, { headers });
}
