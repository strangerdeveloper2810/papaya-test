export const CHART_HEIGHT = 300;
export const CHART_HEIGHT_TALL = 320;

export const PIE_RADIUS = ["45%", "75%"] as const;
export const PIE_CENTER = ["50%", "45%"] as const;

export const GRID_STANDARD = { left: 55, right: 20, top: 10, bottom: 30 };
export const GRID_LINE = { left: 50, right: 20, top: 20, bottom: 40 };
export const GRID_COMPACT = { left: 40, right: 20, top: 10, bottom: 30 };
export const GRID_INSURER = { left: 40, right: 20, top: 10, bottom: 50 };

export const BAR_MAX_WIDTH = 50;
export const BAR_MAX_WIDTH_INSURER = 60;

export const LINE_AREA_COLOR = "rgba(37,99,235,0.12)";

/** Rendering mode for echarts.init */
export const RENDERER = "svg" as const;
