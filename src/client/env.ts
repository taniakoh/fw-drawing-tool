/** The pill in the top bars: which copy of the tool this is. `npm run build:demo` sets VITE_DEMO. */
export const envLabel = import.meta.env.VITE_DEMO ? "Demo · made-up data, saved in this browser only" : "Staging · made-up data";
/** The linked Excel file of every saved FW's materials (#97). The demo has no server for Excel to pull from, so it has none. */
export const materialsFile: string | null = import.meta.env.VITE_DEMO ? null : "/api/materials.xlsx";
