import type { Node } from './nodes';

/** One question for P-touch Editor, and the label that asks it. */
export interface Probe {
  file: string;
  question: string;
  look: string[];
  expect: string[];
  nodes: Node[];
  autoLength?: boolean;
  length: number;
}
