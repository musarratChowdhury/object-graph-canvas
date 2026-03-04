// ─────────────────────────────────────────────────────────
//  store.ts  –  central application state (observer pattern)
// ─────────────────────────────────────────────────────────

import {
  AppState,
  AppEvent,
  ObjectNode,
  Connection,
  ConnectionType,
} from "./types";

type Listener = (event: AppEvent) => void;

class Store {
  private state: AppState = {
    objects: [],
    connections: [],
    selectedId: null,
    nextId: 1,
    nextCid: 1,
  };

  private listeners: Listener[] = [];

  // ── Subscriptions ──────────────────────────────────────
  subscribe(fn: Listener): () => void {
    this.listeners.push(fn);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== fn);
    };
  }

  private emit(event: AppEvent): void {
    this.listeners.forEach((fn) => fn(event));
  }

  // ── Getters ────────────────────────────────────────────
  getState(): Readonly<AppState> {
    return this.state;
  }

  getObject(id: number): ObjectNode | undefined {
    return this.state.objects.find((o) => o.id === id);
  }

  getConnections(): Connection[] {
    return this.state.connections;
  }

  getObjects(): ObjectNode[] {
    return this.state.objects;
  }

  getSelected(): number | null {
    return this.state.selectedId;
  }

  // ── Mutations ──────────────────────────────────────────
  addObject(node: Omit<ObjectNode, "id">): ObjectNode {
    const obj: ObjectNode = { ...node, id: this.state.nextId++ };
    this.state.objects.push(obj);

    // auto-wire extends
    if (obj.extendsId !== null) {
      this.addConnection(obj.id, obj.extendsId, "extends");
    }
    // auto-wire implements
    obj.implementsIds.forEach((iid) =>
      this.addConnection(obj.id, iid, "implements")
    );

    this.emit({ type: "ADD_OBJECT", node: obj });
    return obj;
  }

  addConnection(
    from: number,
    to: number,
    type: ConnectionType
  ): Connection | null {
    const dupe = this.state.connections.find(
      (c) => c.from === from && c.to === to && c.type === type
    );
    if (dupe) return null;
    const conn: Connection = {
      id: this.state.nextCid++,
      from,
      to,
      type,
    };
    this.state.connections.push(conn);
    this.emit({ type: "ADD_CONNECTION", conn });
    return conn;
  }

  deleteObject(id: number): void {
    this.state.objects = this.state.objects.filter((o) => o.id !== id);
    this.state.connections = this.state.connections.filter(
      (c) => c.from !== id && c.to !== id
    );
    if (this.state.selectedId === id) this.state.selectedId = null;
    this.emit({ type: "DELETE", id });
  }

  select(id: number | null): void {
    if (this.state.selectedId === id) return;
    this.state.selectedId = id;
    this.emit({ type: "SELECT", id });
  }

  clear(): void {
    this.state.objects = [];
    this.state.connections = [];
    this.state.selectedId = null;
    this.emit({ type: "CLEAR" });
  }

  // ── Seed data ──────────────────────────────────────────
  seed(): void {
    // Interfaces
    this.addObject({
      kind: "interface",
      role: "other",
      name: "IRepository<T>",
      members: [
        "Task<T> GetById(int id)",
        "Task<IEnumerable<T>> GetAll()",
        "Task Add(T entity)",
        "Task Delete(int id)",
      ],
      extendsId: null,
      implementsIds: [],
      x: 60,
      y: 60,
    });
    this.addObject({
      kind: "interface",
      role: "other",
      name: "IUserService",
      members: [
        "Task<User> CreateUser(CreateUserDto dto)",
        "Task<User> GetUser(int id)",
        "Task DeleteUser(int id)",
      ],
      extendsId: null,
      implementsIds: [],
      x: 60,
      y: 330,
    });

    // Abstract
    this.addObject({
      kind: "abstract",
      role: "other",
      name: "BaseEntity",
      members: ["int Id", "DateTime CreatedAt", "DateTime? UpdatedAt"],
      extendsId: null,
      implementsIds: [],
      x: 355,
      y: 60,
    });

    // Models
    this.addObject({
      kind: "class",
      role: "model",
      name: "User",
      members: [
        "string Name",
        "string Email",
        "string PasswordHash",
        "List<Order> Orders",
      ],
      extendsId: 3,      // extends BaseEntity (id=3)
      implementsIds: [],
      x: 650,
      y: 60,
    });

    // Repository
    this.addObject({
      kind: "class",
      role: "repository",
      name: "UserRepository",
      members: [
        "AppDbContext _db",
        "Task<User> GetById(int id)",
        "Task Add(User u)",
      ],
      extendsId: null,
      implementsIds: [1],  // implements IRepository<T> (id=1)
      x: 355,
      y: 330,
    });

    // Service
    this.addObject({
      kind: "class",
      role: "service",
      name: "UserService",
      members: [
        "IRepository<User> _repo",
        "Task<User> CreateUser(dto)",
        "Task<User> GetUser(int id)",
      ],
      extendsId: null,
      implementsIds: [2],  // implements IUserService (id=2)
      x: 650,
      y: 330,
    });

    // Controller
    this.addObject({
      kind: "class",
      role: "controller",
      name: "UsersController",
      members: [
        "IUserService _svc",
        "[HttpGet] GetUser(int id)",
        "[HttpPost] CreateUser(dto)",
        "[HttpDelete] Delete(int id)",
      ],
      extendsId: null,
      implementsIds: [],
      x: 940,
      y: 200,
    });

    // DTO
    this.addObject({
      kind: "class",
      role: "dto",
      name: "CreateUserDto",
      members: ["string Name", "string Email", "string Password"],
      extendsId: null,
      implementsIds: [],
      x: 940,
      y: 440,
    });

    // Manual associations
    this.addConnection(6, 5, "assoc");  // UserService -> UserRepository
    this.addConnection(7, 6, "assoc");  // Controller -> UserService
    this.addConnection(6, 8, "assoc");  // UserService uses CreateUserDto
  }
}

// singleton export
export const store = new Store();
