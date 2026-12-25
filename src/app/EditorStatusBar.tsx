import { Bar } from '@weasel-js/ui/components/Bar';
import { useCursor, type CursorStore } from '@/canvas/cursorStore';
import { usePrinterSummary, type PrinterSeen } from '@/printer/printerStatus';
import './editorStatusBar.css';

const MM_PER_PT = 25.4 / 72;

interface EditorStatusBarProps {
  activeTool: string | null;
  selectedCount: number;
  cursor: CursorStore;
  printerLastSeen: PrinterSeen | null;
  printerReachable: boolean;
  printing: boolean;
  zoomPercent: number;
}

function mm(pt: number): string {
  return (pt * MM_PER_PT).toFixed(1);
}

function CursorReadout({ cursor }: { cursor: CursorStore }) {
  const point = useCursor(cursor);
  return (
    <Bar.Readout className="editor-status__cursor">
      {point ? `x ${mm(point.x)} mm · y ${mm(point.y)} mm` : 'x — · y —'}
    </Bar.Readout>
  );
}

export function EditorStatusBar(props: EditorStatusBarProps) {
  const printer = usePrinterSummary(props.printerLastSeen, props.printerReachable, props.printing);
  return (
    <Bar framed="status" label="Editor status" divided className="editor-status">
      <Bar.Readout>tool: {props.activeTool ?? '—'}</Bar.Readout>
      <Bar.Readout className="editor-status__selection">
        {props.selectedCount === 0 ? 'nothing selected' : `${props.selectedCount} selected`}
      </Bar.Readout>
      <CursorReadout cursor={props.cursor} />
      <Bar.Spacer />
      <Bar.Readout title={printer.tooltip}>{printer.text}</Bar.Readout>
      <Bar.Readout className="editor-status__zoom">zoom {props.zoomPercent}%</Bar.Readout>
    </Bar>
  );
}
