import React, { useState } from "react";

/** Below this window width the side panels would leave too little of the canvas, so they start out collapsed. */
const NARROW_PX = 1100;

function readOpen(side: string): boolean {
  try {
    const stored = localStorage.getItem(`wafflecad:panel-${side}`);
    if (stored !== null) return stored === "open";
  } catch {
    /* storage unavailable: use the default */
  }
  return window.innerWidth >= NARROW_PX;
}

function storeOpen(side: string, open: boolean): void {
  try {
    localStorage.setItem(`wafflecad:panel-${side}`, open ? "open" : "closed");
  } catch {
    /* just not remembered */
  }
}

export interface SidePanelProps {
  side: "left" | "right";
  title: string;
  /** Number of problems listed inside, shown while the panel is collapsed. */
  problems: number;
  /** Start open whatever was remembered: there is something inside the user must see. */
  startOpen?: boolean;
  children: React.ReactNode;
}

/** A panel beside the canvas that collapses to a narrow strip; the browser remembers the choice. */
export function SidePanel({ side, title, problems, startOpen = false, children }: SidePanelProps) {
  const [open, setOpen] = useState(() => startOpen || readOpen(side));
  function toggle() {
    storeOpen(side, !open);
    setOpen(!open);
  }

  const label = open ? `Hide ${title}` : `Show ${title}${problems > 0 ? ` (issues: ${problems})` : ""}`;
  const pointsLeft = (side === "left") === open;
  return (
    <div className={`sidebar ${side} ${open ? "" : "collapsed"}`}>
      <button className="sidebar-toggle" aria-expanded={open} title={label} aria-label={label} onClick={toggle}>
        <span aria-hidden="true">{pointsLeft ? "\u00ab" : "\u00bb"}</span>
        {!open && <span className="sidebar-title">{title}</span>}
        {!open && problems > 0 && <span className="problem-count">{problems}</span>}
      </button>
      {open && children}
    </div>
  );
}
