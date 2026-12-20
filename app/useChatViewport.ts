import { useEffect } from "react";
// iOS Safari can pan the visual viewport while keeping the layout viewport full-height.
export function useChatViewport(enabled: boolean, room?: string) {
  useEffect(() => {
    if (!enabled || !room) return;
    const viewport = window.visualViewport;
    const root = document.documentElement;
    const input = document.querySelector<HTMLInputElement>(
      ".composer [name=body]",
    );
    if (!input || !viewport) return;
    let frame = 0,
      timer = 0,
      baseline = Math.max(viewport.height, innerHeight);
    function clear() {
      root.classList.remove("typingChat");
      root.style.removeProperty("--chatHeight");
      root.style.removeProperty("--chatTop");
    }
    function update() {
      const active = document.activeElement === input;
      if (!active && viewport!.height > baseline) baseline = viewport!.height;
      if (
        !active ||
        baseline - viewport!.height < 90 ||
        viewport!.scale > 1.1
      ) {
        clear();
        return;
      }
      root.style.setProperty("--chatHeight", viewport!.height + "px");
      root.style.setProperty("--chatTop", viewport!.offsetTop + "px");
      root.classList.add("typingChat");
      const messages = document.querySelector<HTMLElement>(
        ".conversation .messages",
      );
      if (messages) messages.scrollTop = messages.scrollHeight;
    }
    function schedule() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(update);
    }
    function settle() {
      schedule();
      clearTimeout(timer);
      timer = window.setTimeout(schedule, 350);
    }
    viewport.addEventListener("resize", schedule);
    viewport.addEventListener("scroll", schedule);
    input.addEventListener("focus", settle);
    input.addEventListener("blur", settle);
    return () => {
      viewport.removeEventListener("resize", schedule);
      viewport.removeEventListener("scroll", schedule);
      input.removeEventListener("focus", settle);
      input.removeEventListener("blur", settle);
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      clear();
    };
  }, [enabled, room]);
}
