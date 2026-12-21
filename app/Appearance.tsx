import { Check, Moon, Sun } from "lucide-react";
import type { CSSProperties } from "react";

export const palettes = {
  Aurora: ["#64efba", "#006846", "#429ffc", "#080f13"],
  Iris: ["#c1acff", "#6542bf", "#ff82bc", "#110e1c"],
  Ocean: ["#7cd5ff", "#075f99", "#6477ff", "#07111f"],
  Ember: ["#ffb57a", "#a4410c", "#fe5a78", "#170e0c"],
  Rose: ["#ff9fcb", "#a32063", "#ad7cff", "#170d16"],
  Graphite: ["#e3e7ef", "#303848", "#9baec7", "#101114"],
};
export type Palette = keyof typeof palettes;
export function colors(mode: Palette, dark: boolean) {
  const [bright, deep, second, base] = palettes[mode];
  return {
    "--bright": bright,
    "--deep": deep,
    "--second": second,
    "--base": base,
    "--accent": dark ? bright : deep,
    "--contrast": dark ? "#07130f" : "white",
  } as CSSProperties;
}
export function Appearance({
  tone,
  dark,
  choose,
  theme,
}: {
  tone: Palette;
  dark: boolean;
  choose: (k: Palette) => void;
  theme: (d: boolean) => void;
}) {
  return (
    <div className="appearance">
      <div className="modes">
        {[true, false].map((d) => (
          <button
            type="button"
            key={String(d)}
            aria-pressed={dark === d}
            onClick={() => theme(d)}
          >
            {d ? <Moon /> : <Sun />}
            {d ? "Dark" : "Light"}
          </button>
        ))}
      </div>
      <div className="swatches">
        {(Object.keys(palettes) as Palette[]).map((k) => (
          <button
            key={k}
            type="button"
            aria-pressed={tone === k}
            onClick={() => choose(k)}
          >
            <span style={colors(k, dark)}>
              <i />
              <i />
              <i />
            </span>
            {k}
            {tone === k && <Check />}
          </button>
        ))}
      </div>
    </div>
  );
}
