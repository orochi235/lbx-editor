/**
 * What holds the source tree in shape: directories that import one way, and
 * one place for each answer that used to have several.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';

const SRC = fileURLToPath(new URL('.', import.meta.url));

const sources = (readdirSync(SRC, { recursive: true }) as string[])
  .filter((file) => /\.tsx?$/.test(file) && !/\.test\.ts$|\.d\.ts$|^barcode\/test\//.test(file))
  .map((file) => ({ file, code: readFileSync(join(SRC, file), 'utf8') }));

/** The directory of `src/` a path is in, or the file itself at the top. */
const areaOf = (path: string) => path.split('/')[0]!.replace(/\.tsx?$/, '');

function importsByArea(): Map<string, Set<string>> {
  const graph = new Map<string, Set<string>>();
  for (const { file, code } of sources) {
    const from = areaOf(file);
    const to = graph.get(from) ?? new Set<string>();
    graph.set(from, to);
    for (const [, path] of code.matchAll(/(?:from|import) '((?:@\/|\.{1,2}\/)[^']+)'/g)) {
      const target = path!.startsWith('@/')
        ? path!.slice(2)
        : relative(SRC, join(SRC, dirname(file), path!));
      if (areaOf(target) !== from) to.add(areaOf(target));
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
    expect(loopIn(importsByArea())).toBeNull();
  });
});

/** A call only its home makes, and what everything else calls instead. */
const ONE_ANSWER: { call: RegExp; home: string[]; instead: string }[] = [
  {
    call: /\blocalStorage\.|=> localStorage\b/,
    home: ['document/useAutosave.ts'],
    instead: 'useEditorPrefs for a setting, or readLocal and writeLocal from @weasel-js/storage',
  },
  { call: /\batob\(/, home: ['images/imageUtils.ts'], instead: 'base64ToBytes' },
  { call: /\bgetImageDimensions\(/, home: ['images/imageUtils.ts', 'images/readImageFile.ts'], instead: 'readImageFile' },
  { call: /\bPrinters\./, home: ['printhead/tapeMedia.ts'], instead: 'mediaFor or PRINT_DPI' },
  { call: /\bencodeBarcode\(/, home: ['barcode/encode.ts', 'document/barcodeSymbol.ts'], instead: 'barcodeSymbolOf' },
  { call: /\bmoduleFitness\(/, home: ['barcode/scannability.ts', 'checks/barcodePrintability.ts'], instead: 'barcodePrintabilityAt' },
];

describe('questions with one answer', () => {
  it.each(ONE_ANSWER)('$call is only in $home; elsewhere use $instead', ({ call, home }) => {
    const found = sources.filter(({ code }) => call.test(code)).map(({ file }) => file);
    expect(found.sort()).toEqual([...home].sort());
  });
});
