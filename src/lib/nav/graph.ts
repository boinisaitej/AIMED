// Client-side indoor navigation graph for the demo hospital. Mirrors the
// Supabase nav_nodes / nav_edges schema (migration 20) so swapping to live data
// is a drop-in. Provides Dijkstra shortest-path + turn-by-turn instructions.

export type NavKind =
  | "entrance" | "reception" | "billing" | "pharmacy" | "lab" | "mri"
  | "lift" | "emergency" | "washroom" | "atm" | "cafeteria"
  | "department" | "radiology";

export type NavNode = {
  id: string;
  label: string;
  kind: NavKind;
  floor: number;
  keywords: string[];
  amenity?: boolean; // surfaced in "nearest amenity" search
};

type Edge = { a: string; b: string; distance: number; lift?: boolean };

export const NAV_NODES: NavNode[] = [
  // Ground floor (0)
  { id: "entrance", label: "Main Entrance", kind: "entrance", floor: 0, keywords: ["entrance", "gate", "in", "exit"] },
  { id: "reception", label: "Reception A", kind: "reception", floor: 0, keywords: ["reception", "front desk", "help", "check in"] },
  { id: "billing", label: "Billing", kind: "billing", floor: 0, keywords: ["billing", "payment", "cash", "counter"] },
  { id: "pharmacy", label: "Pharmacy", kind: "pharmacy", floor: 0, keywords: ["pharmacy", "medicine", "chemist", "medical store"] },
  { id: "lab_g", label: "Blood Lab", kind: "lab", floor: 0, keywords: ["lab", "blood", "sample", "pathology"] },
  { id: "mri", label: "MRI", kind: "mri", floor: 0, keywords: ["mri", "scan", "imaging"] },
  { id: "emergency", label: "Emergency", kind: "emergency", floor: 0, keywords: ["emergency", "casualty", "er", "ambulance"] },
  { id: "lift_g", label: "Lift A (Ground)", kind: "lift", floor: 0, keywords: ["lift", "elevator"] },
  { id: "washroom_g", label: "Washroom (Ground)", kind: "washroom", floor: 0, keywords: ["washroom", "toilet", "restroom"], amenity: true },
  { id: "atm", label: "ATM", kind: "atm", floor: 0, keywords: ["atm", "cash", "bank"], amenity: true },
  { id: "cafeteria", label: "Cafeteria", kind: "cafeteria", floor: 0, keywords: ["cafeteria", "canteen", "food", "coffee"], amenity: true },
  // First floor (1)
  { id: "lift_1", label: "Lift A (Floor 1)", kind: "lift", floor: 1, keywords: ["lift", "elevator"] },
  { id: "cardio", label: "Cardiology OPD", kind: "department", floor: 1, keywords: ["cardiology", "heart", "opd", "doctor"] },
  { id: "radiology", label: "Radiology", kind: "radiology", floor: 1, keywords: ["radiology", "ct", "x-ray", "ultrasound"] },
  { id: "lab_1", label: "Lab 1", kind: "lab", floor: 1, keywords: ["lab", "test"] },
  { id: "washroom_1", label: "Washroom (Floor 1)", kind: "washroom", floor: 1, keywords: ["washroom", "toilet", "restroom"], amenity: true },
];

const EDGES: Edge[] = [
  { a: "entrance", b: "reception", distance: 10 },
  { a: "reception", b: "billing", distance: 8 },
  { a: "billing", b: "pharmacy", distance: 8 },
  { a: "pharmacy", b: "lab_g", distance: 8 },
  { a: "lab_g", b: "mri", distance: 8 },
  { a: "reception", b: "emergency", distance: 12 },
  { a: "reception", b: "lift_g", distance: 10 },
  { a: "reception", b: "atm", distance: 6 },
  { a: "reception", b: "cafeteria", distance: 14 },
  { a: "billing", b: "washroom_g", distance: 5 },
  { a: "lift_g", b: "lift_1", distance: 5, lift: true },
  { a: "lift_1", b: "cardio", distance: 10 },
  { a: "lift_1", b: "radiology", distance: 12 },
  { a: "cardio", b: "lab_1", distance: 8 },
  { a: "cardio", b: "washroom_1", distance: 5 },
];

