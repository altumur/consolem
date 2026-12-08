interface GraphServer {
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
export const shortName = (name: string) => (clusterOf(name) === null ? name : name.slice(name.indexOf("/") + 1));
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
