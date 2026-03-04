// ─────────────────────────────────────────────────────────
//  sidebar.ts  –  form inputs, kind pills, inheritance
//                 pickers, and object list panel
// ─────────────────────────────────────────────────────────

import { store } from "./store";
import { ObjectKind, ObjectRole, KIND_COLOR } from "./types";
import { CanvasManager } from "./canvasManager";

export class Sidebar {
  private currentKind: ObjectKind = "class";
  private pendingImpls: number[] = [];    // list of interface IDs to implement
  private canvasMgr: CanvasManager;

  // DOM refs
  private kindPills: NodeListOf<HTMLButtonElement>;
  private nameInput: HTMLInputElement;
  private roleField: HTMLElement;
  private roleSelect: HTMLSelectElement;
  private extendsSelect: HTMLSelectElement;
  private implRow: HTMLElement;
  private implList: HTMLElement;
  private addImplBtn: HTMLButtonElement;
  private propsArea: HTMLElement;
  private addPropBtn: HTMLButtonElement;
  private createBtn: HTMLButtonElement;
  private objList: HTMLElement;
  private countLabel: HTMLElement;

  constructor(canvasMgr: CanvasManager) {
    this.canvasMgr = canvasMgr;

    // Resolve DOM elements (cast since we control the HTML)
    this.kindPills      = document.querySelectorAll<HTMLButtonElement>(".kpill");
    this.nameInput      = document.getElementById("inputName") as HTMLInputElement;
    this.roleField      = document.getElementById("roleField") as HTMLElement;
    this.roleSelect     = document.getElementById("inputRole") as HTMLSelectElement;
    this.extendsSelect  = document.getElementById("selExtends") as HTMLSelectElement;
    this.implRow        = document.getElementById("implRow") as HTMLElement;
    this.implList       = document.getElementById("implList") as HTMLElement;
    this.addImplBtn     = document.getElementById("btnAddImpl") as HTMLButtonElement;
    this.propsArea      = document.getElementById("propsArea") as HTMLElement;
    this.addPropBtn     = document.getElementById("btnAddProp") as HTMLButtonElement;
    this.createBtn      = document.getElementById("btnCreate") as HTMLButtonElement;
    this.objList        = document.getElementById("objList") as HTMLElement;
    this.countLabel     = document.getElementById("countLbl") as HTMLElement;

    this.bindEvents();
    this.subscribeToStore();
    this.setKind("class");
  }

  // ── Events ─────────────────────────────────────────────

