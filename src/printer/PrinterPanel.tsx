import { PropertyGroup, PropertyList, PropertySpan } from '@weasel-js/ui/components/Properties';
import { PrinterStatusChip, type PrinterStatusChipProps } from './PrinterStatusChip';
import { PrefField } from '@/prefs/PrefField';
import type { EditorPrefs } from '@/prefs/useEditorPrefs';
import './printerPanel.css';

interface PrinterPanelProps {
  lastSeen: PrinterStatusChipProps['lastSeen'];
  reachable: boolean;
  printing: boolean;
  onRefresh: () => void;
  prefs: EditorPrefs;
}

/** Printer state and job settings. */
export function PrinterPanel(props: PrinterPanelProps) {
  return (
    <PropertyList>
      <PropertySpan className="printer-panel__chip">
        <PrinterStatusChip
          lastSeen={props.lastSeen}
          reachable={props.reachable}
          printing={props.printing}
          onRefresh={props.onRefresh}
        />
      </PropertySpan>
      <PropertyGroup title="Output">
        <PrefField prefs={props.prefs} path="printing.autoCut" />
        <PrefField prefs={props.prefs} path="printing.printPreview" />
        <PrefField prefs={props.prefs} path="canvas.marginGuides" />
      </PropertyGroup>
      <PrefField prefs={props.prefs} path="printing.dithering" />
    </PropertyList>
  );
}
