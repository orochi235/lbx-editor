import { useEffect, useRef, useState } from 'react';
import { Button } from '@weasel-js/ui/components/Button';
import { PropertyField, PropertyList } from '@weasel-js/ui/components/Properties';
import {
  addCustomFont,
  customFontKey,
  inferFontMeta,
  validateFilePair,
  validateMetricsJson,
} from './customFonts';
import { markFamilyRegistered } from './fonts';

interface PendingUpload {
  jsonFile: File;
  pngFile: File;
  family: string;
  weight: number;
  italic: boolean;
}

/** Adds one font from a baked atlas pair: pick the files, correct what the
 *  metrics say about them, and store them. The panel holds the error, because
 *  a save can fail after Cancel has closed the form. */
export function CustomFontForm({ error, onError, onAdded, onClose }: {
  error: string | null;
  onError: (message: string | null) => void;
  onAdded: (key: string) => void;
  onClose: () => void;
}) {
  const [pending, setPending] = useState<PendingUpload | null>(null);
  const [busy, setBusy] = useState(false);
  const open = useRef(false);
  useEffect(() => {
    open.current = true;
    return () => {
      open.current = false;
    };
  }, []);

  async function handleFilesPicked(fileList: FileList | null) {
    onError(null);
    setPending(null);
    if (!fileList) return;
    const files = Array.from(fileList);
    const check = validateFilePair(files);
    if (!check.ok) {
      onError(check.error);
      return;
    }
    const { jsonFile, pngFile } = check.pair;

    let text: string;
    try {
      text = await jsonFile.text();
    } catch {
      onError('Could not read the metrics file');
      return;
    }
    const metricsCheck = validateMetricsJson(text);
    if (!metricsCheck.ok) {
      onError(metricsCheck.error);
      return;
    }
    const meta = inferFontMeta(metricsCheck.parsed, jsonFile.name);
    setPending({
      jsonFile,
      pngFile,
      family: meta.family,
      weight: meta.weight,
      italic: meta.style === 'italic',
    });
  }

  async function handleConfirmAdd() {
    if (!pending) return;
    setBusy(true);
    onError(null);
    try {
      const family = pending.family.trim();
      const style = pending.italic ? 'italic' : 'normal';
      const metricsJson = await pending.jsonFile.text();
      await addCustomFont({
        family,
        weight: pending.weight,
        style,
        metricsJson,
        atlasBlob: pending.pngFile,
      }, markFamilyRegistered);
      onAdded(customFontKey(family, pending.weight, style));
      // A save that outlives Cancel must not close the form opened since.
      if (open.current) onClose();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to add font');
      setBusy(false);
    }
  }

  return (
    <div className="custom-fonts-panel__form">
      <label className="custom-fonts-panel__file">
        Atlas pair (.json + .png)
        <input
          type="file"
          accept=".json,.png"
          multiple
          onChange={(e) => void handleFilesPicked(e.target.files)}
        />
      </label>

      {pending && <VariantFields value={pending} onChange={setPending} />}

      {error && <p className="custom-fonts-panel__error">{error}</p>}

      <div className="custom-fonts-panel__actions">
        {pending && (
          <Button
            size="sm"
            stance="confirm"
            onClick={() => void handleConfirmAdd()}
            disabled={busy || !pending.family.trim()}
          >
            Add
          </Button>
        )}
        <Button size="sm" onClick={() => {
          onError(null);
          onClose();
        }}>
          Cancel
        </Button>
      </div>
    </div>
  );
}

/** What the metrics file said the font is, for the user to correct. */
function VariantFields({ value, onChange }: {
  value: PendingUpload;
  onChange: (next: PendingUpload) => void;
}) {
  return (
    <PropertyList>
      <PropertyField
        kind="string"
        label="Family"
        value={value.family}
        onChange={(family) => onChange({ ...value, family })}
      />
      <PropertyField
        kind="number"
        label="Weight"
        step={100}
        min={100}
        max={900}
        value={value.weight}
        onChange={(weight) => onChange({ ...value, weight })}
      />
      <PropertyField
        kind="boolean"
        label="Italic"
        value={value.italic}
        onChange={(italic) => onChange({ ...value, italic })}
      />
    </PropertyList>
  );
}
