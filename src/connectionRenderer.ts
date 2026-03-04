// ─────────────────────────────────────────────────────────
//  connectionRenderer.ts  –  draws typed arrows on canvas
// ─────────────────────────────────────────────────────────

import { Connection, ConnectionType, CONN_COLOR, NODE_W, nodeHeight } from "./types";
import { ObjectNode } from "./types";

declare const fabric: any;

export interface ArrowObjects {
  connId: number;
  line: any;      // fabric.Path (curved)
  arrowHead: any; // fabric.Polygon or fabric.Polyline
  label?: any;
}

// ── Style per connection type ─────────────────────────────
interface ConnStyle {
  color: string;
  dashArray: number[];
  arrowKind: "filled" | "open" | "hollow-tri";
  opacity: number;
}

function styleFor(type: ConnectionType): ConnStyle {
  switch (type) {
    case "implements":
      return { color: CONN_COLOR.implements, dashArray: [6, 4], arrowKind: "hollow-tri", opacity: 0.85 };
    case "extends":
      return { color: CONN_COLOR.extends, dashArray: [], arrowKind: "open", opacity: 0.9 };
    case "assoc":
      return { color: CONN_COLOR.assoc, dashArray: [2, 5], arrowKind: "filled", opacity: 0.6 };
  }
}

// ── Geometry helpers ──────────────────────────────────────

interface Point { x: number; y: number; }

function nodeCenter(node: ObjectNode): Point {
  const h = nodeHeight(node.members.filter((m) => m.trim() !== "").length);
  return { x: node.x + NODE_W / 2, y: node.y + h / 2 };
}

/** Returns the point on the node's border closest to (tx, ty). */
function edgePoint(node: ObjectNode, tx: number, ty: number): Point {
  const h = nodeHeight(node.members.filter((m) => m.trim() !== "").length);
  const cx = node.x + NODE_W / 2;
  const cy = node.y + h / 2;
  const dx = tx - cx;
  const dy = ty - cy;
  if (Math.abs(dx) < 0.01 && Math.abs(dy) < 0.01) return { x: cx, y: cy };
  const tRight = (NODE_W / 2) / Math.abs(dx);
  const tDown = (h / 2) / Math.abs(dy);
  const t = Math.min(tRight, tDown);
  return { x: cx + dx * t, y: cy + dy * t };
}

/** Quadratic bezier control point (offset perpendicular to midpoint). */
function controlPoint(p1: Point, p2: Point): Point {
  const mx = (p1.x + p2.x) / 2;
  const my = (p1.y + p2.y) / 2;
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const offset = Math.min(Math.sqrt(dx * dx + dy * dy) * 0.2, 60);
  return { x: mx - dy * 0.2 + (-dy / (Math.sqrt(dx * dx + dy * dy) || 1)) * offset * 0,
           y: my + dx * 0.2 };
}

/** Build SVG path string for a quadratic bezier. */
function bezierPath(p1: Point, cp: Point, p2: Point): string {
  return `M ${p1.x} ${p1.y} Q ${cp.x} ${cp.y} ${p2.x} ${p2.y}`;
}

/** Tangent direction at end of bezier (from cp→p2). */
function endTangent(cp: Point, p2: Point): Point {
  const dx = p2.x - cp.x;
  const dy = p2.y - cp.y;
  const len = Math.sqrt(dx * dx + dy * dy) || 1;
  return { x: dx / len, y: dy / len };
}

