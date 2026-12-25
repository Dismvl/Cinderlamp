/** Board width inside the page margin. Caps are identical on every device. */
export function boardWidthFor(viewport: number): number {
  const margin = viewport >= 1024 ? 32 : viewport >= 768 ? 24 : 16;
  const max = viewport >= 1024 ? 560 : viewport >= 768 ? 480 : 358;
  return Math.min(max, Math.max(280, viewport - margin * 2));
}

export interface PanesMetrics {
  pad: number;
  gap: number;
  cell: number;
  bead: number;
}

/**
 * Beads sit in the grout, large enough to read, without covering the tile glyph.
 * Cells stay at least 44px, including 6×6 at a 360px viewport.
 */
export function panesMetrics(boardW: number, n: number): PanesMetrics {
  let pad = 16;
  let gap = 10;
  let bead = 28;
  const cellOf = () => (boardW - 2 * pad - (n - 1) * gap) / n;
  if (cellOf() < 44) {
    gap = 6;
    bead = 24;
  }
  if (cellOf() < 44) pad = 8;
  if (cellOf() < 44) pad = 4;
  return { pad, gap, cell: cellOf(), bead };
}

export interface GridMetrics {
  pad: number;
  gap: number;
  cell: number;
}

export function lanternsMetrics(boardW: number, n: number): GridMetrics {
  const pad = 12;
  const gap = 4;
  const cell = (boardW - 2 * pad - (n - 1) * gap) / n;
  return { pad, gap, cell };
}

export interface CandleMetrics {
  name: number;
  slot: number;
  row: number;
}

export function candlesMetrics(boardW: number, hours: number): CandleMetrics {
  const name = boardW < 340 ? 32 : 40;
  return { name, slot: (boardW - name) / hours, row: 48 };
}

export const EMBER_PAD = 12;
export const EMBER_GAP = 8;
export const EMBER_DESKTOP_CELL = 96;

/** Tile size in the board's own coordinates. Desktop is a fixed 96px tile. */
export function emberCell(boardWidth: number, desktop: boolean): number {
  if (desktop) return EMBER_DESKTOP_CELL;
  const room = boardWidth - EMBER_PAD * 2 - EMBER_GAP * 3;
  return Math.max(44, Math.floor(room / 4));
}

export function emberOffset(index: number, cell: number): number {
  return EMBER_PAD + index * (cell + EMBER_GAP);
}

export function emberSpan(cell: number): number {
  return EMBER_PAD * 2 + cell * 4 + EMBER_GAP * 3;
}

export function linePos(index: number, n: number, cell: number, gap: number, pad: number): number {
  if (index <= 0) return pad;
  if (index >= n) return pad + n * cell + (n - 1) * gap;
  return pad + index * cell + (index - 1) * gap + gap / 2;
}
