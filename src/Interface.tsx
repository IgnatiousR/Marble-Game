import { useKeyboardControls } from "@react-three/drei";
import { useGame } from "./stores/useGame";
import { useEffect, useRef, useCallback, useState } from "react";
import { addEffect } from "@react-three/fiber";
import { useJoystick } from "./stores/useJoystick";

// Detects touch-capable devices (phones, tablets, touch laptops)
const useTouchDevice = () => {
  // Lazy initializer runs once on mount — no setState needed in the effect body
  const [isTouch, setIsTouch] = useState(
    () =>
      typeof window !== "undefined" &&
      (window.matchMedia("(pointer: coarse)").matches || navigator.maxTouchPoints > 0),
  );

  useEffect(() => {
    // Only subscribes for future changes (e.g. attaching/detaching a mouse)
    const mq = window.matchMedia("(pointer: coarse)");
    const handler = (e: MediaQueryListEvent) =>
      setIsTouch(e.matches || navigator.maxTouchPoints > 0);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);

  return isTouch;
};

// ─── Virtual Joystick ────────────────────────────────────────────────────────

const JOYSTICK_BASE_RADIUS = 60;
const JOYSTICK_KNOB_RADIUS = 28;
const JOYSTICK_MAX_DIST = JOYSTICK_BASE_RADIUS - JOYSTICK_KNOB_RADIUS;

const VirtualJoystick = () => {
  const setJoystick = useJoystick((s) => s.setJoystick);
  const resetJoystick = useJoystick((s) => s.resetJoystick);

  const baseRef = useRef<HTMLDivElement>(null);
  const knobRef = useRef<HTMLDivElement>(null);
  const activeTouch = useRef<number | null>(null);
  const centerRef = useRef({ x: 0, y: 0 });

  const updateKnob = useCallback(
    (touchX: number, touchY: number) => {
      const dx = touchX - centerRef.current.x;
      const dy = touchY - centerRef.current.y;
      const dist = Math.min(Math.sqrt(dx * dx + dy * dy), JOYSTICK_MAX_DIST);
      const angle = Math.atan2(dy, dx);

      const clampedX = Math.cos(angle) * dist;
      const clampedY = Math.sin(angle) * dist;

      if (knobRef.current) {
        knobRef.current.style.transform = `translate(${clampedX}px, ${clampedY}px)`;
      }

      // Normalize to -1..1; y axis is inverted (up = negative dy = forward)
      setJoystick(clampedX / JOYSTICK_MAX_DIST, -(clampedY / JOYSTICK_MAX_DIST));
    },
    [setJoystick],
  );

  const onTouchStart = useCallback(
    (e: React.TouchEvent<HTMLDivElement>) => {
      if (activeTouch.current !== null) return;
      const touch = e.changedTouches[0];
      activeTouch.current = touch.identifier;
      const rect = (e.currentTarget as HTMLDivElement).getBoundingClientRect();
      centerRef.current = {
        x: rect.left + rect.width / 2,
        y: rect.top + rect.height / 2,
      };
      updateKnob(touch.clientX, touch.clientY);
    },
    [updateKnob],
  );

  const onTouchMove = useCallback(
    (e: TouchEvent) => {
      for (let i = 0; i < e.changedTouches.length; i++) {
        const touch = e.changedTouches[i];
        if (touch.identifier === activeTouch.current) {
          updateKnob(touch.clientX, touch.clientY);
          break;
        }
      }
    },
    [updateKnob],
  );

  const onTouchEnd = useCallback(
    (e: TouchEvent) => {
      for (let i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === activeTouch.current) {
          activeTouch.current = null;
          if (knobRef.current) {
            knobRef.current.style.transform = "translate(0px, 0px)";
          }
          resetJoystick();
          break;
        }
      }
    },
    [resetJoystick],
  );

  useEffect(() => {
    window.addEventListener("touchmove", onTouchMove, { passive: true });
    window.addEventListener("touchend", onTouchEnd, { passive: true });
    window.addEventListener("touchcancel", onTouchEnd, { passive: true });
    return () => {
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("touchend", onTouchEnd);
      window.removeEventListener("touchcancel", onTouchEnd);
    };
  }, [onTouchMove, onTouchEnd]);

  return (
    <div
      ref={baseRef}
      onTouchStart={onTouchStart}
      style={{
        position: "relative",
        width: JOYSTICK_BASE_RADIUS * 2,
        height: JOYSTICK_BASE_RADIUS * 2,
        borderRadius: "50%",
        background: "rgba(255,255,255,0.15)",
        border: "2px solid rgba(255,255,255,0.4)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        touchAction: "none",
        userSelect: "none",
      }}
    >
      <div
        ref={knobRef}
        style={{
          width: JOYSTICK_KNOB_RADIUS * 2,
          height: JOYSTICK_KNOB_RADIUS * 2,
          borderRadius: "50%",
          background: "rgba(255,255,255,0.55)",
          border: "2px solid rgba(255,255,255,0.8)",
          transition: "transform 0.05s ease-out",
          pointerEvents: "none",
        }}
      />
    </div>
  );
};

