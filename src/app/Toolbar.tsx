import { Bar } from '@weasel-js/ui/components/Bar';
import { Button } from '@weasel-js/ui/components/Button';
import { ZoomControl } from '@weasel-js/ui/components/ZoomControl';
import { Checkbox } from '@weasel-js/ui/components/Checkbox';
import { NumberField } from '@weasel-js/ui/components/NumberField';
import { Select } from '@weasel-js/ui/components/Select';
import { Icon } from '@weasel-js/ui';
import { icon } from '@/icons';
import { TAPE_SIZES, type TapeSize } from '@/document/label';
import { PrinterStatusChip, type PrinterStatusChipProps } from '@/printer/PrinterStatusChip';
import './toolbar.css';

const TAPE_OPTIONS = Object.entries(TAPE_SIZES).map(([key, val]) => ({
  value: key as TapeSize,
  label: val.displayName,
}));

interface ToolbarProps {
  tapeSize: TapeSize;
  onTapeSizeChange: (size: TapeSize) => void;
  /** When on, labelLength is fitted to the content and the field is read-only. */
  autoLength: boolean;
  onAutoLengthChange: (auto: boolean) => void;
  labelLength: number;
  onLabelLengthChange: (len: number) => void;
  /** Segment count for the strip: N labels = N-1 evenly spaced cuts. */
  labelsCount: number;
  onLabelsCountChange: (n: number) => void;
  onExport: () => void;
  onImport: () => void;
  onPrint: () => void;
  printDisabled?: boolean;
  /** As a scale factor: 1 is 100%. */
  zoom: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onZoomSet: (zoom: number) => void;
  onZoomFit: () => void;
  onZoomReset: () => void;
  printerLastSeen: PrinterStatusChipProps['lastSeen'];
  printerReachable: boolean;
  onPrinterRefresh: () => void;
  onOpenPrefs: () => void;
}

export function Toolbar(props: ToolbarProps) {
  return (
    <Bar label="Document">
      <Bar.Group aria-label="Tape">
        <Select<TapeSize>
          aria-label="Tape"
          width="fit"
          selectedKey={props.tapeSize}
          onSelectionChange={props.onTapeSizeChange}
          options={TAPE_OPTIONS}
        />
        <span title="Fit the label length to the content, the way P-touch's auto length does">
          <Checkbox isSelected={props.autoLength} onChange={props.onAutoLengthChange}>
            Auto length
          </Checkbox>
        </span>
        <NumberField
          label="Length (pt)"
          orientation="row"
          width="fit"
          hideSteppers
          className="toolbar__length"
          // Fitted lengths carry float noise (145.39999…); show one decimal.
          formatOptions={{ maximumFractionDigits: 1 }}
          minValue={1}
          value={props.labelLength}
          onChange={(v) => Number.isFinite(v) && props.onLabelLengthChange(v)}
          disabled={props.autoLength}
        />
        <span title="Cut the strip into this many equal labels when printing">
          <NumberField
            label="Labels"
            orientation="row"
            width="fit"
            hideSteppers
            className="toolbar__labels"
            minValue={1}
            maxValue={50}
            step={1}
            value={props.labelsCount}
            onChange={(v) => Number.isFinite(v) && props.onLabelsCountChange(v)}
          />
        </span>
      </Bar.Group>
      <Bar.Group aria-label="Zoom">
        <Button variant="ghost" iconOnly aria-label="Zoom out" tooltip="Zoom out" onClick={props.onZoomOut}>
          <Icon name={icon('ui:zoomOut')} />
        </Button>
        <ZoomControl zoom={props.zoom} onZoomChange={props.onZoomSet} />
        <Button variant="ghost" iconOnly aria-label="Zoom in" tooltip="Zoom in" onClick={props.onZoomIn}>
          <Icon name={icon('ui:zoomIn')} />
        </Button>
        <Button variant="ghost" iconOnly aria-label="Zoom to fit" tooltip="Zoom to fit" onClick={props.onZoomFit}>
          <Icon name={icon('ui:fit')} />
        </Button>
        <Button
          variant="ghost"
          iconOnly
          aria-label="Reset to 100%"
          tooltip="Reset to 100%, centered"
          onClick={props.onZoomReset}
        >
          <Icon name={icon('ui:reset')} />
        </Button>
      </Bar.Group>
      <Bar.Group end aria-label="File">
        <PrinterStatusChip
          lastSeen={props.printerLastSeen}
          reachable={props.printerReachable}
          printing={props.printDisabled ?? false}
          onRefresh={props.onPrinterRefresh}
        />
        <Button variant="ghost" onClick={props.onImport}>
          <Icon name={icon('ui:open')} size={16} /> Open .lbx
        </Button>
        <Button variant="ghost" onClick={props.onExport}>
          <Icon name={icon('ui:export')} size={16} /> Export .lbx
        </Button>
        <Button variant="ghost" onClick={props.onPrint} disabled={props.printDisabled} tooltip="Print to label printer">
          Print
        </Button>
        <Button variant="ghost" iconOnly aria-label="Preferences" tooltip="Preferences" onClick={props.onOpenPrefs}>
          <Icon name={icon('ui:settings')} />
        </Button>
      </Bar.Group>
    </Bar>
  );
}