const nodeById = (id: string) => NAV_NODES.find((n) => n.id === id)!;

type Adj = Record<string, { to: string; distance: number; lift?: boolean }[]>;
const adjacency: Adj = (() => {
  const a: Adj = {};
  for (const n of NAV_NODES) a[n.id] = [];
  for (const e of EDGES) {
    a[e.a].push({ to: e.b, distance: e.distance, lift: e.lift });
    a[e.b].push({ to: e.a, distance: e.distance, lift: e.lift });
  }
  return a;
})();

export type RouteStep = { text: string; kind: NavKind | "arrive" | "start" };
export type Route = { path: string[]; steps: RouteStep[]; distance: number; etaSeconds: number };

// Dijkstra shortest path by distance.
export function route(fromId: string, toId: string): Route | null {
  if (fromId === toId) {
    const n = nodeById(toId);
    return { path: [toId], steps: [{ text: `You are already at ${n.label}.`, kind: "arrive" }], distance: 0, etaSeconds: 0 };
  }
  const dist: Record<string, number> = {};
  const prev: Record<string, string | null> = {};
  const visited = new Set<string>();
  for (const n of NAV_NODES) { dist[n.id] = Infinity; prev[n.id] = null; }
  dist[fromId] = 0;

  while (visited.size < NAV_NODES.length) {
    let u: string | null = null;
    let best = Infinity;
    for (const n of NAV_NODES) if (!visited.has(n.id) && dist[n.id] < best) { best = dist[n.id]; u = n.id; }
    if (u === null) break;
    if (u === toId) break;
    visited.add(u);
    for (const e of adjacency[u]) {
      const nd = dist[u] + e.distance;
      if (nd < dist[e.to]) { dist[e.to] = nd; prev[e.to] = u; }
    }
  }
  if (dist[toId] === Infinity) return null;

  // Reconstruct path
  const path: string[] = [];
  let cur: string | null = toId;
  while (cur) { path.unshift(cur); cur = prev[cur]; }

  // Build instructions
  const steps: RouteStep[] = [{ text: `Start at ${nodeById(path[0]).label}.`, kind: "start" }];
  for (let i = 0; i < path.length - 1; i++) {
    const from = nodeById(path[i]);
    const to = nodeById(path[i + 1]);
    const edge = adjacency[from.id].find((e) => e.to === to.id);
    if (edge?.lift) {
      steps.push({ text: `Take Lift A to Floor ${to.floor}.`, kind: "lift" });
    } else {
      steps.push({ text: `Walk to ${to.label} (${edge?.distance ?? 0} m).`, kind: to.kind });
    }
  }
  steps.push({ text: `You have arrived at ${nodeById(toId).label}.`, kind: "arrive" });

  return { path, steps, distance: dist[toId], etaSeconds: Math.round((dist[toId] / 1.2)) };
}

// Resolve a free-text query ("where is the MRI", "toilet") to a destination node.
export function resolveDestination(query: string): NavNode | null {
  const q = query.trim().toLowerCase();
  if (!q) return null;
  const exact = NAV_NODES.find((n) => n.label.toLowerCase() === q);
  if (exact) return exact;
  return (
    NAV_NODES.find((n) => n.label.toLowerCase().includes(q)) ??
    NAV_NODES.find((n) => n.keywords.some((k) => q.includes(k) || k.includes(q))) ??
    null
  );
}

// Nearest amenity of a kind from a given node (by route distance).
export function nearestAmenity(fromId: string, kind: NavKind): { node: NavNode; route: Route } | null {
  const candidates = NAV_NODES.filter((n) => n.kind === kind);
  let best: { node: NavNode; route: Route } | null = null;
  for (const c of candidates) {
    const r = route(fromId, c.id);
    if (r && (!best || r.distance < best.route.distance)) best = { node: c, route: r };
  }
  return best;
}
