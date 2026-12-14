const paths = {
  dashboard: "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
  invoice: "M6 3h9l4 4v14H6z M14 3v5h5 M9 12h7 M9 16h7",
  quotation: "M7 3h10v18H7z M4 6H3v13h1 M10 8h4 M10 12h4 M10 16h4",
  reports: "M3 3v18h18 M7 16v-4 M12 16V8 M17 16V5",
  settings: "M4 7h16 M4 17h16 M8 4v6 M16 14v6",
  logout: "M10 4H5v16h5 M9 12h12 M17 8l4 4-4 4",
  plus: "M12 5v14 M5 12h14",
  arrow: "M4 12h15m-6-6 6 6-6 6",
  back: "M20 12H5m6-6-6 6 6 6",
  print: "M7 8V3h10v5 M7 17H3V8h18v9h-4 M7 14h10v7H7z M17 11h1",
  download: "M12 3v12 M7 10l5 5 5-5 M4 16v5h16v-5",
  close: "m6 6 12 12M18 6 6 18",
  menu: "M4 6h16 M4 12h16 M4 18h16",
} as const;

export function Icon({ name, size = 20 }: { name: keyof typeof paths; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]} /></svg>;
}
