// ─────────────────────────────────────────────────────────
//  canvasManager.ts  –  owns the Fabric.js canvas instance
//                       and syncs it with the store
// ─────────────────────────────────────────────────────────

import { store } from "./store";
import { ObjectNode, Connection, KIND_COLOR, nodeHeight, NODE_W } from "./types";
import { buildNodeGroup, setGroupSelected } from "./nodeRenderer";
import {
  renderConnection,
  removeConnection,
  updateConnection,
  ArrowObjects,
} from "./connectionRenderer";

declare const fabric: any;

export class CanvasManager {
  private canvas: any; // fabric.Canvas

  // Map nodeId → fabric Group
  private nodeGroups = new Map<number, any>();

  // Map connId → ArrowObjects
  private connArrows = new Map<number, ArrowObjects>();

  // Connect-mode state
  private connectMode = false;
  private connectSourceId: number | null = null;

  constructor(canvasEl: HTMLCanvasElement) {
    this.canvas = new fabric.Canvas(canvasEl, {
      selection: false,
      backgroundColor: "transparent",
      renderOnAddRemove: false,
    });

    this.bindCanvasEvents();
    this.bindStoreEvents();
  }

  // ── Store → Canvas sync ───────────────────────────────

  private bindStoreEvents(): void {
    store.subscribe((event) => {
      switch (event.type) {
        case "ADD_OBJECT":
          this.addNodeGroup(event.node);
          this.canvas.requestRenderAll();
          break;

        case "ADD_CONNECTION":
          this.addArrow(event.conn);
          this.canvas.requestRenderAll();
          break;

        case "DELETE":
          this.removeNodeGroup(event.id);
          this.canvas.requestRenderAll();
          break;

        case "CLEAR":
          this.canvas.clear();
          this.nodeGroups.clear();
          this.connArrows.clear();
          this.canvas.requestRenderAll();
          break;

        case "SELECT":
          this.updateSelectionVisuals(event.id);
          this.canvas.requestRenderAll();
          break;
      }
    });
  }

  private addNodeGroup(node: ObjectNode): void {
    const group = buildNodeGroup(node);
    this.nodeGroups.set(node.id, group);
    this.canvas.add(group);
  }

  private removeNodeGroup(id: number): void {
    const group = this.nodeGroups.get(id);
    if (group) {
      this.canvas.remove(group);
      this.nodeGroups.delete(id);
    }
    // Remove associated arrows
    for (const [cid, arrowObjs] of this.connArrows) {
      const conn = store.getConnections().find((c) => c.id === cid);
      if (!conn) {
        removeConnection(this.canvas, arrowObjs);
        this.connArrows.delete(cid);
      }
    }
  }

  private addArrow(conn: Connection): void {
    const src = store.getObject(conn.from);
    const tgt = store.getObject(conn.to);
    if (!src || !tgt) return;
    const arrowObjs = renderConnection(this.canvas, conn, src, tgt);
    this.connArrows.set(conn.id, arrowObjs);

    // Make sure node groups sit on top of arrows
    this.nodeGroups.forEach((g) => g.bringToFront());
  }

  private updateSelectionVisuals(selectedId: number | null): void {
    for (const [nodeId, group] of this.nodeGroups) {
      const node = store.getObject(nodeId);
      if (!node) continue;
      const col = KIND_COLOR[node.kind];
      setGroupSelected(group, nodeId === selectedId, col);
    }
  }

  // ── Canvas events ─────────────────────────────────────

  private bindCanvasEvents(): void {
    // Node moved by user
    this.canvas.on("object:moving", (e: any) => {
      const group = e.target;
      if (!group?.data?.nodeId) return;
      const node = store.getObject(group.data.nodeId);
      if (!node) return;

      // Sync position back to store object directly (no emit needed here)
      node.x = group.left ?? node.x;
      node.y = group.top ?? node.y;

      // Live-update all arrows connected to this node
      this.redrawArrowsForNode(node.id);
    });

    // Click on object
    this.canvas.on("mouse:down", (e: any) => {
      if (!e.target) {
        if (!this.connectMode) store.select(null);
        return;
      }
      const group = e.target;
      const nodeId: number | undefined = group?.data?.nodeId;
      if (nodeId === undefined) return;

      if (this.connectMode) {
        this.handleConnectClick(nodeId);
      } else {
        store.select(nodeId);
      }
    });
  }

  private redrawArrowsForNode(nodeId: number): void {
    const conns = store.getConnections().filter(
      (c) => c.from === nodeId || c.to === nodeId
    );
    for (const conn of conns) {
      const arrowObjs = this.connArrows.get(conn.id);
      if (!arrowObjs) continue;
      const src = store.getObject(conn.from);
      const tgt = store.getObject(conn.to);
      if (!src || !tgt) continue;
      updateConnection(arrowObjs, conn, src, tgt);
    }
    this.canvas.requestRenderAll();
  }

