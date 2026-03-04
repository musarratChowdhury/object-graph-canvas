// ─────────────────────────────────────────────────────────
//  types.ts  –  shared data model & constants
// ─────────────────────────────────────────────────────────

export type ObjectKind = "class" | "abstract" | "interface";
export type ObjectRole =
  | "service"
  | "controller"
  | "repository"
  | "model"
  | "dto"
  | "other";
export type ConnectionType = "implements" | "extends" | "assoc";

// ── Palette ───────────────────────────────────────────────
export const KIND_COLOR: Record<ObjectKind, string> = {
  class: "#00e5b0",
  abstract: "#6c63ff",
  interface: "#ff9f43",
};

export const ROLE_COLOR: Record<ObjectRole, string> = {
  service: "#ce93d8",
  controller: "#80cbc4",
  repository: "#ffb74d",
  model: "#4fc3f7",
  dto: "#aed581",
  other: "#90a4ae",
};

export const CONN_COLOR: Record<ConnectionType, string> = {
  implements: "#ff9f43",
  extends: "#6c63ff",
  assoc: "#3a4060",
};

// ── Node geometry ─────────────────────────────────────────
export const NODE_W = 220;
export const NODE_HEADER_H = 48;
export const NODE_ROW_H = 22;
export const NODE_FOOT_PAD = 14;

export function nodeHeight(memberCount: number): number {
  return NODE_HEADER_H + Math.max(memberCount, 1) * NODE_ROW_H + NODE_FOOT_PAD;
}

// ── Domain models ─────────────────────────────────────────
export interface ObjectNode {
  id: number;
  kind: ObjectKind;
  role: ObjectRole;
  name: string;
  members: string[];       // "string Name { get; set; }"
  extendsId: number | null;
  implementsIds: number[];
  x: number;
  y: number;
}

export interface Connection {
  id: number;
  from: number;
  to: number;
  type: ConnectionType;
}

export interface AppState {
  objects: ObjectNode[];
  connections: Connection[];
  selectedId: number | null;
  nextId: number;
  nextCid: number;
}

// ── Events emitted across modules ─────────────────────────
export type AppEvent =
  | { type: "SELECT"; id: number | null }
  | { type: "DELETE"; id: number }
  | { type: "ADD_OBJECT"; node: ObjectNode }
  | { type: "ADD_CONNECTION"; conn: Connection }
  | { type: "CLEAR" }
  | { type: "RERENDER" };
