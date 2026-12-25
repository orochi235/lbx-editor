import { describe, it, expect } from 'vitest';
import { lineBetween, lineEndpoints } from './label';

describe('lineEndpoints', () => {
  const pose = { x: 10, y: 20, width: 100, height: 40 };

  it('descending line runs top-left to bottom-right', () => {
    expect(lineEndpoints(pose, true)).toEqual([
      { x: 10, y: 20 },
      { x: 110, y: 60 },
    ]);
  });

  it('ascending line runs bottom-left to top-right', () => {
    expect(lineEndpoints(pose, false)).toEqual([
      { x: 10, y: 60 },
      { x: 110, y: 20 },
    ]);
  });
});

describe('lineBetween', () => {
  it.each([
    ['flat', { x: 10, y: 20 }, { x: 90, y: 20 }],
    ['upright', { x: 30, y: 10 }, { x: 30, y: 50 }],
    ['falling', { x: 0, y: 0 }, { x: 30, y: 10 }],
    ['rising', { x: 0, y: 10 }, { x: 30, y: 0 }],
  ])('stands for a %s line exactly', (_, a, b) => {
    const { pose, descending } = lineBetween(a, b);
    expect(lineEndpoints(pose, descending)).toEqual([a, b]);
    expect(Math.min(pose.width, pose.height)).toBeGreaterThan(0);
  });
});
