import { useRef } from "react";

export function useSwipe(axis, onSwipe) {
  const origin = useRef(null);
  return {
    onTouchStart(e) {
      origin.current =
        e.touches.length === 1 &&
        !(axis === "y" && e.currentTarget.scrollTop > 0)
          ? e.touches[0]
          : null;
    },
    onTouchEnd(e) {
      if (!origin.current) return;
      const dx = e.changedTouches[0].clientX - origin.current.clientX;
      const dy = e.changedTouches[0].clientY - origin.current.clientY;
      origin.current = null;
      if (axis === "x" && Math.abs(dx) > Math.max(45, Math.abs(dy) * 1.5))
        onSwipe(dx);
      if (axis === "y" && dy > Math.max(100, Math.abs(dx) * 2)) onSwipe(dy);
    },
  };
}
