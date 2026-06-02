# Challenge 09 — Claims Analytics Dashboard

**Level:** Intermediate · **58 tests**

---

## Overview

Interactive analytics dashboard for insurance operations teams to monitor claims performance across Thailand, Vietnam, and Hong Kong. Built to replace manual CSV exports and Excel reports.

### Key Features

- **5 KPI cards** — Total claims, approval rate, avg processing time, total approved amount, avg claim amount
- **6 charts** — Donut (status), Line (time), Horizontal bar ×2 (diagnosis frequency/cost), Histogram (processing time), Grouped bar (insurer approval rate)
- **Global filters** — Date range, claim type, insurer, country, status — synchronized across all visuals
- **Drill-down** — Click a diagnosis bar → see all matching claims in a table
- **Sortable data table** — Paginated (20/page), CSV export, debounced search (ID, name, type, diagnosis, insurer)
- **Responsive** — Desktop + tablet, mobile stacking
- **Suspense loading** — Skeleton UI while data loads

---

## Tech Stack

| Technology | Purpose |
|---|---|
| React 19 | UI framework, Suspense + `use()` for data loading |
| TypeScript | Type safety across all components |
| Vite 8 | Build tool, dev server |
| ECharts 6 | Tree-shakeable charts via `echarts/core` |
| Tailwind CSS 4 | Utility-first styling |
| PapaParse | CSV parsing and export |
| Vitest + Testing Library | 58 unit + integration tests |

---

## Architecture

```
src/
├── constants/          # No magic values
│   ├── colors.ts       # CHART_COLORS palette
│   ├── charts.ts       # Chart dimensions, grids, radii
│   ├── filters.ts      # DEFAULT_FILTERS, CLAIM_STATUSES, FILTER_FIELDS
│   └── table.ts        # ROWS_PER_PAGE, columns, STATUS_BADGE
│
├── helpers/            # Pure functions + JSDoc
│   ├── format.ts       # formatCurrency, daysBetween, formatPercent
│   ├── stats.ts        # computeApprovalRate, computeAvgProcessingDays, etc.
│   ├── chart-data.ts   # buildStatusData, buildTimeData, buildTopDiagnoses, etc.
│   ├── chart-options.ts # buildPieOption, buildLineOption, buildBarFreqOption, etc.
│   └── filters.ts      # buildFilterPredicates
│
├── charts/             # ECharts integration
│   ├── setup.ts        # echarts.use() — tree-shakeable registration
│   ├── useECharts.ts   # Hook — init, setOption, resize, click events
│   └── ChartContainer.tsx  # Generic card wrapper
│
├── components/         # UI components
│   ├── Card.tsx        # Reusable card container
│   ├── ChartRow.tsx    # 2-column chart grid
│   ├── PageTitle.tsx   # Consistent heading
│   ├── Filters.tsx     # Global filter bar
│   ├── KPICards.tsx    # KPI card grid
│   ├── DataTable.tsx   # Sortable, paginated, searchable table
│   ├── DrillDownTable.tsx  # Diagnosis drill-down view
│   └── LoadingFallback.tsx # Skeleton UI
│
├── hooks/
│   └── useDebounce.ts  # Generic debounce hook (300ms default)
│
├── App.tsx             # Orchestration only (~120 lines)
├── types.ts            # Claim, Filters interfaces
└── test/               # 58 tests
    ├── helpers.test.ts  # 35 tests — format, stats, chart-data, chart-options, filters
    ├── components.test.tsx  # 23 tests — Card, PageTitle, KPICards, Filters, ChartRow, DrillDownTable, LoadingFallback
    └── setup.ts
```

---

## Data Flow

```
claims.csv (5,000 rows)
    ↓ PapaParse + Suspense use()
claims: Claim[]
    ↓ useMemo → buildFilterPredicates(filters)
filtered: Claim[]
    ↓ useMemo → aggregate
    ├── KPIs (computeApprovalRate, computeAvgProcessingDays, ...)
    ├── Chart data (buildStatusData, buildTimeData, ...)
    └── Chart options (buildPieOption, buildLineOption, ...)
    ↓
ECharts instances via useECharts hook
```

---

## Running

```bash
pnpm install
pnpm run generate   # Generate 5,000 claims CSV (already done — public/claims.csv)
pnpm run dev        # http://localhost:5173
pnpm run build      # Production build → dist/
pnpm run test       # 58 tests
```

---

## Key Design Decisions

**ECharts over Recharts.** Better for complex charts, tree-shakeable via `echarts/core`. SVG renderer for crisp display.

**No state management library.** 5,000 rows is small — `useMemo` derived state keeps the entire dashboard synchronized without Redux/Zustand overhead.

**Suspense for data loading.** React 19 `use()` hook with module-level promise. No `useEffect` + `useState(loading)` boilerplate.

**Custom ECharts hook.** Handles init, setOption, ResizeObserver, click events, and cleanup. Charts are pure option objects — no imperative code in components.

**Debounced search.** 300ms delay on the DataTable search input — prevents re-renders during fast typing while keeping the UI responsive.