  private bindEvents(): void {
    // Kind pills
    this.kindPills.forEach((pill) => {
      pill.addEventListener("click", () =>
        this.setKind(pill.dataset.kind as ObjectKind)
      );
    });

    // Add member row
    this.addPropBtn.addEventListener("click", () => this.addMemberRow());

    // Add implements entry
    this.addImplBtn.addEventListener("click", () => this.addImplEntry());

    // Create button
    this.createBtn.addEventListener("click", () => this.createObject());

    // Enter key in name field
    this.nameInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") this.createObject();
    });
  }

  private subscribeToStore(): void {
    store.subscribe((event) => {
      if (
        event.type === "ADD_OBJECT" ||
        event.type === "DELETE" ||
        event.type === "CLEAR"
      ) {
        this.renderObjectList();
        this.refreshSelects();
      }
      if (event.type === "SELECT") {
        this.renderObjectList();
      }
    });
  }

  // ── Kind ───────────────────────────────────────────────

  private setKind(kind: ObjectKind): void {
    this.currentKind = kind;

    this.kindPills.forEach((p) => {
      const pk = p.dataset.kind as ObjectKind;
      p.className = "kpill" + (pk === kind ? ` k-${kind}` : "");
    });

    // Role only for class
    this.roleField.style.display = kind === "class" ? "" : "none";

    // Implements only for class/abstract (not interface)
    this.implRow.style.display = kind === "interface" ? "none" : "";

    this.pendingImpls = [];
    this.refreshSelects();
  }

  // ── Selects ────────────────────────────────────────────

  private refreshSelects(): void {
    const curExtends = this.extendsSelect.value;
    this.extendsSelect.innerHTML = '<option value="">(none)</option>';

    const objects = store.getObjects();

    // Extends: same-tier options
    const extendsPool =
      this.currentKind === "interface"
        ? objects.filter((o) => o.kind === "interface")
        : objects.filter(
            (o) => o.kind === "class" || o.kind === "abstract"
          );

    extendsPool.forEach((o) => {
      const opt = document.createElement("option");
      opt.value = String(o.id);
      opt.textContent = o.name;
      this.extendsSelect.appendChild(opt);
    });

    if (curExtends) this.extendsSelect.value = curExtends;

    // Show/hide addImplBtn based on available interfaces
    const interfaces = objects.filter((o) => o.kind === "interface");
    this.addImplBtn.style.display = interfaces.length ? "" : "none";

    this.renderImplList();
  }

  // ── Implements list ────────────────────────────────────

  private addImplEntry(): void {
    const available = store
      .getObjects()
      .filter(
        (o) => o.kind === "interface" && !this.pendingImpls.includes(o.id)
      );
    if (!available.length) return;
    this.pendingImpls.push(available[0].id);
    this.renderImplList();
  }

  private renderImplList(): void {
    this.implList.innerHTML = "";
    const interfaces = store.getObjects().filter((o) => o.kind === "interface");

    this.pendingImpls.forEach((id, idx) => {
      const row = document.createElement("div");
      row.className = "impl-tag";

      const sel = document.createElement("select");
      interfaces.forEach((iface) => {
        const opt = document.createElement("option");
        opt.value = String(iface.id);
        opt.textContent = iface.name;
        if (iface.id === id) opt.selected = true;
        sel.appendChild(opt);
      });
      sel.addEventListener("change", () => {
        this.pendingImpls[idx] = parseInt(sel.value, 10);
        this.renderImplList();
      });

      const xBtn = document.createElement("button");
      xBtn.className = "xtag";
      xBtn.textContent = "×";
      xBtn.addEventListener("click", () => {
        this.pendingImpls.splice(idx, 1);
        this.renderImplList();
      });

      row.appendChild(sel);
      row.appendChild(xBtn);
      this.implList.appendChild(row);
    });
  }

  // ── Member rows ────────────────────────────────────────

  private addMemberRow(placeholder = "void Execute()"): void {
    const row = document.createElement("div");
    row.className = "prop-row";
    row.innerHTML = `
      <input type="text" placeholder="${placeholder}" autocomplete="off"/>
      <button class="xbtn">×</button>
    `;
    row.querySelector<HTMLButtonElement>(".xbtn")!.addEventListener("click", () => {
      if (this.propsArea.children.length > 1) row.remove();
    });
    this.propsArea.appendChild(row);
  }

  // ── Create object ──────────────────────────────────────

  private createObject(): void {
    const name = this.nameInput.value.trim();
    if (!name) {
      this.nameInput.focus();
      return;
    }

    const role = this.currentKind === "class"
      ? (this.roleSelect.value as ObjectRole)
      : "other";

    const members = Array.from(
      this.propsArea.querySelectorAll<HTMLInputElement>(".prop-row input")
    )
      .map((i) => i.value.trim())
      .filter(Boolean);

    const extendsId = parseInt(this.extendsSelect.value, 10) || null;
    const implementsIds = [...this.pendingImpls];

    // Placement
    const idx = store.getObjects().length;
    const cols = Math.max(1, Math.ceil(Math.sqrt(idx + 1)));
    const x = 60 + (idx % cols) * 260;
    const y = 60 + Math.floor(idx / cols) * 220;

    store.addObject({
      kind: this.currentKind,
      role,
      name,
      members,
      extendsId,
      implementsIds,
      x,
      y,
    });

    this.resetForm();
  }

  private resetForm(): void {
    this.nameInput.value = "";
    this.propsArea.innerHTML = "";
    this.addMemberRow("string Name { get; set; }");
    this.pendingImpls = [];
    this.extendsSelect.value = "";
    this.renderImplList();
  }

  // ── Object list ────────────────────────────────────────

  private renderObjectList(): void {
    this.objList.innerHTML = "";
    const objects = store.getObjects();
    const selectedId = store.getSelected();

    this.countLabel.textContent = `(${objects.length})`;

    objects.forEach((obj) => {
      const col = KIND_COLOR[obj.kind];
      const label =
        obj.kind === "class" ? obj.role || "class" : obj.kind;

      const item = document.createElement("div");
      item.className = "obj-item" + (obj.id === selectedId ? " sel" : "");
      item.dataset.id = String(obj.id);
      item.innerHTML = `
        <span class="dot" style="background:${col}"></span>
        <span class="oname">${obj.name}</span>
        <span class="okind">${label}</span>
        <button class="dbtn" title="Delete">×</button>
      `;

      item.addEventListener("click", (e) => {
        if ((e.target as HTMLElement).classList.contains("dbtn")) return;
        store.select(obj.id);
        this.canvasMgr.panToNode(obj.id);
      });

      item.querySelector<HTMLButtonElement>(".dbtn")!.addEventListener(
        "click",
        () => store.deleteObject(obj.id)
      );

      this.objList.appendChild(item);
    });
  }
}
