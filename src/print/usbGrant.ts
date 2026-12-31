import { readLocal, writeLocal } from '@weasel-js/storage';

/** Set once a USB device grant exists, which tells "printer asleep" from "never granted". */
const KEY = 'lbx-editor.hasUsbGrant';

export function usbGrantRemembered(): boolean {
  return readLocal(KEY) !== undefined;
}

export function rememberUsbGrant(): void {
  writeLocal(KEY, 1);
}

export function forgetUsbGrant(): void {
  writeLocal(KEY, undefined);
}
