"use client";

import { useEffect, useState } from "react";
import { Timer } from "lucide-react";
import { useTimer } from "@/components/timer-context";

export function SessionTimer() {
  const t = useTimer();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const active = mounted && t.isOpen && t.timeLeft > 0;
  return (
    <>
      <button
        className="ft-link flex items-center gap-1 tabular-nums"
        onClick={() => {
          t.openTimer();
          t.setIsMinimized(false);
        }}
      >
        <Timer size={17} />
        {active ? `${Math.floor(t.timeLeft / 60)}:${String(t.timeLeft % 60).padStart(2, "0")}` : "Rest timer"}
      </button>
      {active && (
        <>
          <button className="min-h-11 text-sm" onClick={t.togglePlayPause}>
            {t.isRunning ? "Pause" : "Resume"}
          </button>
          <button className="min-h-11 text-sm" onClick={t.closeTimer}>
            Skip
          </button>
        </>
      )}
    </>
  );
}
