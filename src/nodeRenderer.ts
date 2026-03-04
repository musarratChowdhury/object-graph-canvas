// ─────────────────────────────────────────────────────────
//  nodeRenderer.ts  –  builds Fabric.js Group for one node
// ─────────────────────────────────────────────────────────

import {
  ObjectNode,
  KIND_COLOR,
  ROLE_COLOR,
  NODE_W,
  NODE_HEADER_H,
  NODE_ROW_H,
  NODE_FOOT_PAD,
  nodeHeight,
} from "./types";

declare const fabric: any;

// Max text width inside card (pixels at scale=1)
const TEXT_MAX_W = NODE_W - 30;

/** Build a Fabric Group representing a single ObjectNode card. */
export function buildNodeGroup(node: ObjectNode): any /* fabric.Group */ {
  const kindCol = KIND_COLOR[node.kind];
  const roleCol = ROLE_COLOR[node.role] ?? kindCol;
  const visMembers = node.members.filter((m) => m.trim() !== "");
  const h = nodeHeight(visMembers.length);
  const w = NODE_W;

  const objects: any[] = [];

  // ── Card background ───────────────────────────────────
  const body = new fabric.Rect({
    left: 0,
    top: 0,
    width: w,
    height: h,
    rx: 8,
    ry: 8,
    fill: "#13161e",
    stroke: "rgba(255,255,255,0.07)",
    strokeWidth: 1,
    shadow: new fabric.Shadow({
      color: "rgba(0,0,0,0.5)",
      blur: 18,
      offsetX: 0,
      offsetY: 6,
    }),
  });
  objects.push(body);

  // ── Header gradient rect ──────────────────────────────
  const header = new fabric.Rect({
    left: 0,
    top: 0,
    width: w,
    height: NODE_HEADER_H,
    rx: 8,
    ry: 8,
    fill: kindCol + "22",
    stroke: "transparent",
    strokeWidth: 0,
  });
  objects.push(header);

  // Header bottom fill (to square off the bottom corners of header)
  const headerBot = new fabric.Rect({
    left: 0,
    top: NODE_HEADER_H / 2,
    width: w,
    height: NODE_HEADER_H / 2,
    fill: kindCol + "22",
    stroke: "transparent",
    strokeWidth: 0,
  });
  objects.push(headerBot);

  // ── Left accent bar ───────────────────────────────────
  const accent = new fabric.Rect({
    left: 0,
    top: 8,
    width: 3,
    height: NODE_HEADER_H - 16,
    rx: 2,
    ry: 2,
    fill: kindCol,
    stroke: "transparent",
    strokeWidth: 0,
  });
  objects.push(accent);

  // ── Divider line ──────────────────────────────────────
  const divider = new fabric.Line([10, NODE_HEADER_H, w - 10, NODE_HEADER_H], {
    stroke: "rgba(255,255,255,0.06)",
    strokeWidth: 1,
  });
  objects.push(divider);

  // ── Stereotype label (italic, kind color) ─────────────
  let stereoText = "";
  if (node.kind === "interface") stereoText = "«interface»";
  else if (node.kind === "abstract") stereoText = "«abstract»";
  else stereoText = node.role || "class";

  const stereo = new fabric.Text(stereoText, {
    left: 14,
    top: 10,
    fontSize: 10,
    fontFamily: "JetBrains Mono, monospace",
    fontStyle: "italic",
    fill: kindCol,
    opacity: 0.85,
    selectable: false,
  });
  objects.push(stereo);

  // ── Class name ────────────────────────────────────────
  const nameTxt = new fabric.Text(truncate(node.name, 20), {
    left: 14,
    top: 24,
    fontSize: 13,
    fontFamily: "Syne, sans-serif",
    fontWeight: "700",
    fill: "#e8eaf0",
    selectable: false,
  });
  objects.push(nameTxt);

  // ── Role dot (classes only) ───────────────────────────
  if (node.kind === "class" && node.role) {
    const roleDot = new fabric.Circle({
      left: w - 16,
      top: 10,
      radius: 5,
      fill: roleCol,
      stroke: "transparent",
      strokeWidth: 0,
      selectable: false,
    });
    objects.push(roleDot);
  }

  // ── Member rows ───────────────────────────────────────
  const rows = visMembers.length > 0 ? visMembers : ["(no members)"];
  rows.forEach((member, i) => {
    const rowY = NODE_HEADER_H + i * NODE_ROW_H + 12;

    // dot bullet
    const bullet = new fabric.Circle({
      left: 14,
      top: rowY - 4,
      radius: 2.5,
      fill: visMembers.length > 0 ? kindCol + "99" : "#252b3d",
      stroke: "transparent",
      strokeWidth: 0,
      selectable: false,
    });
    objects.push(bullet);

    const memberTxt = new fabric.Text(truncate(member, 26), {
      left: 24,
      top: rowY - 7,
      fontSize: 10,
      fontFamily: "JetBrains Mono, monospace",
      fill: visMembers.length > 0 ? "#8892b0" : "#252b3d",
      selectable: false,
    });
    objects.push(memberTxt);
  });

  // ── Assemble group ────────────────────────────────────
  const group = new fabric.Group(objects, {
    left: node.x,
    top: node.y,
    selectable: true,
    hasControls: false,       // no resize handles
    hasBorders: false,
    lockScalingX: true,
    lockScalingY: true,
    lockRotation: true,
    subTargetCheck: false,
    data: { nodeId: node.id },
  });

  return group;
}

/** Update just the border color of an existing group (select/deselect). */
export function setGroupSelected(group: any, selected: boolean, kindCol: string): void {
  const rect = group.item(0); // body rect is first item
  if (!rect) return;
  rect.set({
    stroke: selected ? kindCol : "rgba(255,255,255,0.07)",
    strokeWidth: selected ? 2 : 1,
    shadow: selected
      ? new fabric.Shadow({ color: kindCol + "66", blur: 24, offsetX: 0, offsetY: 0 })
      : new fabric.Shadow({ color: "rgba(0,0,0,0.5)", blur: 18, offsetX: 0, offsetY: 6 }),
  });
}

function truncate(str: string, maxChars: number): string {
  if (str.length <= maxChars) return str;
  return str.slice(0, maxChars - 1) + "…";
}
