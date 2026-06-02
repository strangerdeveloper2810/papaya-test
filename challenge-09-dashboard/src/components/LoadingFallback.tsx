import PageTitle from "./PageTitle";

/** Skeleton UI shown while claim data loads via Suspense. */
export default function LoadingFallback() {
  return (
    <div className="max-w-7xl mx-auto px-4 py-6">
      <PageTitle>Claims Analytics Dashboard</PageTitle>

      {/* Filter skeleton */}
      <div className="h-14 bg-gray-200 rounded-lg mb-6 animate-pulse" />

      {/* KPI skeleton */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-6">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="h-20 bg-gray-100 rounded-lg animate-pulse" />
        ))}
      </div>

      {/* Chart skeleton */}
      {Array.from({ length: 3 }).map((_, row) => (
        <div key={row} className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
          {Array.from({ length: 2 }).map((__, col) => (
            <div key={col} className="h-72 bg-gray-100 rounded-lg animate-pulse" />
          ))}
        </div>
      ))}
    </div>
  );
}
