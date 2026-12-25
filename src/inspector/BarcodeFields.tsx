import { useCallback } from 'react';
import type { NodeId, Scene } from '@weasel-js/core';
import { PropertyField, PropertySpan } from '@weasel-js/ui/components/Properties';
import type { BarcodeProtocol, QrEccLevel } from 'bil-lbx';
import type { LabelNodeData, LabelLayer, LabelPose } from '@/document/label';
import { DRAWN_PROTOCOLS, symbologyOf, type EncodeResult } from '@/barcode';
import { barcodeSymbolOf } from '@/document/barcodeSymbol';
import { barcodePrintabilityAt, type BarcodePrintability } from '@/checks/barcodePrintability';
import { PRINT_DPI } from '@/printhead/tapeMedia';

type BarcodeData = Extract<LabelNodeData, { kind: 'barcode' }>;

/** The symbologies that can be picked, by the names people know them by. */
const PROTOCOL_OPTIONS = DRAWN_PROTOCOLS.map((value) => ({ value, label: symbologyOf(value).label }));

const ECC_OPTIONS = (['7%', '15%', '25%', '30%'] as QrEccLevel[]).map((v) => ({ value: v, label: v }));
const VERSION_OPTIONS = [
  { value: 'auto', label: 'Auto' },
  ...Array.from({ length: 40 }, (_, i) => ({ value: String(i + 1), label: String(i + 1) })),
];
const RATIO_OPTIONS = ['1:2', '1:3'].map((v) => ({ value: v, label: v }));
const ALIGN_OPTIONS = [
  { value: 'LEFT', label: 'Left' },
  { value: 'CENTER', label: 'Center' },
  { value: 'RIGHT', label: 'Right' },
] as const;

const sameShape = (a: EncodeResult, b: EncodeResult) =>
  a.ok && b.ok && a.kind === '2d' && b.kind === '2d' && a.cols === b.cols && a.rows === b.rows;

export function BarcodeFields({ scene, nodeId, pose, data }: {
  scene: Scene<LabelNodeData, LabelLayer, LabelPose>;
  nodeId: NodeId;
  pose: LabelPose;
  data: BarcodeData;
}) {
  const commit = useCallback((next: BarcodeData) => {
    scene.batch('Edit barcode', () => scene.update(nodeId, { data: next }));
  }, [scene, nodeId]);
  const update = (partial: Partial<BarcodeData>) => commit({ ...data, ...partial });

  // A file pins the rows and columns its PDF417 was drawn with. They stay for
  // as long as the text fits them; past that, any shape will do.
  const freeShape = data.pdf417 ? { pdf417: { ...data.pdf417, row: 'auto', column: 'auto' } } : {};
  const editText = (text: string) => {
    const kept = { ...data, data: text };
    commit(sameShape(barcodeSymbolOf(data), barcodeSymbolOf(kept)) ? kept : { ...kept, ...freeShape });
  };

  const printability = barcodePrintabilityAt(data, pose, PRINT_DPI);
  const symbology = symbologyOf(data.protocol);
  // An imported file can carry a symbology we don't draw. Offer it as the
  // current value so opening the panel never silently re-encodes the node —
  // but don't let it be chosen.
  const protocolOptions = symbology.drawn
    ? PROTOCOL_OPTIONS
    : [
        { value: data.protocol, label: `${symbology.label} (not supported)`, disabled: true },
        ...PROTOCOL_OPTIONS,
      ];

  return (
    <>
      <PropertyField<BarcodeProtocol>
        kind="enum"
        span
        label="Symbology"
        value={data.protocol}
        options={protocolOptions}
        onChange={(protocol) => update({ protocol, ...freeShape })}
      />
      <PropertyField
        kind="string"
        control="textarea"
        span
        label="Data"
        value={data.data}
        onChange={editText}
      />

      <PrintabilityMessage printability={printability} data={data.data} />

      {symbology.barRatio && (
        <PropertyField
          kind="enum"
          label="Bar ratio"
          value={data.barRatio}
          options={RATIO_OPTIONS}
          onChange={(barRatio) => update({ barRatio })}
        />
      )}
      {symbology.checkDigit && (
        <PropertyField
          kind="boolean"
          label="Check digit"
          value={data.checkDigit}
          onChange={(checkDigit) => update({ checkDigit })}
        />
      )}
      {symbology.zeroFill && (
        <PropertyField
          kind="boolean"
          label="Zero-fill"
          description="Pad short data with leading zeros"
          value={data.zeroFill}
          onChange={(zeroFill) => update({ zeroFill })}
        />
      )}
      {/* Every symbology needs a blank margin to scan, so unlike the controls
          around it this one always applies. */}
      <PropertyField
        kind="boolean"
        label="Opaque background"
        value={data.opaqueBackground}
        onChange={(opaqueBackground) => update({ opaqueBackground })}
      />
      {data.protocol === 'QRCODE' && <QrFields data={data} onCommit={commit} />}
      {symbology.kind === '1d' && <HumanReadableFields data={data} onChange={update} />}
    </>
  );
}

