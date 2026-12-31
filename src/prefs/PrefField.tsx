import { prefLeafAt, type PrefPath, type PrefValueAt } from '@weasel-js/prefs';
import { usePref } from '@weasel-js/prefs/react';
import { prefFieldProps } from '@weasel-js/ui/components/Prefs';
import { PropertyField } from '@weasel-js/ui/components/Properties';
import { PREFS_SCHEMA } from './prefs';
import type { EditorPrefs } from './useEditorPrefs';

type EditorPrefPath = PrefPath<typeof PREFS_SCHEMA>;

/** One setting as a panel row, worded and bounded by the schema. */
export function PrefField({ prefs, path }: { prefs: EditorPrefs; path: EditorPrefPath }) {
  const [value, setValue] = usePref(prefs, path);
  const leaf = prefLeafAt(PREFS_SCHEMA, path);
  const field = leaf && prefFieldProps(leaf, {
    value,
    // The control only offers what the leaf allows, and the store repairs the rest.
    setValue: (next) => setValue(next as PrefValueAt<typeof PREFS_SCHEMA, EditorPrefPath>),
  });
  if (!leaf || !field) throw new Error(`The preference "${path}" has no single control`);
  return <PropertyField {...field} label={leaf.name} description={leaf.description} />;
}
