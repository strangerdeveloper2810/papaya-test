import type { ReactNode } from "react";

interface IChartRowProps {
  children: ReactNode;
}

/** Two-column responsive grid for chart cards. */
export default function ChartRow({ children }: IChartRowProps) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
      {children}
    </div>
  );
}
