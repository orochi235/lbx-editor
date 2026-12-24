/**
 * Convert the editor's scene graph into a bil-lbx LabelConfig and build
 * the .lbx file.
 */
import {
  buildLbx,
  backgroundFor,
  AUTO_LENGTH_MAX_PT,
  TAPE,
  type LabelConfig,
} from 'bil-lbx';
import { ensureBmp32Bytes } from '@/images/imageUtils';
import { DEFAULT_LABEL_LENGTH, type LabelNodeData, type LabelPose, type TapeSize } from '@/document/label';
import { nodeToLbx } from './nodeToLbx';

interface SceneNode {
  id: string;
  data: LabelNodeData;
  pose: LabelPose;
}

export function sceneToLbxConfig(
  nodes: SceneNode[],
  tapeSize: TapeSize,
  autoLength: boolean,
  labelLength?: number,
  cutMarks: number[] = [],
): LabelConfig {
  const tape = TAPE[tapeSize];
  // An auto-length label's paper height is P-touch's placeholder, so the length
  // has nowhere to live but the background band — write it there explicitly or
  // the file reimports at the placeholder's 1000mm.
  const paper = {
    width: tape.width,
    format: tape.format,
    autoLength,
    height: autoLength ? AUTO_LENGTH_MAX_PT : labelLength,
  };

  return {
    paper,
    background: backgroundFor(paper, labelLength ?? DEFAULT_LABEL_LENGTH),
    objects: nodes.map(({ data, pose }) => nodeToLbx(data, pose)),
    ...(cutMarks.length > 0 ? { cut: { freeCut: [...cutMarks].sort((a, b) => a - b) } } : {}),
  };
}

export async function exportLbx(
  nodes: SceneNode[],
  tapeSize: TapeSize,
  autoLength: boolean,
  labelLength?: number,
  cutMarks: number[] = [],
): Promise<Uint8Array> {
  const config = sceneToLbxConfig(nodes, tapeSize, autoLength, labelLength, cutMarks);
  // .lbx embeds only BMP: transcode user-inserted PNG/JPEG bytes here, at
  // the file boundary, so the in-editor node keeps its original (smaller,
  // lossless-round-tripping) source bytes.
  for (const obj of config.objects) {
    if (obj.type === 'image') obj.imageData = await ensureBmp32Bytes(obj.imageData, obj.position);
  }
  return await buildLbx(config);
}
