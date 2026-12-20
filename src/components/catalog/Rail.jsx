import React, { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

export function Rail({ title, action, className = "rail", children }) {
  const track = useRef(null);
  const [canGoBack, setCanGoBack] = useState(false);
  const [canGoForward, setCanGoForward] = useState(false);
  useEffect(() => {
    const row = track.current;
    function measure() {
      const before = row.scrollLeft > 1;
      const after = row.scrollWidth - row.clientWidth - row.scrollLeft > 1;
      setCanGoBack(before);
      setCanGoForward(after);
    }
    const observer = new ResizeObserver(measure);
    observer.observe(row);
    if (row.firstElementChild) observer.observe(row.firstElementChild);
    row.addEventListener("scroll", measure);
    measure();
    return () => {
      observer.disconnect();
      row.removeEventListener("scroll", measure);
    };
  }, [React.Children.count(children)]);
  function move(direction) {
    const row = track.current;
    row.scrollBy({ left: direction * row.clientWidth });
  }
  return (
    <>
      <div className="section-title rail-title">
        <h2>{title}</h2>
        <div className="actions">
          {action}
          {(canGoBack || canGoForward) && (
            <div className="rail-controls">
              <button
                aria-disabled={!canGoBack}
                aria-label={"Назад · " + title}
                onClick={() => canGoBack && move(-1)}
              >
                <ChevronLeft />
              </button>
              <button
                aria-disabled={!canGoForward}
                aria-label={"Далее · " + title}
                onClick={() => canGoForward && move(1)}
              >
                <ChevronRight />
              </button>
            </div>
          )}
        </div>
      </div>
      <div className={className} ref={track}>
        {children}
      </div>
    </>
  );
}