// ─── Jump Button ─────────────────────────────────────────────────────────────

const JumpButton = () => {
  const jumpRef = useRef(false);

  const simulateJump = () => {
    // Dispatch a synthetic keydown/keyup so KeyboardControls picks it up
    window.dispatchEvent(new KeyboardEvent("keydown", { code: "Space", bubbles: true }));
    setTimeout(() => {
      window.dispatchEvent(new KeyboardEvent("keyup", { code: "Space", bubbles: true }));
    }, 100);
  };

  return (
    <button
      onTouchStart={(e) => {
        e.preventDefault();
        if (!jumpRef.current) {
          jumpRef.current = true;
          simulateJump();
        }
      }}
      onTouchEnd={() => {
        jumpRef.current = false;
      }}
      style={{
        width: 64,
        height: 64,
        borderRadius: "50%",
        background: "rgba(255,255,255,0.2)",
        border: "2px solid rgba(255,255,255,0.5)",
        color: "#fff",
        fontSize: "0.9rem",
        fontFamily: "'Bebas Neue', cursive",
        cursor: "pointer",
        touchAction: "none",
        userSelect: "none",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        letterSpacing: 1,
      }}
    >
      JUMP
    </button>
  );
};

// ─── Interface ────────────────────────────────────────────────────────────────

export const Interface = () => {
  const isTouch = useTouchDevice();
  const forward = useKeyboardControls((state) => state.forward);
  const backward = useKeyboardControls((state) => state.backward);
  const leftward = useKeyboardControls((state) => state.leftward);
  const rightward = useKeyboardControls((state) => state.rightward);
  const jump = useKeyboardControls((state) => state.jump);

  const phase = useGame((state) => state.phase);
  const restart = useGame((state) => state.restart);
  const time = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const unsubscribeEffect = addEffect(() => {
      const state = useGame.getState();

      let elapsedTime = 0;

      if (state.phase === "playing") elapsedTime = Date.now() - state.startTime;
      else if (state.phase === "ended") elapsedTime = state.endTime - state.startTime;

      elapsedTime /= 1000;
      elapsedTime = Number(elapsedTime.toFixed(2));

      if (time.current) time.current.textContent = String(elapsedTime);
    });

    return () => {
      unsubscribeEffect();
    };
  });

  return (
    <div className="interface">
      {/* Time */}
      <div ref={time} className="time">
        0.00
      </div>

      {/* Restart */}
      {phase === "ended" && (
        <div className="restart" onClick={restart}>
          Restart
        </div>
      )}

      {/* Keyboard controls — hidden on touch devices */}
      <div className="controls" style={isTouch ? { display: "none" } : {}}>
        <div className="raw">
          <div className={`key ${forward ? "active" : ""}`}>W</div>
        </div>
        <div className="raw">
          <div className={`key ${leftward ? "active" : ""}`}>A</div>
          <div className={`key ${backward ? "active" : ""}`}>S</div>
          <div className={`key ${rightward ? "active" : ""}`}>D</div>
        </div>
        <div className="raw">
          <div className={`key large ${jump ? "active" : ""}`}>Space</div>
        </div>
      </div>

      {/* Mobile controls — only rendered on touch-capable devices */}
      {isTouch && (
        <div
          style={{
            position: "fixed",
            bottom: "5%",
            left: 0,
            width: "100%",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-end",
            padding: "0 30px",
            boxSizing: "border-box",
            pointerEvents: "none",
          }}
        >
          {/* Joystick – left side */}
          <div style={{ pointerEvents: "auto" }}>
            <VirtualJoystick />
          </div>

          {/* Jump button – right side */}
          <div style={{ pointerEvents: "auto", marginBottom: 12 }}>
            <JumpButton />
          </div>
        </div>
      )}
    </div>
  );
};
