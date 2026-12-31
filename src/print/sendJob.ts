import { toast } from '@weasel-js/ui/components/Toast';
import { NoGrantedDeviceError, type BrotherPrinter, type PrinterStatus } from 'obwat';
import { forgetUsbGrant, rememberUsbGrant, usbGrantRemembered } from './usbGrant';

type PrintArgs = Parameters<BrotherPrinter['print']>;

/** Sends a job, opening the device picker for a browser that was never granted
 *  a printer. Null when one was granted but isn't answering, and 'refused' when
 *  the one just picked fails `tapeMatches`, which couldn't ask it before. */
async function statusAfterPrinting(
  printer: BrotherPrinter, tapeMatches: () => Promise<boolean>, args: PrintArgs,
): Promise<PrinterStatus | 'refused' | null> {
  try {
    // Zero-click path: an already-granted device. The facade's mutex waits
    // out any in-flight keepalive tick (≤2 s; Chrome's user-activation
    // window comfortably outlives it if we fall through to the picker).
    return await printer.print(...args);
  } catch (err) {
    if (!(err instanceof NoGrantedDeviceError)) throw err;
    if (usbGrantRemembered()) {
      // One-shot hint: forgetting the grant means a repeat click falls through to
      // the picker, so a revoked permission can't dead-end the Print button.
      forgetUsbGrant();
      return null;
    }
    await printer.requestDevice();
    if (!(await tapeMatches())) return 'refused';
    return await printer.print(...args);
  }
}

/** Sends a job and says how it went. Throws when the print failed outright. */
export async function sendJob(
  printer: BrotherPrinter, tapeMatches: () => Promise<boolean>, ...args: PrintArgs
): Promise<void> {
  const status = await statusAfterPrinting(printer, tapeMatches, args);
  if (status === 'refused') return;
  if (!status) {
    toast.danger('Printer not found', {
      description: 'It may have auto-powered off. Press its power button, then print again.',
    });
    return;
  }
  // A grant exists (the print went through) — remember for the
  // asleep-vs-never-granted hint. Serial grants don't persist, so
  // the flag stays USB-only.
  if ('usb' in navigator) rememberUsbGrant();
  if (status.hasError) {
    toast.danger('Printer reported an error', {
      description: 'Check the tape and that the cover is closed.',
    });
  } else if (status.incomplete) {
    toast.warn('Print sent, status unclear', {
      description: "The printer's status reply was incomplete — check the printer.",
    });
  }
}
