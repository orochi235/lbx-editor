import { useEffect, useState } from 'react';
import { Button, CLOSE_BUTTON_PROPS } from '@weasel-js/ui/components/Button';
import { CustomFontForm } from './CustomFontForm';
import { listCustomFonts, removeCustomFont, type CustomFontSummary } from './customFonts';
import { markFamilyRegistered } from './fonts';
import './customFontsPanel.css';

/** Sidebar panel: lists stored custom (uploaded) MSDF fonts and lets the
 *  user add a new one from a baked atlas pair (.json metrics + .png atlas,
 *  as produced by weasel's `npm run gen:font`). */
export function CustomFontsPanel() {
  const [fonts, setFonts] = useState<CustomFontSummary[]>([]);
  const [removedKeys, setRemovedKeys] = useState<Set<string>>(new Set());
  const [addOpen, setAddOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    listCustomFonts().then(setFonts, (err: unknown) => {
      setError(err instanceof Error ? err.message : 'Failed to list fonts');
    });
  }, []);

  async function handleAdded(family: string, key: string) {
    markFamilyRegistered(family);
    setRemovedKeys((prev) => new Set([...prev].filter((removed) => removed !== key)));
    try {
      setFonts(await listCustomFonts());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to list fonts');
    }
  }

  async function handleRemove(key: string) {
    setError(null);
    try {
      await removeCustomFont(key);
      setRemovedKeys((prev) => new Set(prev).add(key));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to remove font');
    }
  }

  const variantName = (f: CustomFontSummary) =>
    `${f.family} ${f.weight}${f.style === 'italic' ? ' italic' : ''}`;

  return (
    <div className="custom-fonts-panel">
      {fonts.length === 0 ? (
        <p className="custom-fonts-panel__note">No custom fonts yet.</p>
      ) : (
        <ul className="custom-fonts-panel__list">
          {fonts.map((f) => (
            <li key={f.key} className="custom-fonts-panel__row">
              {removedKeys.has(f.key) ? (
                <span className="custom-fonts-panel__note">
                  {variantName(f)} — removed, takes effect on reload
                </span>
              ) : (
                <>
                  <span>{variantName(f)}</span>
                  <Button {...CLOSE_BUTTON_PROPS} aria-label={`Remove ${variantName(f)}`} onClick={() => handleRemove(f.key)} />
                </>
              )}
            </li>
          ))}
        </ul>
      )}

      {error && !addOpen && <p className="custom-fonts-panel__error">{error}</p>}

      {addOpen ? (
        <CustomFontForm
          error={error}
          onError={setError}
          onAdded={(family, key) => void handleAdded(family, key)}
          onClose={() => setAddOpen(false)}
        />
      ) : (
        <Button size="sm" fullWidth onClick={() => setAddOpen(true)}>
          Add font…
        </Button>
      )}
    </div>
  );
}