function QrFields({ data, onCommit }: { data: BarcodeData; onCommit: (next: BarcodeData) => void }) {
  const update = (partial: NonNullable<BarcodeData['qrCode']>) =>
    onCommit({ ...data, qrCode: { ...data.qrCode, ...partial } });
  return (
    <>
      <PropertyField<QrEccLevel>
        kind="enum"
        label="Error correction"
        value={data.qrCode?.eccLevel ?? '15%'}
        options={ECC_OPTIONS}
        onChange={(eccLevel) => update({ eccLevel })}
      />
      <PropertyField
        kind="enum"
        label="Version"
        value={data.qrCode?.version ?? 'auto'}
        options={VERSION_OPTIONS}
        onChange={(version) => update({ version })}
      />
    </>
  );
}

/** Only for 1D: a 2D symbol has no bars to print text under. */
function HumanReadableFields({ data, onChange }: {
  data: BarcodeData;
  onChange: (partial: Partial<BarcodeData>) => void;
}) {
  return (
    <>
      <PropertyField
        kind="boolean"
        label="Human-readable"
        description="Print the encoded text under the bars"
        value={data.humanReadable}
        onChange={(humanReadable) => onChange({ humanReadable })}
      />
      {data.humanReadable && (
        <PropertyField<BarcodeData['humanReadableAlignment']>
          kind="enum"
          label="Text align"
          value={data.humanReadableAlignment}
          options={ALIGN_OPTIONS}
          onChange={(humanReadableAlignment) => onChange({ humanReadableAlignment })}
        />
      )}
    </>
  );
}

/**
 * What the canvas can't show about the symbol: why it has none, what it
 * encodes as, or that its modules are finer than the printhead resolves. The
 * size is set in this panel, so its limit belongs here too.
 */
function PrintabilityMessage({ printability, data }: { printability: BarcodePrintability; data: string }) {
  if (printability.state === 'unencodable') {
    const { reason, detail } = printability.failure;
    return (
      <PropertySpan className="prop-message prop-message--error">
        {reason === 'unsupported'
          ? `${detail} — this prints as a blank box, so printing is blocked.`
          : detail}
      </PropertySpan>
    );
  }
  const { state, symbol, moduleDots } = printability;
  const dots = moduleDots.toFixed(2);
  const dimension = symbol.kind === '2d' ? 'W and H' : 'W';
  return (
    <>
      {symbol.text !== data && (
        <PropertySpan className="prop-message">Encodes as {symbol.text}</PropertySpan>
      )}
      {state === 'barless' && (
        <PropertySpan className="prop-message prop-message--error">
          Its text leaves no room for bars. Printing is blocked until H grows or Human-readable is off.
        </PropertySpan>
      )}
      {state === 'unrenderable' && (
        <PropertySpan className="prop-message prop-message--error">
          {`Too small to print: each module is ${dots} printer dots, under the
            one dot it needs to appear at all. Printing is blocked until ${dimension} grows.`}
        </PropertySpan>
      )}
      {state === 'marginal' && (
        <PropertySpan className="prop-message prop-message--warn">
          {`Small enough that scanners may struggle: each module is ${dots} printer
            dots, under the 2 that clear the usual minimums. Increase ${dimension} to be safe.`}
        </PropertySpan>
      )}
    </>
  );
}
