// ─────────────────────────────────────────────────────────
//  main.ts  –  application bootstrap
//              wires CanvasManager, Sidebar, Toolbar, Store
// ─────────────────────────────────────────────────────────

import { CanvasManager } from "./canvasManager";
import { Sidebar } from "./sidebar";
import { Toolbar } from "./toolbar";
import { store } from "./store";

function bootstrap(): void {
  const canvasEl = document.getElementById("c") as HTMLCanvasElement;
  const canvasWrap = document.getElementById("canvasWrap") as HTMLElement;

  // ── Size canvas to wrapper ────────────────────────────
  function setCanvasSize(): void {
    canvasEl.width  = canvasWrap.clientWidth;
    canvasEl.height = canvasWrap.clientHeight;
  }
  setCanvasSize();

  // ── Instantiate modules ───────────────────────────────
  const canvasMgr = new CanvasManager(canvasEl);
  new Sidebar(canvasMgr);
  new Toolbar(canvasMgr);

  // ── Resize handler ────────────────────────────────────
  window.addEventListener("resize", () => {
    canvasMgr.resize(canvasWrap.clientWidth, canvasWrap.clientHeight);
  });

  // ── Seed with example data ────────────────────────────
  store.seed();

  // ── Fit all nodes into view after seed ────────────────
  requestAnimationFrame(() => {
    requestAnimationFrame(() => canvasMgr.fitAll());
  });
}

// Wait for DOM + Fabric.js to be ready
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", bootstrap);
} else {
  bootstrap();
}
