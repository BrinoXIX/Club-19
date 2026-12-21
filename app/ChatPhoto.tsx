import { useEffect, useRef, useState } from "react";
import { X, Download } from "lucide-react";
import { Photo, bitmap, jpeg, type Client } from "./photos";

export const isPhoto = (path: string) =>
  /\.(jpe?g|jfif|png|webp|gif|avif|bmp|heic|heif)$/i.test(path);

export async function prepare(file: File) {
  if (file.size > 15728640) throw Error("Choose a file under 15 MiB.");
  if (
    !isPhoto(file.name) &&
    !/^image\/(jpeg|png|webp|gif|avif|bmp|heic|heif)$/i.test(file.type)
  )
    return file;
  const img = await bitmap(file);
  if (/\.(heic|heif)$/i.test(file.name) || /image\/hei[cf]/i.test(file.type)) {
    const canvas = document.createElement("canvas");
    const ratio = Math.min(
      1,
      4096 / Math.max(img.naturalWidth, img.naturalHeight),
    );
    canvas.width = img.naturalWidth * ratio;
    canvas.height = img.naturalHeight * ratio;
    canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
    return new File([await jpeg(canvas)], "photo.jpg", { type: "image/jpeg" });
  }
  if (!isPhoto(file.name))
    return new File([file], file.name + "." + file.type.split("/")[1], {
      type: file.type,
    });
  return file;
}

export function DraftPhoto({ file }: { file: File }) {
  const [src, set] = useState("");
  useEffect(() => {
    const url = URL.createObjectURL(file);
    set(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  return src ? <img alt="Photo preview" src={src} /> : null;
}

export function ChatPhoto({ db, path }: { db: Client; path: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [src, set] = useState("");
  const name = path.split("/").pop();
  return (
    <>
      <button
        className="chatPhoto"
        aria-label="View photo"
        onClick={(e) => {
          const img = e.currentTarget.querySelector("img");
          if (img?.naturalWidth) {
            set(img.src);
            dialog.current?.showModal();
          }
        }}
      >
        <Photo db={db} chat path={path} alt={name} />
      </button>
      <dialog
        className="chatViewer"
        ref={dialog}
        aria-label="Photo viewer"
        onClose={() => set("")}
        onClick={(e) => {
          if (e.target === e.currentTarget) dialog.current?.close();
        }}
      >
        {src && (
          <>
            <div>
              <a href={src} download={name} aria-label="Download photo">
                <Download />
              </a>
              <button
                aria-label="Close photo"
                onClick={() => dialog.current?.close()}
              >
                <X />
              </button>
            </div>
            <img src={src} alt={name} />
          </>
        )}
      </dialog>
    </>
  );
}
