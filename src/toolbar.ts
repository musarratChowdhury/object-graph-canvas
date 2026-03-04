// ─────────────────────────────────────────────────────────
//  toolbar.ts  –  header toolbar: connect, layout, fit, clear
// ─────────────────────────────────────────────────────────

import { store } from "./store";
import { CanvasManager } from "./canvasManager";

export class Toolbar {
  private canvasMgr: CanvasManager;
  private connectActive = false;

  private btnConnect:  HTMLButtonElement;
  private btnLayout:   HTMLButtonElement;
  private btnFit:      HTMLButtonElement;
  private btnClear:    HTMLButtonElement;
  private btnZoomIn:   HTMLButtonElement;
  private btnZoomOut:  HTMLButtonElement;
  private connBanner:  HTMLElement;

  constructor(canvasMgr: CanvasManager) {
    this.canvasMgr = canvasMgr;

    this.btnConnect  = document.getElementById("btnConn")   as HTMLButtonElement;
    this.btnLayout   = document.getElementById("btnLayout") as HTMLButtonElement;
    this.btnFit      = document.getElementById("btnFit")    as HTMLButtonElement;
    this.btnClear    = document.getElementById("btnClear")  as HTMLButtonElement;
    this.btnZoomIn   = document.getElementById("btnZI")     as HTMLButtonElement;
    this.btnZoomOut  = document.getElementById("btnZO")     as HTMLButtonElement;
    this.connBanner  = document.getElementById("connBanner") as HTMLElement;

    this.bindEvents();
  }

  private bindEvents(): void {
    this.btnConnect.addEventListener("click", () => this.toggleConnectMode());
    this.btnLayout.addEventListener("click",  () => this.canvasMgr.autoLayout());
    this.btnFit.addEventListener("click",     () => this.canvasMgr.fitAll());
    this.btnZoomIn.addEventListener("click",  () => this.canvasMgr.zoomIn());
    this.btnZoomOut.addEventListener("click", () => this.canvasMgr.zoomOut());

    this.btnClear.addEventListener("click", () => {
      if (!store.getObjects().length) return;
      if (confirm("Clear all objects and connections?")) {
        store.clear();
        this.exitConnectMode();
      }
    });

    // Listen for canvasManager signalling connect mode exit (after click)
    document.addEventListener("connectmode:exit", () => this.exitConnectMode());
  }

  private toggleConnectMode(): void {
    if (this.connectActive) {
      this.exitConnectMode();
    } else {
      this.connectActive = true;
      this.canvasMgr.enterConnectMode();
      this.btnConnect.textContent = "✕ Cancel";
      this.btnConnect.classList.add("active");
      this.connBanner.classList.add("vis");
    }
  }

  private exitConnectMode(): void {
    this.connectActive = false;
    this.canvasMgr.exitConnectMode();
    this.btnConnect.textContent = "⇌ Connect";
    this.btnConnect.classList.remove("active");
    this.connBanner.classList.remove("vis");
  }
}
