import { useEffect, useRef, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Row } from "./data";

export type Client = SupabaseClient | null;
// Share in-flight downloads across repeated avatars. Release blobs after the last view unmounts.
const cache = new Map<string, { refs: number; blob: Promise<Blob> }>();
export function Photo({
  db,
  path,
  album = false,
  chat = false,
  alt = "",
  fallback,
}: {
  db: Client;
  path: string;
  album?: boolean;
  chat?: boolean;
  alt?: string;
  fallback?: React.ReactNode;
}) {
  const [src, set] = useState(""),
    [failed, fail] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!db) return;
    set("");
    fail(false);
    const bucket = chat ? "club19" : album ? "club-gallery" : "club-avatars";
    const id = bucket + "/" + path;
    let alive = true,
      link = "",
      started = false;
    const fetchPhoto = () => {
      if (started || !alive) return;
      started = true;
      let held = cache.get(id);
      if (!held) {
        held = {
          refs: 0,
          blob: db.storage
            .from(bucket)
            .download(path)
            .then(({ data, error }) => {
              if (error) throw error;
              return data;
            }),
        };
        cache.set(id, held);
      }
      held.refs++;
      held.blob
        .then((blob) => {
          if (alive) {
            link = URL.createObjectURL(blob);
            set(link);
          }
        })
        .catch(() => {
          if (alive) fail(true);
        });
    };
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          fetchPhoto();
          observer.disconnect();
        }
      },
      { rootMargin: "150px" },
    );
    if (ref.current) observer.observe(ref.current);
    return () => {
      alive = false;
      observer.disconnect();
      if (link) URL.revokeObjectURL(link);
      const held = cache.get(id);
      if (started && held && !--held.refs) cache.delete(id);
    };
  }, [db, path, album, chat]);
  const source = db ? src : path;
  return (
    <span className="photoFrame" ref={ref}>
      {failed ? (
        fallback || "Image unavailable"
      ) : source ? (
        <img src={source} alt={alt} onError={() => fail(true)} />
      ) : (
        fallback || "Loading…"
      )}
    </span>
  );
}
export function Avatar({ person, db }: { person?: Row; db: Client }) {
  const initials = person?.name?.slice(0, 1)?.toUpperCase() || "?";
  return (
    <span className="avatar">
      {person?.avatar ? (
        <Photo
          key={person.avatar}
          db={db}
          path={person.avatar}
          fallback={initials}
        />
      ) : (
        initials
      )}
    </span>
  );
}
export async function bitmap(file: Blob) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } catch {
    throw Error(
      "This image could not be opened. Try a JPEG, PNG or WebP photo.",
    );
  } finally {
    URL.revokeObjectURL(url);
  }
}
export async function jpeg(canvas: HTMLCanvasElement) {
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (blob) =>
        blob ? resolve(blob) : reject(Error("Could not resize this photo.")),
      "image/jpeg",
      0.9,
    ),
  );
}