/** Build arrowhead fabric objects at tip (p2), pointing along tangent. */
function makeArrowHead(p2: Point, tan: Point, style: ConnStyle): any {
  const al = 13; const aw = 6;
  const bx = p2.x - tan.x * al;
  const by = p2.y - tan.y * al;
  const px = -tan.y * aw;
  const py = tan.x * aw;

  const points = [
    { x: p2.x, y: p2.y },
    { x: bx + px, y: by + py },
    { x: bx - px, y: by - py },
  ];

  if (style.arrowKind === "filled") {
    return new fabric.Polygon(points, {
      fill: style.color,
      stroke: "transparent",
      strokeWidth: 0,
      selectable: false,
      evented: false,
      opacity: style.opacity,
    });
  }

  if (style.arrowKind === "open") {
    return new fabric.Polyline(
      [{ x: bx + px, y: by + py }, { x: p2.x, y: p2.y }, { x: bx - px, y: by - py }],
      {
        fill: "transparent",
        stroke: style.color,
        strokeWidth: 1.5,
        selectable: false,
        evented: false,
        opacity: style.opacity,
      }
    );
  }

  // hollow-tri
  const poly = new fabric.Polygon(points, {
    fill: "rgba(255,159,67,0.08)",
    stroke: style.color,
    strokeWidth: 1.5,
    selectable: false,
    evented: false,
    opacity: style.opacity,
  });
  return poly;
}

// ── Public API ────────────────────────────────────────────

/**
 * Creates fabric objects for a connection and adds them to the canvas.
 * Returns handles so they can be removed later.
 */
export function renderConnection(
  canvas: any,
  conn: Connection,
  srcNode: ObjectNode,
  tgtNode: ObjectNode
): ArrowObjects {
  const style = styleFor(conn.type);

  const tgtCenter = nodeCenter(tgtNode);
  const srcCenter = nodeCenter(srcNode);

  const p1 = edgePoint(srcNode, tgtCenter.x, tgtCenter.y);
  const p2 = edgePoint(tgtNode, srcCenter.x, srcCenter.y);
  const cp = controlPoint(p1, p2);

  const pathStr = bezierPath(p1, cp, p2);
  const line = new fabric.Path(pathStr, {
    fill: "transparent",
    stroke: style.color,
    strokeWidth: 1.5,
    strokeDashArray: style.dashArray.length ? style.dashArray : undefined,
    selectable: false,
    evented: false,
    opacity: style.opacity,
  });

  const tan = endTangent(cp, p2);
  const arrowHead = makeArrowHead(p2, tan, style);

  canvas.add(line);
  canvas.add(arrowHead);

  // send connections to back
  canvas.sendToBack(arrowHead);
  canvas.sendToBack(line);

  return { connId: conn.id, line, arrowHead };
}

/** Remove a connection's fabric objects from the canvas. */
export function removeConnection(canvas: any, arrowObjs: ArrowObjects): void {
  canvas.remove(arrowObjs.line);
  canvas.remove(arrowObjs.arrowHead);
}

/** Reposition existing arrow objects to follow updated node positions. */
export function updateConnection(
  arrowObjs: ArrowObjects,
  conn: Connection,
  srcNode: ObjectNode,
  tgtNode: ObjectNode
): void {
  const style = styleFor(conn.type);
  const tgtCenter = nodeCenter(tgtNode);
  const srcCenter = nodeCenter(srcNode);
  const p1 = edgePoint(srcNode, tgtCenter.x, tgtCenter.y);
  const p2 = edgePoint(tgtNode, srcCenter.x, srcCenter.y);
  const cp = controlPoint(p1, p2);

  // Re-path
  const pathStr = bezierPath(p1, cp, p2);
  arrowObjs.line.set({ path: fabric.util.parsePath(pathStr) });
  arrowObjs.line.setCoords();

  // Re-position arrowhead
  const tan = endTangent(cp, p2);
  const al = 13; const aw = 6;
  const bx = p2.x - tan.x * al;
  const by = p2.y - tan.y * al;
  const px = -tan.y * aw;
  const py = tan.x * aw;
  const newPoints = [
    { x: p2.x, y: p2.y },
    { x: bx + px, y: by + py },
    { x: bx - px, y: by - py },
  ];
  arrowObjs.arrowHead.set({ points: newPoints });
  arrowObjs.arrowHead.setCoords();
}
