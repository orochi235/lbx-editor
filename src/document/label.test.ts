import { describe, it, expect } from 'vitest';
import { lineBetween, lineEndpoints, straightLinePose } from './label';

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

describe('a line under a drag', () => {
  it('follows a handle carried past the far edge', () => {
    expect(lineEndpoints({ x: 40, y: 20, width: 60, height: -10 }, true)).toEqual([{ x: 40, y: 20 }, { x: 100, y: 10 }]);
  });

  it('moves its free end along itself, level or upright', () => {
    const flat = lineBetween({ x: 10, y: 20 }, { x: 70, y: 20 }).pose;
    const by = { x: -20, y: 13 };
    expect(straightLinePose(flat, { x: 'min', y: 'min' }, by)).toEqual({ ...flat, width: 40 });
    expect(straightLinePose(flat, { x: 'max', y: 'min' }, by)).toEqual({ ...flat, x: -10, width: 80 });
    expect(straightLinePose(flat, { x: 'min', y: 'min' }, { x: -70, y: 0 })).toEqual({ ...flat, x: 0, width: 10 });
    expect(straightLinePose(flat, { x: 'free', y: 'min' }, by)).toBeNull();
    const upright = lineBetween({ x: 10, y: 20 }, { x: 10, y: 80 }).pose;
    expect(straightLinePose(upright, { x: 'min', y: 'max' }, by)).toEqual({ ...upright, y: 33, height: 47 });
    expect(straightLinePose({ x: 0, y: 0, width: 9, height: 9 }, { x: 'min', y: 'min' }, by)).toBeNull();
  });
});
