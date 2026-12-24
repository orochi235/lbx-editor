// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { CustomFontsPanel } from './CustomFontsPanel';
import { addCustomFont, listCustomFonts, removeCustomFont } from './customFonts';

vi.mock('./customFonts', async (original) => ({
  ...(await original<typeof import('./customFonts')>()),
  addCustomFont: vi.fn(),
  listCustomFonts: vi.fn(),
  removeCustomFont: vi.fn(),
}));

const settle = () => act(async () => { await new Promise((done) => setTimeout(done)); });

const jsonFile = new File(['{"info":{"face":"Gill Sans"},"common":{},"chars":[]}'], 'gill.json');
const pngFile = new File(['png'], 'gill.png');

beforeEach(() => {
  vi.mocked(listCustomFonts).mockResolvedValue([
    { key: 'A|400|normal', family: 'A', weight: 400, style: 'normal' },
  ]);
});
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

describe('CustomFontsPanel', () => {
  it('says why the list is empty when the browser refuses it', async () => {
    vi.mocked(listCustomFonts).mockRejectedValue(new Error('no storage'));
    render(<CustomFontsPanel />);
    await settle();
    expect(screen.queryByText('no storage')).not.toBeNull();
  });

  it('shows a failed removal while the form is open', async () => {
    vi.mocked(removeCustomFont).mockRejectedValue(new Error('still there'));
    render(<CustomFontsPanel />);
    await settle();
    fireEvent.click(screen.getByText('Add font…'));
    fireEvent.click(screen.getByLabelText('Remove A 400'));
    await settle();
    expect(screen.queryAllByText('still there')).toHaveLength(1);
  });

  it('shows a save that failed after Cancel closed the form', async () => {
    let fail = (_: Error) => {};
    vi.mocked(addCustomFont).mockReturnValue(new Promise((_, reject) => { fail = reject; }));
    render(<CustomFontsPanel />);
    await settle();
    fireEvent.click(screen.getByText('Add font…'));
    fireEvent.change(screen.getByLabelText(/Atlas pair/), { target: { files: [jsonFile, pngFile] } });
    await settle();
    fireEvent.click(screen.getByText('Add'));
    await settle();
    fireEvent.click(screen.getByText('Cancel'));
    fail(new Error('not saved'));
    await settle();
    expect(screen.queryAllByText('not saved')).toHaveLength(1);
  });

  it('lists a font removed while it was being saved again', async () => {
    let land = () => {};
    vi.mocked(addCustomFont).mockReturnValue(new Promise((resolve) => { land = resolve; }));
    render(<CustomFontsPanel />);
    await settle();
    fireEvent.click(screen.getByText('Add font…'));
    fireEvent.change(screen.getByLabelText(/Atlas pair/), { target: { files: [jsonFile, pngFile] } });
    await settle();
    fireEvent.change(screen.getByLabelText('Family'), { target: { value: 'A' } });
    fireEvent.blur(screen.getByLabelText('Family'));
    fireEvent.click(screen.getByText('Add'));
    await settle();
    fireEvent.click(screen.getByLabelText('Remove A 400'));
    await settle();
    expect(screen.queryByText(/removed, takes effect/)).not.toBeNull();
    land();
    await settle();
    expect(screen.queryByText(/removed, takes effect/)).toBeNull();
  });
});
