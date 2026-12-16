import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowDown, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

const THRESHOLD = 64;
const MAX_PULL = 88;
const RESISTANCE = 0.5;
const INDICATOR_HEIGHT = 44;

/**
 * Touch-only pull-to-refresh. It owns the gesture only while the page is at the
 * very top and the finger moves down, so normal scrolling stays untouched.
 */
export function PullToRefresh({
  onRefresh,
  refreshing,
  children,
  className,
}: {
  onRefresh: () => void | Promise<void>;
  refreshing: boolean;
  children: ReactNode;
  className?: string;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const startY = useRef<number | null>(null);
  const pullRef = useRef(0);
  const readyRef = useRef(false);
  const onRefreshRef = useRef(onRefresh);
  const [pull, setPull] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    onRefreshRef.current = onRefresh;
  }, [onRefresh]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    function reset() {
      startY.current = null;
      pullRef.current = 0;
      readyRef.current = false;
      setPull(0);
      setReady(false);
      setDragging(false);
    }

    function handleStart(event: TouchEvent) {
      if (refreshing || window.scrollY > 0) return;
      startY.current = event.touches[0]?.clientY ?? null;
    }

    function handleMove(event: TouchEvent) {
      if (startY.current === null || refreshing) return;
      if (window.scrollY > 0) {
        reset();
        return;
      }

      const delta = (event.touches[0]?.clientY ?? 0) - startY.current;
      if (delta <= 0) {
        if (pullRef.current !== 0) {
          pullRef.current = 0;
          readyRef.current = false;
          setPull(0);
          setReady(false);
          setDragging(false);
        }
        return;
      }

      if (!event.cancelable) return;
      event.preventDefault();

      const next = Math.min(MAX_PULL, delta * RESISTANCE);
      pullRef.current = next;
      const isReady = next >= THRESHOLD;
      readyRef.current = isReady;
      setPull(next);
      setReady(isReady);
      setDragging(true);
    }

    function handleEnd() {
      if (startY.current === null) return;
      const shouldRefresh = readyRef.current && !refreshing;
      reset();
      if (shouldRefresh) void onRefreshRef.current();
    }

    host.addEventListener("touchstart", handleStart, { passive: true });
    host.addEventListener("touchmove", handleMove, { passive: false });
    host.addEventListener("touchend", handleEnd);
    host.addEventListener("touchcancel", reset);

    return () => {
      host.removeEventListener("touchstart", handleStart);
      host.removeEventListener("touchmove", handleMove);
      host.removeEventListener("touchend", handleEnd);
      host.removeEventListener("touchcancel", reset);
    };
  }, [refreshing]);

  const offset = refreshing ? INDICATOR_HEIGHT : pull;

  return (
    <div ref={hostRef} className={cn("relative", className)}>
      <div
        className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-center justify-center overflow-hidden"
        style={{ height: offset }}
        aria-hidden={offset === 0}
        role="status"
        aria-live="polite"
      >
        <span
          className={cn(
            "flex items-center gap-1.5 rounded-full border bg-card px-3 py-1 text-xs font-medium shadow-sm",
            ready && !refreshing ? "text-primary" : "text-muted-foreground",
          )}
        >
          {refreshing ? (
            <Loader2 className="size-3.5 animate-spin" />
          ) : (
            <ArrowDown className={cn("size-3.5 transition-transform", ready && "rotate-180")} />
          )}
          <span className="sr-only">
            {refreshing ? "Memperbarui" : ready ? "Lepas untuk memperbarui" : "Tarik untuk memperbarui"}
          </span>
        </span>
      </div>

      <div
        className={cn("transition-transform duration-200", dragging && "transition-none")}
        style={{ transform: `translateY(${offset}px)` }}
      >
        {children}
      </div>
    </div>
  );
}
