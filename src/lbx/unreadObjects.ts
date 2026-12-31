/** What a .lbx holds that the parser passes over without a word. */
import { XMLParser } from 'fast-xml-parser';
import JSZip from 'jszip';

/** The elements bil-lbx turns into objects. */
const READ = new Set(['text:text', 'draw:rect', 'draw:poly', 'image:image', 'barcode:barcode']);

type Element = Record<string, unknown>;

const childOf = (parent: unknown, name: string) => (parent as Element | undefined)?.[name];

function countIn(objects: unknown): number {
  if (typeof objects !== 'object' || objects === null) return 0;
  return Object.entries(objects)
    .filter(([name]) => !READ.has(name))
    .flatMap(([name, found]) => [found].flat().map((element) =>
      name === 'pt:group' ? Math.max(1, countAll(childOf(element, 'pt:objects'))) : 1))
    .reduce((sum, n) => sum + n, 0);
}

/** Every object in a group is passed over with it, whatever its kind. */
function countAll(objects: unknown): number {
  if (typeof objects !== 'object' || objects === null) return 0;
  const known = Object.entries(objects).filter(([name]) => READ.has(name)).flatMap(([, found]) => [found].flat());
  return known.length + countIn(objects);
}

/** How many objects in a label opening it leaves out: tables, and other kinds
 *  with no counterpart here, and all that P-touch has grouped. */
export async function countUnreadObjects(lbx: Uint8Array): Promise<number> {
  const xml = await (await JSZip.loadAsync(lbx)).file('label.xml')?.async('string');
  if (!xml) return 0;
  const parsed: unknown = new XMLParser({ ignoreAttributes: true }).parse(xml);
  const path = ['pt:document', 'pt:body', 'style:sheet', 'pt:objects'];
  return countIn(path.reduce(childOf, parsed));
}