  // ── Connect mode ──────────────────────────────────────

  enterConnectMode(): void {
    this.connectMode = true;
    this.connectSourceId = null;
    this.canvas.defaultCursor = "crosshair";
    this.canvas.hoverCursor = "crosshair";
  }

  exitConnectMode(): void {
    this.connectMode = false;
    this.connectSourceId = null;
    this.canvas.defaultCursor = "default";
    this.canvas.hoverCursor = "move";
  }

  private handleConnectClick(nodeId: number): void {
    if (this.connectSourceId === null) {
      this.connectSourceId = nodeId;
      store.select(nodeId);
    } else if (this.connectSourceId !== nodeId) {
      store.addConnection(this.connectSourceId, nodeId, "assoc");
      this.exitConnectMode();
      // notify UI
      document.dispatchEvent(new CustomEvent("connectmode:exit"));
    }
  }

  // ── Layout helpers ────────────────────────────────────

  fitAll(): void {
    const objs = store.getObjects();
    if (!objs.length) return;

    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    objs.forEach((o) => {
      const h = nodeHeight(o.members.filter((m) => m).length);
      x0 = Math.min(x0, o.x);
      y0 = Math.min(y0, o.y);
      x1 = Math.max(x1, o.x + NODE_W);
      y1 = Math.max(y1, o.y + h);
    });

    const W = this.canvas.width!;
    const H = this.canvas.height!;
    const pad = 70;
    const scaleX = (W - 2 * pad) / (x1 - x0);
    const scaleY = (H - 2 * pad) / (y1 - y0);
    const zoom = Math.min(scaleX, scaleY, 2.5);

    const vpX = pad - x0 * zoom + (W - (x1 - x0) * zoom) / 2;
    const vpY = pad - y0 * zoom + (H - (y1 - y0) * zoom) / 2;

    this.canvas.setZoom(zoom);
    this.canvas.absolutePan(new fabric.Point(-vpX, -vpY));
    this.canvas.requestRenderAll();
  }

  autoLayout(): void {
    const order: string[] = [
      "interface", "abstract", "controller", "service",
      "repository", "model", "dto", "other",
    ];
    const cols: Record<string, ObjectNode[]> = {};
    order.forEach((k) => (cols[k] = []));

    store.getObjects().forEach((o) => {
      const key = o.kind === "class" ? o.role || "other" : o.kind;
      if (!cols[key]) cols[key] = [];
      cols[key].push(o);
    });

    const colW = 280;
    const rowGap = 36;
    let cx = 60;

    order.forEach((k) => {
      const group = cols[k];
      if (!group.length) return;
      let cy = 60;
      group.forEach((o) => {
        // Update store object position
        o.x = cx;
        o.y = cy;
        // Update fabric group position
        const g = this.nodeGroups.get(o.id);
        if (g) {
          g.set({ left: cx, top: cy });
          g.setCoords();
        }
        cy += nodeHeight(o.members.filter((m) => m).length) + rowGap;
      });
      cx += colW;
    });

    // Redraw all arrows
    store.getConnections().forEach((conn) => {
      const arrowObjs = this.connArrows.get(conn.id);
      if (!arrowObjs) return;
      const src = store.getObject(conn.from);
      const tgt = store.getObject(conn.to);
      if (!src || !tgt) return;
      updateConnection(arrowObjs, conn, src, tgt);
    });

    this.fitAll();
  }

  /** Pan canvas so a specific node is centered. */
  panToNode(nodeId: number): void {
    const node = store.getObject(nodeId);
    if (!node) return;
    const h = nodeHeight(node.members.filter((m) => m).length);
    const cx = node.x + NODE_W / 2;
    const cy = node.y + h / 2;
    const zoom = this.canvas.getZoom();
    const W = this.canvas.width!;
    const H = this.canvas.height!;
    this.canvas.absolutePan(
      new fabric.Point(cx * zoom - W / 2, cy * zoom - H / 2)
    );
    this.canvas.requestRenderAll();
  }

  resize(w: number, h: number): void {
    this.canvas.setWidth(w);
    this.canvas.setHeight(h);
    this.canvas.requestRenderAll();
  }

  zoomIn(): void {
    const z = Math.min(this.canvas.getZoom() * 1.2, 4);
    this.canvas.zoomToPoint(
      new fabric.Point(this.canvas.width! / 2, this.canvas.height! / 2), z
    );
  }

  zoomOut(): void {
    const z = Math.max(this.canvas.getZoom() / 1.2, 0.1);
    this.canvas.zoomToPoint(
      new fabric.Point(this.canvas.width! / 2, this.canvas.height! / 2), z
    );
  }

  // ── Grid overlay ──────────────────────────────────────
  drawGrid(): void {
    // Drawn as a static background pattern via CSS / canvas background
  }
}
