import { NextResponse } from "next/server";
import { readdir } from "fs/promises";
import path from "path";

export const dynamic = "force-dynamic";

const ALLOWED_EXTENSIONS = new Set([".jpg", ".jpeg", ".png", ".webp", ".avif", ".gif"]);

export async function GET() {
  try {
    const dirPath = path.join(process.cwd(), "public", "tv-images");
    const entries = await readdir(dirPath, { withFileTypes: true });
    const images = entries
      .filter((entry) => {
        if (!entry.isFile()) return false;
        const ext = path.extname(entry.name).toLowerCase();
        return ALLOWED_EXTENSIONS.has(ext);
      })
      .map((entry) => entry.name)
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" }))
      .map((name) => `/tv-images/${encodeURIComponent(name)}`);

    return NextResponse.json({ images }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ images: [] }, { headers: { "Cache-Control": "no-store" } });
  }
}
