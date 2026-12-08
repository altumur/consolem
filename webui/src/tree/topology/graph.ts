export interface GraphServer {
  uid: string;
  name: string;
  offline: boolean;
}
export interface GraphNode {
  id: string;
  kind: "domain" | "cluster" | "server";
  name: string;
  offline: boolean;
}
export interface Graph {
  nodes: GraphNode[];
  edges: [from: string, to: string][];
}
/** Кластер записи не имеет: это начало имени сервера до «/». */
export const clusterOf = (name: string): string | null =>
  name.indexOf("/") > 0 ? name.slice(0, name.indexOf("/")) : null;
const shortName = (name: string) => (clusterOf(name) === null ? name : name.slice(name.indexOf("/") + 1));
const clusterId = (name: string) => `cluster:${name}`;

interface Input {
  domain: { uid: string; name: string; offline: boolean };
  servers: readonly GraphServer[];
  /** Кластер → ретранслятор, за которым он стоит */
  via: ReadonlyMap<string, string>;
  /** 1 — кластеры напрямую, 2 — их серверы и кластеры за ретрансляторами, 3 — все серверы */
  level: number;
  /** Кластеры, раскрытые щелчком */
  open: ReadonlySet<string>;
}
/** Граф домена: домен, кластеры, серверы. */
export function buildGraph({ domain, servers, via, level, open }: Input): Graph {
  const nodes = new Map<string, GraphNode>();
  const edges: Graph["edges"] = [];
  const add = (node: GraphNode, up: string | null) => {
    if (nodes.has(node.id)) return;
    nodes.set(node.id, node);
    if (up !== null) edges.push([up, node.id]);
  };
  add({ id: domain.uid, kind: "domain", name: domain.name, offline: domain.offline }, null);

  const clusters = [...new Set(servers.flatMap((s) => clusterOf(s.name) ?? []))];
  const many = clusters.length > 1;
  const viaOf = (cluster: string) => {
    const relay = via.get(cluster);
    return relay !== undefined && relay !== cluster && clusters.includes(relay) ? relay : null;
  };
  // Узел за ретранслятором висит на нём, сколько бы переходов ни было
  const addCluster = (name: string, way: readonly string[] = []) => {
    const relay = viaOf(name);
    const up = relay !== null && !way.includes(relay) ? relay : null;
    if (up !== null) addCluster(up, [...way, name]);
    add({ id: clusterId(name), kind: "cluster", name, offline: false }, up === null ? domain.uid : clusterId(up));
  };
  const addServer = ({ uid, name, offline }: GraphServer) => {
    const cluster = many ? clusterOf(name) : null;
    if (cluster !== null) addCluster(cluster);
    const up = cluster === null ? domain.uid : clusterId(cluster);
    add({ id: uid, kind: "server", name: shortName(name), offline }, up);
  };
  if (!many) {
    servers.forEach(addServer);
    return { nodes: [...nodes.values()], edges };
  }
  const direct = clusters.filter((c) => viaOf(c) === null);
  direct.forEach((c) => addCluster(c));
  for (const s of servers) {
    const cluster = clusterOf(s.name);
    const shown = cluster === null || direct.includes(cluster) ? level >= 2 : level >= 3;
    if (shown || (cluster !== null && open.has(clusterId(cluster)))) addServer(s);
  }
  if (level >= 2) clusters.forEach((c) => addCluster(c));
  return { nodes: [...nodes.values()], edges };
}

/** Уровень по умолчанию: сервер должен быть виден на своей схеме. */
export function defaultLevel(server: string | null, via: ReadonlyMap<string, string>): 1 | 2 | 3 {
  if (server === null) return 1;
  return via.has(clusterOf(server) ?? "") ? 3 : 2;
}

export interface Point {
  x: number;
  y: number;
}
const TICKS = 260;
/** Раскладка: узлы отталкиваются, связи стягивают. Одинаковый граф ложится одинаково. */
export function layOut({ nodes, edges }: Graph): Map<string, Point> {
  const at = nodes.map((_, i) => ({
    x: Math.cos(i * 2.4) * (20 + 6 * i),
    y: Math.sin(i * 2.4) * (20 + 6 * i),
    vx: 0,
    vy: 0,
  }));
  const index = new Map(nodes.map((n, i) => [n.id, i]));
  const links = edges.flatMap(([a, b]) => {
    const p = at[index.get(a) ?? -1];
    const q = at[index.get(b) ?? -1];
    return p && q ? [{ p, q }] : [];
  });
  const degree = new Map<unknown, number>();
  for (const { p, q } of links) for (const n of [p, q]) degree.set(n, (degree.get(n) ?? 0) + 1);
  let force = 1;
  for (let tick = 0; tick < TICKS; tick++, force *= 0.985) {
    at.forEach((p, i) => {
      for (const q of at.slice(i + 1)) {
        const dx = p.x - q.x;
        const dy = p.y - q.y;
        const far = Math.max(25, dx * dx + dy * dy);
        if (far > 90_000) continue;
        const push = (220 / far) * force;
        p.vx += dx * push;
        p.vy += dy * push;
        q.vx -= dx * push;
        q.vy -= dy * push;
      }
    });
    for (const { p, q } of links) {
      const dx = q.x - p.x;
      const dy = q.y - p.y;
      const length = Math.hypot(dx, dy) || 1;
      const pull = ((length - 34) * 0.07 * force) / length;
      // Узел со многими связями тяжелее: иначе сотни связей разом утащат его
      const share = (degree.get(q) ?? 0) / ((degree.get(p) ?? 0) + (degree.get(q) ?? 0));
      p.vx += dx * pull * share;
      p.vy += dy * pull * share;
      q.vx -= dx * pull * (1 - share);
      q.vy -= dy * pull * (1 - share);
    }
    for (const p of at) {
      p.vx = (p.vx - p.x * 0.004 * force) * 0.82;
      p.vy = (p.vy - p.y * 0.004 * force) * 0.82;
      p.x += p.vx;
      p.y += p.vy;
    }
  }
  return new Map(nodes.map((n, i) => [n.id, { x: at[i]?.x ?? 0, y: at[i]?.y ?? 0 }]));
}
