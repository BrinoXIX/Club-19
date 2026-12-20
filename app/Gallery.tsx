import { useEffect, useRef, useState } from "react";
import {
  LockKeyhole,
  Upload,
  Images,
  ChevronLeft,
  ChevronRight,
  Download,
  Trash2,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { Button as B } from "./button";
import { Photo, bitmap, jpeg } from "./photos";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Row } from "./data";

export default function Gallery({
  db,
  id,
}: {
  db: SupabaseClient;
  id: string;
}) {
  const [rows, set] = useState<Row[]>([]),
    [loading, load] = useState(true),
    [progress, status] = useState(""),
    [error, warn] = useState(""),
    [index, pick] = useState(-1),
    [zoom, toggle] = useState(false),
    [more, next] = useState(false),
    [attempt, retry] = useState(0);
  const input = useRef<HTMLInputElement>(null),
    bucket = db.storage.from("club-gallery");
  const prefix = id + "/full/",
    thumb = id + "/thumb/",
    target = rows[index];
  const slide = (i: number) => {
    toggle(false);
    pick(i);
  };
  async function list(offset = 0) {
    load(true);
    try {
      const { data, error } = await bucket.list(id + "/full", {
        limit: 49,
        offset,
        sortBy: { column: "created_at", order: "desc" },
      });
      if (error) throw error;
      next(data.length > 48);
      set((previous) => [...(offset ? previous : []), ...data.slice(0, 48)]);
    } catch (e: any) {
      warn(e.message);
    } finally {
      load(false);
    }
  }
  useEffect(() => {
    warn("");
    list();
  }, [id, attempt]);
  useEffect(() => {
    if (!target) return;
    function key(e: KeyboardEvent) {
      if (e.key === "Escape") slide(-1);
      if (e.key === "ArrowRight" && index < rows.length - 1) slide(index + 1);
      if (e.key === "ArrowLeft" && index > 0) slide(index - 1);
    }
    document.addEventListener("keydown", key);
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", key);
      document.documentElement.style.overflow = "";
    };
  }, [target, index, rows.length]);
  async function upload(files: File[]) {
    warn("");
    let failed = 0,
      first = "";
    for (const [i, f] of files.entries()) {
      status("Uploading " + (i + 1) + " of " + files.length);
      try {
        if (f.size > 25 * 1024 * 1024)
          throw Error("Choose photos up to 25 MB each.");
        const formats: Record<string, string> = {
          "image/jpeg": "jpg",
          "image/png": "png",
          "image/webp": "webp",
          "image/avif": "avif",
          "image/heic": "heic",
          "image/heif": "heif",
        };
        if (!formats[f.type])
          throw Error("Unsupported format. Try JPEG, PNG or WebP.");
        const img = await bitmap(f);
        const canvas = document.createElement("canvas");
        const factor = Math.min(1, 500 / Math.max(img.width, img.height));
        canvas.width = Math.max(1, Math.round(img.width * factor));
        canvas.height = Math.max(1, Math.round(img.height * factor));
        canvas
          .getContext("2d")!
          .drawImage(img, 0, 0, canvas.width, canvas.height);
        const small = await jpeg(canvas);
        const name = crypto.randomUUID() + "." + formats[f.type];
        const t = await bucket.upload(thumb + name + ".jpg", small, {
          contentType: "image/jpeg",
          cacheControl: "0",
        });
        if (t.error) throw t.error;
        const r = await bucket.upload(prefix + name, f, {
          contentType: f.type,
          cacheControl: "0",
        });
        if (r.error) {
          await bucket.remove([thumb + name + ".jpg"]);
          throw r.error;
        }
      } catch (e: any) {
        failed++;
        first ||= e.message;
      }
    }
    if (failed) warn(failed + " upload(s) failed. " + first);
    await list();
    status("");
  }
  async function download() {
    status("Downloading…");
    try {
      const r = await bucket.download(prefix + target.name);
      if (r.error) throw r.error;
      const a = document.createElement("a");
      a.href = URL.createObjectURL(r.data);
      a.download = target.name;
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    } catch (e: any) {
      warn(e.message);
      slide(-1);
    } finally {
      status("");
    }
  }
  async function remove() {
    if (!confirm("Permanently delete this photo and its thumbnail?")) return;
    status("Deleting…");
    try {
      const r = await bucket.remove([
        prefix + target.name,
        thumb + target.name + ".jpg",
      ]);
      if (r.error) throw r.error;
      set(rows.filter((f) => f.name !== target.name));
    } catch (e: any) {
      warn(e.message);
    } finally {
      status("");
      slide(-1);
    }
  }
  return (
    <section className="stack gallery">
      <div className="row galleryHeader">
        <LockKeyhole />
        <div className="grow">
          <h2>Private gallery</h2>
          <small>Only you can view these photos in CLUB 19.</small>
        </div>
        <input
          hidden
          multiple
          ref={input}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/avif,image/heic,image/heif"
          onChange={(e) => {
            const files = Array.from(e.target.files || []);
            e.target.value = "";
            if (files.length) upload(files);
          }}
        />
        <B
          disabled={!!progress || loading}
          onClick={() => input.current?.click()}
        >
          <Upload />
          Upload photos
        </B>
      </div>
      <small>
        Originals up to 25 MB each. Uploads retain their original metadata.
      </small>
      {progress && <div role="status">{progress}</div>}
      {error && (
        <div role="alert">
          {error}{" "}
          <button onClick={() => retry((a) => a + 1)}>Reload gallery</button>
        </div>
      )}
      {loading && <p>Loading photos…</p>}
      {!rows.length && !loading && !error && (
        <div className="card emptyGallery">
          <Images />
          <h2>No photos yet</h2>
          <p>Choose photos from your device to start your private gallery.</p>
        </div>
      )}
      <div className="galleryGrid">
        {rows.map((f, i) => (
          <button
            disabled={!!progress}
            key={f.name}
            aria-label={"Preview photo " + (i + 1)}
            onClick={() => slide(i)}
          >
            <Photo db={db} album path={thumb + f.name + ".jpg"} />
          </button>
        ))}
      </div>
      {more && (
        <B
          disabled={loading || !!progress}
          variant="outline"
          onClick={() => list(rows.length)}
        >
          Load more photos
        </B>
      )}
      {target && (
        <div
          className="lightbox"
          role="dialog"
          aria-label="Photo preview"
          aria-modal="true"
        >
          <div className="row">
            <button
              aria-label="Close preview"
              autoFocus
              onClick={() => slide(-1)}
            >
              <X />
            </button>
            <small>
              {index + 1} / {rows.length}
            </small>
            <button
              aria-label="Zoom photo"
              className="ml-auto"
              onClick={() => toggle(!zoom)}
            >
              {zoom ? <ZoomOut /> : <ZoomIn />}
            </button>
            <button
              aria-label="Download original"
              disabled={!!progress}
              onClick={download}
            >
              <Download />
            </button>
            <button
              aria-label="Delete photo"
              disabled={!!progress}
              onClick={remove}
            >
              <Trash2 />
            </button>
          </div>
          <div
            key={target.name}
            className={zoom ? "zoomPhoto previewPhoto" : "previewPhoto"}
          >
            <Photo
              key={target.name}
              db={db}
              path={prefix + target.name}
              album
              alt="Private photo"
            />
          </div>
          <div className="row justify-between">
            <button
              disabled={index === 0}
              aria-label="Previous photo"
              onClick={() => slide(index - 1)}
            >
              <ChevronLeft />
            </button>
            <small>
              {progress || new Date(target.created_at).toLocaleDateString()}
            </small>
            <button
              disabled={index === rows.length - 1}
              aria-label="Next photo"
              onClick={() => slide(index + 1)}
            >
              <ChevronRight />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
