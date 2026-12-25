import { beforeEach, expect, it, vi } from 'vitest';
import { NoGrantedDeviceError, type BrotherPrinter } from 'obwat';
import { sendJob } from './sendJob';

vi.mock('@weasel-js/ui/components/Toast', () => ({ toast: { danger: vi.fn(), warn: vi.fn() } }));
vi.mock('./usbGrant', () => ({ usbGrantRemembered: () => false, forgetUsbGrant: vi.fn(), rememberUsbGrant: vi.fn() }));

const print = vi.fn();
const printer = { print, requestDevice: vi.fn() } as unknown as BrotherPrinter;
const args = [[], { tapeWidthMm: 12 }] as unknown as Parameters<BrotherPrinter['print']>;

beforeEach(() => {
  print.mockReset().mockRejectedValueOnce(new NoGrantedDeviceError()).mockResolvedValue({ hasError: false });
});

it.each([[true, 2], [false, 1]])('asks a printer just picked about its tape first, matching %s', async (matches, sends) => {
  await sendJob(printer, async () => matches, ...args);
  expect(printer.requestDevice).toHaveBeenCalled();
  expect(print).toHaveBeenCalledTimes(sends);
});
