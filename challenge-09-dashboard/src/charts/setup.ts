import * as echarts from "echarts/core";
import { PieChart, LineChart, BarChart } from "echarts/charts";
import {
  TitleComponent,
  TooltipComponent,
  GridComponent,
  LegendComponent,
} from "echarts/components";
import { SVGRenderer } from "echarts/renderers";

echarts.use([
  PieChart, LineChart, BarChart,
  TitleComponent, TooltipComponent, GridComponent, LegendComponent,
  SVGRenderer,
]);

export { echarts };
