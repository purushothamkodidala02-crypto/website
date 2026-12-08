"use client";

import { useCallback, useEffect, useRef, type MouseEvent, type PointerEvent, type RefObject } from "react";

export type ScrollableBounds = {
  scrollTop: number;
  scrollHeight: number;
  clientHeight: number;
};

/**
 * Determines whether a scroll gesture (`wheel` or `touchmove`) targeting `isInsideContainer`
 * should be allowed to proceed without chaining to the underlying document.
 *
 * Uses a unified `deltaY` convention: `deltaY > 0` scrolls down, `deltaY < 0` scrolls up.
 */
export function shouldAllowDrawerScroll(
  isInsideContainer: boolean,
  bounds: ScrollableBounds | null,
  deltaY: number,
): boolean {
  if (!isInsideContainer || !bounds) return false;

  const { scrollTop, scrollHeight, clientHeight } = bounds;
  if (scrollHeight <= clientHeight + 1) {
    return false;
  }

  if (deltaY < 0 && scrollTop <= 0) {
    return false;
  }

  if (deltaY > 0 && scrollTop + clientHeight >= scrollHeight - 1) {
    return false;
  }

  return true;
}

/**
 * Locks root (`html` and `body`) scrolling and blocks wheel/touch scroll gestures
 * outside the drawer's scrollable list (or when it hits its scroll bounds) while open.
 */
export function useDrawerScrollLock(
  open: boolean,
  scrollContainerRef: RefObject<HTMLElement | null>,
) {
  useEffect(() => {
    if (!open) return;

    const html = document.documentElement;
    const body = document.body;

    const prevHtmlOverflow = html.style.overflow;
    const prevHtmlOverscroll = html.style.overscrollBehavior;
    const prevBodyOverflow = body.style.overflow;
    const prevBodyOverscroll = body.style.overscrollBehavior;
    const prevBodyPaddingRight = body.style.paddingRight;

    const alreadyLocked = html.style.overflow === "hidden" || body.style.overflow === "hidden";
    if (!alreadyLocked) {
      const scrollbarWidth = Math.max(0, window.innerWidth - html.clientWidth);
      if (scrollbarWidth > 0) {
        const computedPaddingRight = Number.parseFloat(window.getComputedStyle(body).paddingRight || "0") || 0;
        body.style.paddingRight = `${computedPaddingRight + scrollbarWidth}px`;
      }
    }

    html.style.overflow = "hidden";
    html.style.overscrollBehavior = "none";
    body.style.overflow = "hidden";
    body.style.overscrollBehavior = "none";

    let lastTouchY: number | null = null;

    const canScrollTarget = (target: EventTarget | null, deltaY: number) => {
      const container = scrollContainerRef.current;
      const isInside = Boolean(container && target instanceof Node && container.contains(target));
      const bounds = container
        ? {
            scrollTop: container.scrollTop,
            scrollHeight: container.scrollHeight,
            clientHeight: container.clientHeight,
          }
        : null;
      return shouldAllowDrawerScroll(isInside, bounds, deltaY);
    };

    const handleTouchStart = (event: TouchEvent) => {
      if (event.touches.length !== 1) {
        lastTouchY = null;
        return;
      }
      lastTouchY = event.touches[0].clientY;
    };

    const handleTouchMove = (event: TouchEvent) => {
      if (event.touches.length !== 1) return;
      const currentY = event.touches[0].clientY;
      const deltaY = lastTouchY === null ? 0 : lastTouchY - currentY;
      lastTouchY = currentY;

      if (!canScrollTarget(event.target, deltaY) && event.cancelable) {
        event.preventDefault();
      }
    };

    const resetTouch = () => {
      lastTouchY = null;
    };

    const handleWheel = (event: WheelEvent) => {
      if (event.ctrlKey) return;
      if (!canScrollTarget(event.target, event.deltaY) && event.cancelable) {
        event.preventDefault();
      }
    };

    document.addEventListener("touchstart", handleTouchStart, { passive: true, capture: true });
    document.addEventListener("touchmove", handleTouchMove, { passive: false, capture: true });
    document.addEventListener("touchend", resetTouch, { passive: true, capture: true });
    document.addEventListener("touchcancel", resetTouch, { passive: true, capture: true });
    document.addEventListener("wheel", handleWheel, { passive: false, capture: true });

    return () => {
      document.removeEventListener("touchstart", handleTouchStart, true);
      document.removeEventListener("touchmove", handleTouchMove, true);
      document.removeEventListener("touchend", resetTouch, true);
      document.removeEventListener("touchcancel", resetTouch, true);
      document.removeEventListener("wheel", handleWheel, true);

      html.style.overflow = prevHtmlOverflow;
      html.style.overscrollBehavior = prevHtmlOverscroll;
      body.style.overflow = prevBodyOverflow;
      body.style.overscrollBehavior = prevBodyOverscroll;
      body.style.paddingRight = prevBodyPaddingRight;
    };
  }, [open, scrollContainerRef]);
}

const BACKDROP_DRAG_THRESHOLD_PX = 10;

/**
 * Distinguishes an intentional tap/click on a drawer backdrop from an accidental
 * touch-drag while attempting to scroll.
 */
export function useBackdropTapGuard(onTap: () => void) {
  const pointerStartRef = useRef<{ x: number; y: number } | null>(null);

  const onPointerDown = useCallback((event: PointerEvent<HTMLElement>) => {
    pointerStartRef.current = { x: event.clientX, y: event.clientY };
  }, []);

  const onPointerCancel = useCallback(() => {
    pointerStartRef.current = null;
  }, []);

  const onClick = useCallback(
    (event: MouseEvent<HTMLElement>) => {
      if (event.detail === 0) {
        pointerStartRef.current = null;
        onTap();
        return;
      }

      const start = pointerStartRef.current;
      pointerStartRef.current = null;

      if (start && Math.hypot(event.clientX - start.x, event.clientY - start.y) > BACKDROP_DRAG_THRESHOLD_PX) {
        return;
      }

      onTap();
    },
    [onTap],
  );

  return { onPointerDown, onPointerCancel, onClick };
}
