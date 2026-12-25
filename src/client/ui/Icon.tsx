// The one icon set: Lucide (bundled at build time, so it works offline on C&C's server).
// Decorative: pair every icon with visible text or an aria-label. Stroke and colour come from .ui-icon in ui.css.
import {
  ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Calendar, Check, ChevronLeft, ChevronRight, Copy, Download, EllipsisVertical, History, Info, ListOrdered, Maximize, Minimize, Minus, Pencil, PencilRuler, Plus,
  Printer, Redo2, Save, Trash2, TriangleAlert, Undo2, X, ZoomIn, ZoomOut, type LucideIcon,
} from "lucide-react";

const icons = {
  back: ChevronLeft,
  chevron: ChevronRight,
  plus: Plus,
  minus: Minus,
  left: ArrowLeft,
  right: ArrowRight,
  up: ArrowUp,
  down: ArrowDown,
  check: Check,
  history: History,
  warn: TriangleAlert,
  info: Info,
  fullscreen: Maximize,
  exitFullscreen: Minimize,
  undo: Undo2,
  redo: Redo2,
  zoomIn: ZoomIn,
  zoomOut: ZoomOut,
  close: X,
  edit: Pencil,
  calendar: Calendar,
  print: Printer,
  save: Save,
  more: EllipsisVertical,
  copy: Copy,
  download: Download,
  guided: ListOrdered,
  custom: PencilRuler,
  trash: Trash2,
} satisfies Record<string, LucideIcon>;

export type IconName = keyof typeof icons;

export function Icon({ name, size = 18, className = "ui-icon" }: { name: IconName; size?: number; className?: string }) {
  const Glyph = icons[name];
  return <Glyph className={className} size={size} aria-hidden="true" focusable="false" />;
}
