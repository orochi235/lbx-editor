/**
 * Bringing an autosaved document forward when node data gains a field.
 *
 * The scene is persisted as raw JSON and restored through weasel's
 * `loadState`, which stores `data` verbatim — no factory, no defaulting. So a
 * required field added to `LabelNodeData` is enforced at every *construction*
 * site by the compiler and at none of the *restore* path: a document autosaved
 * before the field existed comes back with it `undefined`, and TypeScript
 * cannot see it because the JSON was never typed.
 *
 * That silence is why this exists rather than a `?? default` at each read.
 * Defaulting where the value is used spreads one decision across every
 * consumer and quietly makes the field optional again; doing it here keeps the
 * type honest and puts the compatibility decision in one place.
 */
import type { LabelNodeData, LabelPose } from './label';
import { coveredBox } from './usePositiveBoxes';

interface PersistedNode {
  id?: string;
  kind?: string;
  parent?: string;
  pose?: unknown;
  data?: unknown;
}

/** The shape `scene.loadState` takes, as far as this needs to know it. */
interface PersistedScene {
  version?: number;
  nodes?: readonly PersistedNode[];
}

const isGroup = (node: PersistedNode) => node.kind === 'group' || node.kind === 'container';

/**
 * The nodes with every group taken apart, its children where they stood.
 *
 * Ctrl+G once made groups, which nothing here can draw a control for or write
 * to .lbx. Version 3 keeps a child's pose relative to its group; earlier
 * versions keep it on the label.
 */
function ungroup(nodes: readonly PersistedNode[], version: number): PersistedNode[] {
  if (!nodes.some(isGroup)) return [...nodes];
  const childrenOf = new Map<string | undefined, PersistedNode[]>();
  for (const node of nodes) childrenOf.set(node.parent, [...(childrenOf.get(node.parent) ?? []), node]);
  const local = version >= 3;
  const flatten = (node: PersistedNode, dx: number, dy: number): PersistedNode[] => {
    const pose = node.pose as { x: number; y: number };
    const x = pose.x + dx;
    const y = pose.y + dy;
    if (isGroup(node)) {
      return (childrenOf.get(node.id) ?? []).flatMap((child) => flatten(child, local ? x : 0, local ? y : 0));
    }
    const { parent: _, ...root } = node;
    return [{ ...root, pose: { ...pose, x, y } }];
  };
  return (childrenOf.get(undefined) ?? []).flatMap((node) => flatten(node, 0, 0));
}

/**
 * Fill in fields added after a document may have been saved, and take apart
 * the groups it may hold. A negative size, which a drag once left, becomes the
 * box it covers.
 *
 * Mutates and returns `state` — it has just come out of `JSON.parse` and has
 * no other owner.
 *
 * `opaqueBackground` (added 2026-07-28): absent means the document predates
 * the field, and the default is on. Matches the `.lbx` import rule for the
 * same reason — a barcode that comes back opaque still scans, where one that
 * comes back transparent prints artwork through its own spaces.
 */
export function migratePersistedScene<T extends PersistedScene>(state: T): T {
  if (state.nodes) state.nodes = ungroup(state.nodes, state.version ?? 3);
  for (const node of state.nodes ?? []) {
    if (node.pose && node.data) {
      Object.assign(node, coveredBox(node as { pose: LabelPose; data: LabelNodeData }));
    }
    const data = node.data as Partial<LabelNodeData> | undefined;
    if (data?.kind !== 'barcode') continue;
    if (data.opaqueBackground === undefined) data.opaqueBackground = true;
  }
  return state;
}
