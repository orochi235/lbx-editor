/** How a label's text is set, and where on the label it lands. */
import { useMemo, useSyncExternalStore } from 'react';
import { glyphGeneration, subscribeGlyphReady } from '@weasel-js/font';
import { textLineBoxes, type TextStyle } from '@weasel-js/text';
import type { LabelNodeData, LabelPose, LabelTextData } from '@/document/label';
import { substituteFontFamily, toWeaselAlign, toWeaselVerticalAlign } from './fonts';

export function labelTextStyle(data: LabelTextData): TextStyle {
  return {
    fontFamily: substituteFontFamily(data.fontFamily),
    fontSize: data.fontSize,
    fontWeight: data.fontWeight,
    fontStyle: data.italic ? 'italic' : 'normal',
    align: toWeaselAlign(data.horizontalAlignment),
  };
}

/** The box a text's letters cover, less the leading around each line. A word
 *  wider than the text's own box runs out of it, and lines can outgrow it.
 *  Null while there is nothing to cover, or no font loaded to measure with. */
export function textInkBox(data: LabelTextData, pose: LabelPose): LabelPose | null {
  const lines = textLineBoxes({
    ...pose,
    text: data.text,
    style: { ...labelTextStyle(data), wrap: true },
    verticalAlign: toWeaselVerticalAlign(data.verticalAlignment),
  });
  if (lines.length === 0) return null;
  const x = Math.min(...lines.map((line) => line.x));
  const leading = (lines[0]!.height - data.fontSize) / 2;
  const y = lines[0]!.y + leading;
  const last = lines.at(-1)!;
  return {
    x,
    y,
    width: Math.max(...lines.map((line) => line.x + line.width)) - x,
    height: last.y + last.height - leading - y,
  };
}

/** The box a label's length has to take in: the object's own, and any text
 *  that runs past it. */
export function occupiedBox(data: LabelNodeData, pose: LabelPose): LabelPose {
  const ink = data.kind === 'text' ? textInkBox(data, pose) : null;
  if (!ink) return pose;
  const x = Math.min(pose.x, ink.x);
  return { ...pose, x, width: Math.max(pose.x + pose.width, ink.x + ink.width) - x };
}

/** Changes when text would measure differently, as when its font loads. */
export function useFontVersion(): number {
  return useSyncExternalStore(subscribeGlyphReady, glyphGeneration);
}

/** `occupiedBox`, as a new function whenever its answers may have changed. */
export function useOccupiedBox(): typeof occupiedBox {
  const version = useFontVersion();
  // eslint-disable-next-line react-hooks/exhaustive-deps -- fonts are mutable; the version is their change signal.
  return useMemo(() => (data, pose) => occupiedBox(data, pose), [version]);
}
