import Card from "./Card";

interface IKPIItem {
  label: string;
  value: string;
}

interface IKPICardsProps {
  items: IKPIItem[];
}

/** Row of KPI summary cards — total claims, approval rate, avg processing, etc. */
export default function KPICards({ items }: IKPICardsProps) {
  return (
    <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-6">
      {items.map((kpi) => (
        <Card key={kpi.label} className="text-center">
          <div className="text-xs text-gray-500 mb-1">{kpi.label}</div>
          <div className="text-xl font-bold text-gray-800">{kpi.value}</div>
        </Card>
      ))}
    </div>
  );
}
