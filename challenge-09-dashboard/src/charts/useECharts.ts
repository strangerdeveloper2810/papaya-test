import { useEffect, useRef, type RefObject } from "react";
import { echarts } from "./setup";
import { RENDERER } from "../constants";

interface EChartsEvents {
  click?: (params: { name?: string; value?: unknown }) => void;
}

/**
 * Initializes and manages an ECharts instance bound to a DOM ref.
 * Handles setOption, resize via ResizeObserver, click event binding, and cleanup.
 */
export function useECharts(
  ref: RefObject<HTMLDivElement | null>,
  option: echarts.EChartsCoreOption | null,
  events?: EChartsEvents,
) {
  const instance = useRef<echarts.ECharts | null>(null);

  useEffect(() => {
    if (!ref.current || !option) return;

    if (!instance.current) {
      instance.current = echarts.init(ref.current, undefined, { renderer: RENDERER });
    }

    instance.current.setOption(option, { notMerge: true });

    if (events?.click) {
      instance.current.off("click");
      instance.current.on("click", events.click);
    }

    const ro = new ResizeObserver(() => instance.current?.resize());
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, [ref, option, events]);

  useEffect(() => {
    return () => {
      instance.current?.dispose();
      instance.current = null;
    };
  }, []);
}
