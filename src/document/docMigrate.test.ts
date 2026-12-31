import { describe, it, expect } from 'vitest';
import { migratePersistedScene } from './docMigrate';

const barcode = (over: Record<string, unknown> = {}) => ({
  id: 'n1',
  data: { kind: 'barcode', protocol: 'CODE128', data: 'SHELF-42', ...over },
});

describe('migratePersistedScene', () => {
  it('turns the opaque background on for a barcode saved before the field existed', () => {
    // The failure this prevents: the restored barcode draws no background, so
    // whatever is under it prints into its spaces and it stops scanning.
    const state = { nodes: [barcode()] };

    migratePersistedScene(state);

    expect(state.nodes[0]!.data).toMatchObject({ opaqueBackground: true });
  });

  it('leaves an explicit off alone', () => {
    // Only absence means "predates the field" — false is a real choice.
    const state = { nodes: [barcode({ opaqueBackground: false })] };

    migratePersistedScene(state);

    expect(state.nodes[0]!.data).toMatchObject({ opaqueBackground: false });
  });

  it('leaves an explicit on alone', () => {
    const state = { nodes: [barcode({ opaqueBackground: true })] };

    migratePersistedScene(state);

    expect(state.nodes[0]!.data).toMatchObject({ opaqueBackground: true });
  });

  it('ignores every other kind of node', () => {
    const state = {
      nodes: [
        { id: 'a', data: { kind: 'text', text: 'Shelf A' } },
        { id: 'b', data: { kind: 'image', src: '' } },
        { id: 'c', data: { kind: 'rect' } },
      ],
    };

    migratePersistedScene(state);

    for (const node of state.nodes) {
      expect(node.data).not.toHaveProperty('opaqueBackground');
    }
  });

  it('survives a state with no nodes at all', () => {
    expect(() => migratePersistedScene({})).not.toThrow();
    expect(() => migratePersistedScene({ nodes: [] })).not.toThrow();
  });
});

describe('groups in a saved document', () => {
  const at = (x: number, y: number) => ({ x, y, width: 10, height: 10 });
  const where = (state: { nodes: readonly { id: string; pose: { x: number; y: number }; parent?: string }[] }) =>
    state.nodes.map((n) => [n.id, n.pose.x, n.pose.y, n.parent]);

  it('comes apart where its children stood, in stacking order', () => {
    const state = {
      version: 3,
      nodes: [
        { id: 'under', kind: 'mark', pose: at(1, 1) },
        { id: 'group', kind: 'group', pose: at(100, 50) },
        { id: 'over', kind: 'mark', pose: at(2, 2) },
        { id: 'a', kind: 'mark', parent: 'group', pose: at(5, 6) },
        { id: 'inner', kind: 'group', parent: 'group', pose: at(20, 0) },
        { id: 'b', kind: 'mark', parent: 'inner', pose: at(1, 1) },
      ],
    };
    expect(where(migratePersistedScene(state))).toEqual([
      ['under', 1, 1, undefined], ['a', 105, 56, undefined], ['b', 121, 51, undefined], ['over', 2, 2, undefined],
    ]);
  });

  it.each([1, 2])('reads version %i, whose children are placed on the label', (version) => {
    const state = {
      version,
      nodes: [
        { id: 'group', kind: 'container', pose: at(100, 50) },
        { id: 'a', kind: 'leaf', parent: 'group', pose: at(105, 56) },
      ],
    };
    expect(where(migratePersistedScene(state))).toEqual([['a', 105, 56, undefined]]);
  });
});

it('restores a negative size as the box it covers', () => {
  const state = { nodes: [{ id: 'a', data: { kind: 'line', descending: true }, pose: { x: 40, y: 20, width: 60, height: -10 } }] };
  expect(migratePersistedScene(state).nodes[0]).toEqual(
    { id: 'a', data: { kind: 'line', descending: false }, pose: { x: 40, y: 10, width: 60, height: 10 } },
  );
});
