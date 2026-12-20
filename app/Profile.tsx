import { useRef, useState, useEffect } from "react";
import Cropper, { type Area } from "react-easy-crop";
import { Camera, RotateCcw, RotateCw, ZoomIn, Trash2, X } from "lucide-react";
import { Button as B } from "./button";
import { Avatar, bitmap, jpeg, type Client } from "./photos";
import type { Row } from "./data";

function Crop({
  file,
  close,
  apply,
}: {
  file: Blob;
  close: () => void;
  apply: (image: Blob) => void;
}) {
  const [url, source] = useState(""),
    [crop, move] = useState({ x: 0, y: 0 }),
    [zoom, scale] = useState(1),
    [degrees, rotate] = useState(0),
    [size, resize] = useState(512),
    [error, warn] = useState(""),
    [busy, wait] = useState(false);
  const area = useRef<Area | null>(null);
  useEffect(() => {
    const path = URL.createObjectURL(file);
    source(path);
    return () => URL.revokeObjectURL(path);
  }, [file]);
  function reset(angle: number) {
    rotate(angle);
    move({ x: 0, y: 0 });
    scale(1);
    area.current = null;
  }
  async function render() {
    if (!area.current) {
      warn("Wait for the photo to load, or choose another image.");
      return;
    }
    wait(true);
    try {
      const img = await bitmap(file);
      const { x, y, width, height } = area.current;
      const canvas = document.createElement("canvas");
      canvas.height = canvas.width = size;
      const ctx = canvas.getContext("2d")!;
      ctx.imageSmoothingQuality = "high";
      ctx.fillStyle = "white";
      ctx.fillRect(0, 0, size, size);
      const w = degrees % 180 ? img.height : img.width,
        h = degrees % 180 ? img.width : img.height;
      ctx.scale(size / width, size / height);
      ctx.translate(w / 2 - x, h / 2 - y);
      ctx.rotate((degrees * Math.PI) / 180);
      ctx.drawImage(img, -img.width / 2, -img.height / 2);
      apply(await jpeg(canvas));
    } catch (e: any) {
      warn(e.message);
      wait(false);
    }
  }
  return (
    <div
      className="overlay"
      role="dialog"
      aria-modal="true"
      aria-label="Crop photo"
    >
      <div className="card stack cropPanel">
        <div className="heading">
          <h2>Adjust photo</h2>
          <button type="button" aria-label="Cancel crop" onClick={close}>
            <X />
          </button>
        </div>
        <div className="cropStage">
          {url && (
            <Cropper
              image={url}
              crop={crop}
              zoom={zoom}
              rotation={degrees}
              aspect={1}
              cropShape="round"
              maxZoom={5}
              onCropChange={move}
              onZoomChange={scale}
              onCropComplete={(_, pixels) => {
                area.current = pixels;
              }}
              onCropAreaChange={(_, pixels) => {
                area.current = pixels;
              }}
              onMediaLoaded={() => warn("")}
              mediaProps={{
                onError: () => warn("Choose a JPEG, PNG or WebP image."),
              }}
            />
          )}
        </div>
        <small>Drag to reposition. Pinch or use the slider to zoom.</small>
        <div className="row">
          <ZoomIn />
          <input
            style={{ flex: 1, width: 0 }}
            type="range"
            aria-label="Zoom"
            min="1"
            max="5"
            step=".01"
            value={zoom}
            onChange={(e) => scale(+e.target.value)}
          />
          <small>{Math.round(zoom * 100)}%</small>
        </div>
        <div className="row">
          <B
            type="button"
            variant="outline"
            aria-label="Rotate left"
            onClick={() => reset((degrees + 270) % 360)}
          >
            <RotateCcw />
          </B>
          <B
            type="button"
            variant="outline"
            aria-label="Rotate right"
            onClick={() => reset((degrees + 90) % 360)}
          >
            <RotateCw />
          </B>
          <B type="button" variant="ghost" onClick={() => reset(0)}>
            Reset
          </B>
        </div>
        <select
          aria-label="Photo resolution"
          value={size}
          onChange={(e) => resize(+e.target.value)}
        >
          {[256, 512, 1024].map((v) => (
            <option key={v} value={v}>
              {v} × {v} px
            </option>
          ))}
        </select>
        {error && <small role="alert">{error}</small>}
        <B type="button" disabled={busy} onClick={render}>
          Use photo
        </B>
      </div>
    </div>
  );
}

