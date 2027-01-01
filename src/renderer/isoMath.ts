export const TILE_W = 68;
export const TILE_H = 34;

export interface IsoViewport {
  originX: number;
  originY: number;
  scale: number;
}

export function isoToScreen(
  gx: number,
  gy: number,
  vp: IsoViewport,
  elevation = 0,
): { sx: number; sy: number } {
  const sx = vp.originX + (gx - gy) * (TILE_W * 0.5) * vp.scale;
  const sy = vp.originY + (gx + gy) * (TILE_H * 0.5) * vp.scale - elevation * vp.scale;
  return { sx, sy };
}

export function screenToIso(
  sx: number,
  sy: number,
  vp: IsoViewport,
): { gx: number; gy: number } {
  const dx = (sx - vp.originX) / ((TILE_W * 0.5) * vp.scale);
  const dy = (sy - vp.originY) / ((TILE_H * 0.5) * vp.scale);
  return {
    gx: (dx + dy) * 0.5,
    gy: (dy - dx) * 0.5,
  };
}
