/**
 * Generate probe `.lbx` files to round-trip through P-touch Editor.
 *
 * Every geometry claim this app makes about `.lbx` was measured in one
 * direction only — reading files P-touch wrote. The write direction is
 * inferred by inverting that measurement, and inference is not evidence:
 * `lbxExport.ts` says so out loud about the barcode brush ("P-touch may or may
 * not honor a brush on a barcode — unverified"), and the same gap sits under
 * the 2D box conversion, the per-symbology module-size attributes, and the
 * PDF417 row/column pin.
 *
 * Each probe isolates one such claim in its own file, so a file P-touch
 * refuses to open takes only its own question down with it. Symbols are sized
 * so one module is a round number of points, and a hairline frame is drawn a
 * fixed 5pt outside the pose we believe the ink occupies — P-touch draws a
 * rect from its own box with no convention in between, which makes it the
 * ruler the barcode is read against. Everything is placed inside the 24mm
 * tape's printable band, so a symbol that overhangs after the round-trip means
 * P-touch moved it.
 *
 * Run: npx vite-node scripts/makePteProbes.ts
 * Files land in `pte-probes/` alongside a README of expected values.
 *
 * Rerunning this rewrites all eight files whether or not anything changed:
 * a `.lbx` is a ZIP and jszip stamps the current time into every entry, so
 * identical labels differ in bytes. Compare `unzip -p f.lbx label.xml` before
 * believing a diff, and `git checkout -- pte-probes` when it is only the clock.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { buildLbx } from 'bil-lbx';
import { sceneToLbxConfig } from '../src/lbx/lbxExport';
import { importLbx } from '../src/lbx/lbxImport';
import type { LabelPose } from '../src/document/label';
import { round, TAPE } from './pteProbes/nodes';
import { readmeFor } from './pteProbes/readme';
import { qrGeometry } from './pteProbes/probes/qrGeometry';
import { dataMatrixGeometry } from './pteProbes/probes/dataMatrixGeometry';
import { pdf417Shape } from './pteProbes/probes/pdf417Shape';
import { linearGeometry } from './pteProbes/probes/linearGeometry';
import { barcodeBrush } from './pteProbes/probes/barcodeBrush';
import { autoLength } from './pteProbes/probes/autoLength';
import { rssDataBar } from './pteProbes/probes/rssDataBar';
import { maxiCode } from './pteProbes/probes/maxiCode';

const OUT = new URL('../pte-probes/', import.meta.url);

const probes = [
  qrGeometry(),
  dataMatrixGeometry(),
  pdf417Shape(),
  linearGeometry(),
  barcodeBrush(),
  autoLength(),
  rssDataBar(),
  maxiCode(),
];

await mkdir(OUT, { recursive: true });

let selfCheckFailures = 0;
const orderLost: string[] = [];

for (const probe of probes) {
  const config = sceneToLbxConfig(probe.nodes, TAPE, probe.autoLength ?? false, probe.length, []);
  const bytes = await buildLbx(config);
  const path = new URL(probe.file, OUT);
  await writeFile(path, bytes);

  console.log(`${probe.file}  ${bytes.length} bytes, ${probe.nodes.length} objects, ${round(probe.length)}pt long`);
  for (const e of probe.expect) console.log(`    ${e}`);

  // Read each file back through the app's own importer before P-touch ever
  // sees it. A probe that does not survive our own round-trip would answer a
  // question about us while looking like an answer about P-touch, so the
  // failure has to surface here rather than after the measurement.
  //
  // Matched as a set rather than pairwise by index, because bil-lbx's parser
  // returns objects grouped by type rather than in document order — a real
  // problem for z-order, and a separate one from whether a probe is placed
  // where it says it is.
  const buf = await readFile(path);
  const reimported = await importLbx(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer);
  const key = (n: { data: { kind: string }; pose: LabelPose }) =>
    `${n.data.kind} ${round(n.pose.x)},${round(n.pose.y)} ${round(n.pose.width)}x${round(n.pose.height)}`;
  const seen = new Set(reimported.nodes.map(key));
  for (const before of probe.nodes) {
    if (!seen.has(key(before))) {
      console.log(`    !! no object came back at ${key(before)}`);
      selfCheckFailures++;
    }
  }
  if (Math.abs(reimported.labelLength - probe.length) > 0.001) {
    console.log(`    !! label length ${round(probe.length)} -> ${round(reimported.labelLength)} on reimport`);
    selfCheckFailures++;
  }
  const orderKept = probe.nodes.every((n, i) => reimported.nodes[i] && key(reimported.nodes[i]!) === key(n));
  if (!orderKept) orderLost.push(probe.file);
}

await writeFile(new URL('README.md', OUT), readmeFor(probes));
console.log(`\nwrote ${probes.length} probes + README.md to pte-probes/`);
console.log(
  selfCheckFailures === 0
    ? 'self-check: every object round-trips through our own import unchanged'
    : `self-check: ${selfCheckFailures} discrepancies above — fix these before measuring against P-touch`,
);
if (orderLost.length > 0) {
  console.log(
    `note: document order was not preserved reimporting ${orderLost.join(', ')} — ` +
      "bil-lbx's parser returns objects grouped by type, so z-order is lost on import. " +
      'Does not affect the files themselves; the XML is written in the order given here.',
  );
}