export default function Profile({
  db,
  person,
  save,
  busy,
  run,
}: {
  db: Client;
  person: Row;
  save: (fields: Row) => Promise<void>;
  busy: boolean;
  run: (fn: () => Promise<void>) => void;
}) {
  const [file, edit] = useState<Blob>(),
    [image, setImage] = useState<Blob | null>(),
    [preview, setPreview] = useState(""),
    [message, notify] = useState("");
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!image) {
      setPreview("");
      return;
    }
    const path = URL.createObjectURL(image);
    setPreview(path);
    return () => URL.revokeObjectURL(path);
  }, [image]);
  useEffect(() => {
    if (!file) return;
    const root = document.documentElement;
    root.style.overflow = "hidden";
    return () => {
      root.style.overflow = "";
    };
  }, [file]);
  async function submit(f: FormData) {
    const name = String(f.get("name")).trim();
    if (!name) throw Error("Enter a display name.");
    const fields: Row = {
      name,
      bio: String(f.get("bio")).trim(),
      private: f.has("private"),
    };
    const bucket = db?.storage.from("club-avatars");
    let path = "";
    if (image && bucket) {
      path = person.id + "/" + crypto.randomUUID() + ".jpg";
      const { error } = await bucket.upload(path, image, {
        contentType: "image/jpeg",
        cacheControl: "0",
      });
      if (error) throw error;
      fields.avatar = path;
    } else if (image) {
      fields.avatar = await new Promise<string>((resolve, reject) => {
        const r = new FileReader();
        r.onload = () => resolve(String(r.result));
        r.onerror = reject;
        r.readAsDataURL(image);
      });
    } else if (image === null) fields.avatar = null;
    try {
      await save(fields);
    } catch (err) {
      if (path) await bucket?.remove([path]);
      throw err;
    }
    if (person.avatar && image !== undefined)
      await bucket?.remove([person.avatar]);
    setImage(undefined);
    notify("Profile saved");
  }
  return (
    <>
      <form
        className="card stack"
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          run(() => submit(f));
        }}
        onChange={() => notify("")}
      >
        <div className="heading">
          <h2>Edit profile</h2>
          <small>
            {person.gallery_owner ? "Owner" : person.admin ? "Admin" : "Member"}
          </small>
        </div>
        <div className="row portrait">
          {preview ? (
            <img alt="New profile preview" src={preview} />
          ) : (
            <Avatar
              db={db}
              person={image === null ? { name: person.name } : person}
            />
          )}
          <div className="stack">
            <input
              ref={input}
              type="file"
              hidden
              accept="image/jpeg,image/png,image/webp,image/avif,image/heic,image/heif"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (!f) return;
                if (f.size > 25 * 1024 * 1024) {
                  notify("Choose an image under 25 MB.");
                  return;
                }
                edit(f);
              }}
            />
            <B
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => input.current?.click()}
            >
              <Camera />
              Choose photo
            </B>
            {(preview || (person.avatar && image !== null)) && (
              <div className="row">
                <button
                  type="button"
                  onClick={() =>
                    run(async () => {
                      if (image) return edit(image);
                      if (db) {
                        const r = await db.storage
                          .from("club-avatars")
                          .download(person.avatar);
                        if (r.error) throw r.error;
                        edit(r.data);
                      } else edit(await (await fetch(person.avatar)).blob());
                    })
                  }
                >
                  Crop
                </button>
                <button type="button" onClick={() => setImage(null)}>
                  <Trash2 />
                  Remove
                </button>
              </div>
            )}
          </div>
        </div>
        <label>
          Display name
          <input
            name="name"
            required
            maxLength={64}
            defaultValue={person.name}
          />
        </label>
        <label>
          About me
          <textarea
            name="bio"
            placeholder="A short introduction for other members"
            maxLength={240}
            defaultValue={person.bio}
          />
        </label>
        <label>
          <input
            type="checkbox"
            name="private"
            defaultChecked={person.private}
          />{" "}
          Only friends can start new chats with me
        </label>
        {message && <small role="status">{message}</small>}
        <B disabled={busy}>Save profile</B>
      </form>
      {file && (
        <Crop
          file={file}
          close={() => edit(undefined)}
          apply={(v) => {
            setImage(v);
            edit(undefined);
          }}
        />
      )}
    </>
  );
}
