// One stroke-icon set (20px grid, round caps). Decorative: pair every icon with visible text or an aria-label.
const paths = {
  back: <path d="M12.5 4.5 7 10l5.5 5.5" />,
  chevron: <path d="M7.5 4.5 13 10l-5.5 5.5" />,
  plus: <path d="M10 4v12M4 10h12" />,
  check: <path d="M4.5 10.5 8 14l7.5-8.5" />,
  history: <><circle cx="10" cy="10" r="7.5" /><path d="M10 6v4.5l3 2" /></>,
  warn: <><path d="M10 2.5 18.5 17h-17Z" /><path d="M10 8v4M10 14.5v.5" /></>,
  info: <><circle cx="10" cy="10" r="8" /><path d="M10 9v5M10 6v.5" /></>,
  fullscreen: <path d="M3 8V3h5M17 8V3h-5M3 12v5h5M17 12v5h-5" />,
  exitFullscreen: <path d="M8 3v5H3M12 3v5h5M8 17v-5H3M12 17v-5h5" />,
  undo: <><path d="M7 5 3.5 8.5 7 12" /><path d="M4 8.5h8a4.5 4.5 0 0 1 0 9H9" /></>,
  redo: <><path d="m13 5 3.5 3.5L13 12" /><path d="M16 8.5H8a4.5 4.5 0 0 0 0 9h3" /></>,
  zoomIn: <><circle cx="9" cy="9" r="5.5" /><path d="M6.5 9h5M9 6.5v5M13.5 13.5 17 17" /></>,
  zoomOut: <><circle cx="9" cy="9" r="5.5" /><path d="M6.5 9h5M13.5 13.5 17 17" /></>,
  close: <path d="m5 5 10 10M15 5 5 15" />,
  edit: <><path d="M12.5 4.5 15.5 7.5 7 16H4v-3Z" /><path d="M11 6l3 3" /></>,
  calendar: <><rect x="3" y="4.5" width="14" height="12.5" rx="2" /><path d="M3 8.5h14M7 2.5v4M13 2.5v4" /></>,
  print: <><path d="M6 7V3h8v4" /><rect x="3" y="7" width="14" height="7" rx="1.5" /><path d="M6 12h8v5H6Z" /></>,
  save: <><path d="M4 3h9.5L17 6.5V17H4Z" /><path d="M7 3v4h6V3M7 17v-5h7v5" /></>,
  more: <><circle cx="4.5" cy="10" r="1.3" /><circle cx="10" cy="10" r="1.3" /><circle cx="15.5" cy="10" r="1.3" /></>,
  copy: <><rect x="7" y="7" width="10" height="10" rx="1.5" /><path d="M13 7V4.5A1.5 1.5 0 0 0 11.5 3h-7A1.5 1.5 0 0 0 3 4.5v7A1.5 1.5 0 0 0 4.5 13H7" /></>,
} as const;

export type IconName = keyof typeof paths;

export function Icon({ name, size = 18 }: { name: IconName; size?: number }) {
  return (
    <svg className="ui-icon" viewBox="0 0 20 20" width={size} height={size} aria-hidden="true" focusable="false">
      {paths[name]}
    </svg>
  );
}
