import { useEffect, useRef, useState } from "react";

const THRESHOLD = 72;
const MAX_PULL = 110;

function isInteractiveOrScrolled(target) {
  let el = target instanceof Element ? target : null;
  while (el && el !== document.body && el !== document.documentElement) {
    if (el.matches('input, textarea, select, [contenteditable="true"], canvas, [role="dialog"], .modal')) {
      return true;
    }
    const style = window.getComputedStyle(el);
    if ((style.overflowY === "auto" || style.overflowY === "scroll") && el.scrollTop > 0) {
      return true;
    }
    el = el.parentElement;
  }
  return false;
}

export default function PwaControls() {
  const [pullDist, setPullDist] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [waitingWorker, setWaitingWorker] = useState(null);
  const [dismissed, setDismissed] = useState(false);
  const regRef = useRef(null);
  const reloadingRef = useRef(false);

  useEffect(() => {
    if (!("serviceWorker" in navigator)) return undefined;
    let active = true;

    const triggerReload = () => {
      if (reloadingRef.current) return;
      reloadingRef.current = true;
      window.location.reload();
    };

    const onControllerChange = () => {
      if (reloadingRef.current) return;
      triggerReload();
    };
    navigator.serviceWorker.addEventListener("controllerchange", onControllerChange);

    const watchRegistration = (reg) => {
      if (!active || !reg) return;
      regRef.current = reg;
      if (reg.waiting && navigator.serviceWorker.controller) {
        setWaitingWorker(reg.waiting);
        setDismissed(false);
      }
      reg.addEventListener("updatefound", () => {
        const installing = reg.installing;
        if (!installing) return;
        installing.addEventListener("statechange", () => {
          if (installing.state === "installed" && navigator.serviceWorker.controller) {
            setWaitingWorker(reg.waiting || installing);
            setDismissed(false);
          }
        });
      });
    };

    navigator.serviceWorker
      .register("./sw.js", { updateViaCache: "none" })
      .then(watchRegistration)
      .catch(() => undefined);

    const checkUpdate = () => {
      if (regRef.current) regRef.current.update().catch(() => undefined);
    };
    const onVis = () => {
      if (!document.hidden) checkUpdate();
    };
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("focus", checkUpdate);
    const interval = window.setInterval(checkUpdate, 60000);

    return () => {
      active = false;
      navigator.serviceWorker.removeEventListener("controllerchange", onControllerChange);
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("focus", checkUpdate);
      window.clearInterval(interval);
    };
  }, []);

  useEffect(() => {
    let startY = null;
    let currentDist = 0;

    const onTouchStart = (e) => {
      if (refreshing || e.touches.length !== 1) return;
      if (window.scrollY > 0 || document.documentElement.scrollTop > 0) return;
      if (isInteractiveOrScrolled(e.target)) return;
      startY = e.touches[0].clientY;
      currentDist = 0;
    };

    const onTouchMove = (e) => {
      if (startY === null || e.touches.length !== 1) return;
      if (window.scrollY > 0 || document.documentElement.scrollTop > 0) {
        startY = null;
        currentDist = 0;
        setPullDist(0);
        return;
      }
      const delta = e.touches[0].clientY - startY;
      if (delta > 8) {
        currentDist = Math.min(delta * 0.55, MAX_PULL);
        setPullDist(currentDist);
      } else {
        currentDist = 0;
        setPullDist(0);
      }
    };

    const onTouchEnd = () => {
      if (startY === null) return;
      const dist = currentDist;
      startY = null;
      currentDist = 0;
      if (dist >= THRESHOLD) {
        setRefreshing(true);
        setPullDist(56);
        const go = () => {
          if (reloadingRef.current) return;
          reloadingRef.current = true;
          window.location.reload();
        };
        const reg = regRef.current;
        if (reg) {
          reg
            .update()
            .then(() => {
              if (reg.waiting) {
                reg.waiting.postMessage({ type: "SKIP_WAITING" });
                window.setTimeout(go, 1500);
              } else {
                go();
              }
            })
            .catch(go);
          window.setTimeout(go, 2500);
        } else {
          go();
        }
      } else {
        setPullDist(0);
      }
    };

    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchmove", onTouchMove, { passive: true });
    window.addEventListener("touchend", onTouchEnd, { passive: true });
    window.addEventListener("touchcancel", onTouchEnd, { passive: true });
    return () => {
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("touchend", onTouchEnd);
      window.removeEventListener("touchcancel", onTouchEnd);
    };
  }, [refreshing]);

  const handleApplyUpdate = () => {
    const worker = waitingWorker || regRef.current?.waiting;
    if (worker) {
      try {
        worker.postMessage({ type: "SKIP_WAITING" });
      } catch {
        window.location.reload();
      }
      window.setTimeout(() => {
        if (!reloadingRef.current) window.location.reload();
      }, 2500);
    } else {
      window.location.reload();
    }
  };

  const showPtr = pullDist > 10 || refreshing;
  const ptrLabel = refreshing
    ? "Aggiornamento…"
    : pullDist >= THRESHOLD
      ? "Rilascia per aggiornare"
      : "Trascina per aggiornare";

  return (
    <>
      <div
        id="regia-ptr"
        aria-live="polite"
        style={{
          position: "fixed",
          top: 0,
          left: "50%",
          transform: showPtr
            ? `translate(-50%, ${Math.min(pullDist, 64)}px)`
            : "translate(-50%, -64px)",
          zIndex: 9999,
          background: "#0B1F3A",
          color: "#F8FAFC",
          border: "1px solid rgba(212,175,55,0.45)",
          borderRadius: "999px",
          padding: "8px 16px",
          fontSize: "0.85rem",
          fontWeight: 600,
          boxShadow: "0 8px 24px rgba(0,0,0,0.28)",
          transition: pullDist > 0 && !refreshing ? "none" : "transform 0.2s ease",
          pointerEvents: "none",
          whiteSpace: "nowrap",
        }}
      >
        {ptrLabel}
      </div>

      {waitingWorker && !dismissed && (
        <div
          id="regia-update-banner"
          role="status"
          aria-live="polite"
          style={{
            position: "fixed",
            left: "50%",
            bottom: "16px",
            transform: "translateX(-50%)",
            width: "min(460px, calc(100vw - 24px))",
            zIndex: 9998,
            background: "#0B1F3A",
            color: "#F8FAFC",
            border: "1px solid rgba(212,175,55,0.55)",
            borderRadius: "14px",
            padding: "12px 14px",
            boxShadow: "0 14px 36px rgba(0,0,0,0.32)",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "12px",
          }}
        >
          <div style={{ fontSize: "0.9rem", lineHeight: 1.35, minWidth: 0 }}>
            <strong style={{ display: "block", color: "#E6C15A" }}>
              Nuova versione disponibile
            </strong>
            <span>Aggiorna Regia per avere le ultime novità.</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", flexShrink: 0 }}>
            <button
              type="button"
              onClick={handleApplyUpdate}
              style={{
                background: "#D4AF37",
                color: "#0B1F3A",
                border: "none",
                borderRadius: "8px",
                padding: "8px 14px",
                fontWeight: 700,
                fontSize: "0.875rem",
                minHeight: "38px",
                cursor: "pointer",
                whiteSpace: "nowrap",
              }}
            >
              Aggiorna ora
            </button>
            <button
              type="button"
              aria-label="Chiudi"
              onClick={() => setDismissed(true)}
              style={{
                background: "transparent",
                color: "#CBD5E1",
                border: "none",
                padding: "6px",
                minWidth: "34px",
                minHeight: "34px",
                fontSize: "1rem",
                cursor: "pointer",
              }}
            >
              ✕
            </button>
          </div>
        </div>
      )}
    </>
  );
}
