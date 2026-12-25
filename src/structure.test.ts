/**
 * What holds the source tree in shape: directories that import one way, and
 * one place for each answer that used to have several.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseSync } from 'vite';
import { describe, it, expect } from 'vitest';

const SRC = fileURLToPath(new URL('.', import.meta.url));

interface Source {
  file: string;
  /** Every module it names: imported, re-exported, loaded late, or read for a type. */
  imports: string[];
  /** Every identifier in its code, so a comment or a string never counts. */
  names: Set<string>;
}

/** What an import's path parses as. */
interface PathNode {
  type?: string;
  value?: unknown;
  quasis?: { value: { raw: string } }[];
}

function sourceOf(file: string, code: string): Source {
  const { program, errors } = parseSync(file, code);
  if (errors.length > 0) throw new Error(`${file}: ${errors[0]!.message}`);
  const source: Source = { file, imports: [], names: new Set() };
  const visit = (value: unknown) => {
    if (Array.isArray(value)) return value.forEach(visit);
    if (typeof value !== 'object' || value === null) return;
    const node = value as { type?: string; name?: unknown; source?: PathNode | null };
    if (node.type === 'Identifier') source.names.add(String(node.name));
    if (node.source?.type === 'Literal') source.imports.push(String(node.source.value));
    if (node.source?.type === 'TemplateLiteral') source.imports.push(node.source.quasis![0]!.value.raw);
    Object.values(node).forEach(visit);
  };
  visit(program);
  return source;
}

const sources = (readdirSync(SRC, { recursive: true }) as string[])
  .filter((file) => /\.[cm]?tsx?$/.test(file) && !/\.test\.tsx?$|\.d\.ts$|(^|\/)test\//.test(file))
  .map((file) => sourceOf(file, readFileSync(join(SRC, file), 'utf8')));

/** The directory of `src/` a path is in, or the file itself at the top. */
const areaOf = (path: string) => path.split('/')[0]!.replace(/\.[cm]?tsx?$/, '');

/** Where in `src/` an import leads, or null for a package. */
function targetOf(file: string, path: string): string | null {
  if (path.startsWith('@/')) return path.slice(2);
  return path.startsWith('.') ? relative(SRC, join(SRC, dirname(file), path)) : null;
}

function importsByArea(all: Source[]): Map<string, Set<string>> {
  const graph = new Map<string, Set<string>>();
  for (const { file, imports } of all) {
    const from = areaOf(file);
    const to = graph.get(from) ?? new Set<string>();
    graph.set(from, to);
    for (const path of imports) {
      const target = targetOf(file, path);
      if (target !== null && areaOf(target) !== from) to.add(areaOf(target));
    }
  }
  return graph;
}

/** One loop of areas that import each other, or null when there is none. */
function loopIn(graph: Map<string, Set<string>>): string[] | null {
  const cleared = new Set<string>();
  const visit = (area: string, path: string[]): string[] | null => {
    if (path.includes(area)) return [...path.slice(path.indexOf(area)), area];
    if (cleared.has(area)) return null;
    for (const next of graph.get(area) ?? []) {
      const loop = visit(next, [...path, area]);
      if (loop) return loop;
    }
    cleared.add(area);
    return null;
  };
  for (const area of graph.keys()) {
    const loop = visit(area, []);
    if (loop) return loop;
  }
  return null;
}

describe('src/ directories', () => {
  it('import each other one way', () => {
    expect(loopIn(importsByArea(sources))).toBeNull();
  });

  it('reach each other through @/', () => {
    const outside = sources.flatMap(({ file, imports }) => imports
      .filter((path) => {
        const target = targetOf(file, path);
        return path.startsWith('.') && target!.includes('/') && areaOf(target!) !== areaOf(file);
      })
      .map((path) => `${file} imports ${path}`));
    expect(outside).toEqual([]);
  });

  it.each([
    "import { App } from '@/app/App';",
    "import type { App } from '../app/App';",
    'export { App } from "@/app/App";',
    "export * from\n  '@/app/App';",
    "const load = () => import('@/app/App');",
    'const load = () => import(`@/app/App`);',
    "type A = typeof import('@/app/App');",
  ])('see the loop in %j', (code) => {
    const app = sourceOf('app/App.tsx', "import '@/document/label';");
    const planted = sourceOf('document/planted.ts', code);
    expect(loopIn(importsByArea([app, planted]))).toEqual(['app', 'document', 'app']);
  });
});

/** A name only its homes use, and what everything else calls instead. */
const ONE_ANSWER: { name: string; home: string[]; instead: string }[] = [
  {
    name: 'localStorage',
    home: ['document/useAutosave.ts'],
    instead: 'useEditorPrefs for a setting, or readLocal and writeLocal from @weasel-js/storage',
  },
  { name: 'localStorageAdapter', home: ['prefs/prefsStorage.ts'], instead: 'useEditorPrefs' },
  { name: 'atob', home: ['images/imageUtils.ts'], instead: 'base64ToBytes' },
  { name: 'getImageDimensions', home: ['images/imageUtils.ts', 'images/readImageFile.ts'], instead: 'readImageFile' },
  { name: 'Printers', home: ['printhead/tapeMedia.ts'], instead: 'mediaFor or PRINT_DPI' },
  {
    name: 'encodeBarcode',
    home: ['barcode/encode.ts', 'barcode/index.ts', 'document/barcodeSymbol.ts'],
    instead: 'barcodeSymbolOf',
  },
  {
    name: 'moduleFitness',
    home: ['barcode/index.ts', 'barcode/scannability.ts', 'checks/barcodePrintability.ts'],
    instead: 'barcodePrintabilityAt',
  },
];

describe('questions with one answer', () => {
  it.each(ONE_ANSWER)('$name is only in $home; elsewhere use $instead', ({ name, home }) => {
    const found = sources.filter(({ names }) => names.has(name)).map(({ file }) => file);
    expect(found.sort()).toEqual([...home].sort());
  });

  it('counts code, not comments or strings', () => {
    const { names } = sourceOf('a.ts', '/** Kept in localStorage. */ const s = "atob"; import { Printers as P } from "obwat";');
    expect([...names].sort()).toEqual(['P', 'Printers', 's']);
  });
});
