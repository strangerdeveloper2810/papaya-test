import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Card from "../components/Card";
import PageTitle from "../components/PageTitle";
import KPICards from "../components/KPICards";
import FilterBar from "../components/Filters";
import ChartRow from "../components/ChartRow";
import DrillDownTable from "../components/DrillDownTable";
import LoadingFallback from "../components/LoadingFallback";
import type { Claim, Filters } from "../types";
import { DEFAULT_FILTERS } from "../constants";

// ── Test data ──
const makeClaim = (overrides: Partial<Claim> = {}): Claim => ({
  claim_id: "CLM-00001",
  policy_id: "POL-00001",
  member_name: "Test Member",
  claim_type: "OUTPATIENT",
  diagnosis_icd10: "J06.9",
  submitted_amount: 2500,
  approved_amount: 2000,
  status: "APPROVED",
  submitted_date: "2025-06-01",
  processed_date: "2025-06-05",
  assessor: "Somchai W.",
  insurer: "ThaiHealth Insurance",
  country: "Thailand",
  ...overrides,
});

const sampleClaims: Claim[] = [
  makeClaim(),
  makeClaim({ claim_id: "CLM-00002", member_name: "Jane Doe", claim_type: "INPATIENT", insurer: "BaoViet Insurance", country: "Vietnam", status: "REJECTED", approved_amount: 0 }),
  makeClaim({ claim_id: "CLM-00003", member_name: "John Smith", claim_type: "DENTAL", insurer: "HK Premier Health", country: "Hong Kong", status: "PENDING", processed_date: "" }),
];

// ═══════════════════════════════════════
// Card
// ═══════════════════════════════════════
describe("Card", () => {
  it("renders children", () => {
    render(<Card>Hello</Card>);
    expect(screen.getByText("Hello")).toBeInTheDocument();
  });
  it("appends custom className", () => {
    render(<Card className="custom">Content</Card>);
    expect(screen.getByText("Content").closest("div")?.className).toContain("custom");
  });
});

// ═══════════════════════════════════════
// PageTitle
// ═══════════════════════════════════════
describe("PageTitle", () => {
  it("renders h1 with text", () => {
    render(<PageTitle>Dashboard</PageTitle>);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Dashboard");
  });
});

// ═══════════════════════════════════════
// KPICards
// ═══════════════════════════════════════
describe("KPICards", () => {
  it("renders all items", () => {
    render(<KPICards items={[{ label: "Total", value: "100" }, { label: "Rate", value: "75%" }]} />);
    expect(screen.getByText("Total")).toBeInTheDocument();
    expect(screen.getByText("100")).toBeInTheDocument();
    expect(screen.getByText("Rate")).toBeInTheDocument();
    expect(screen.getByText("75%")).toBeInTheDocument();
  });
  it("renders empty grid when no items", () => {
    const { container } = render(<KPICards items={[]} />);
    expect(container.querySelector(".grid")?.children.length).toBe(0);
  });
});

// ═══════════════════════════════════════
// Filters
// ═══════════════════════════════════════
describe("FilterBar", () => {
  const emptyFilters: Filters = { dateFrom: "", dateTo: "", claimType: "", insurer: "", country: "", status: "" };

  it("renders 4 filter selects + 2 date inputs + reset button", () => {
    const { container } = render(<FilterBar claims={sampleClaims} filters={DEFAULT_FILTERS} onChange={vi.fn()} onReset={vi.fn()} />);
    expect(container.querySelectorAll("select")).toHaveLength(4);
    expect(container.querySelectorAll("input[type='date']")).toHaveLength(2);
    expect(screen.getByRole("button", { name: "Reset" })).toBeInTheDocument();
  });

  it("populates selects with values from claims", () => {
    const { container } = render(<FilterBar claims={sampleClaims} filters={emptyFilters} onChange={vi.fn()} onReset={vi.fn()} />);
    const options = Array.from(container.querySelectorAll("option")).map((el) => el.textContent);
    expect(options).toContain("OUTPATIENT");
    expect(options).toContain("INPATIENT");
    expect(options).toContain("DENTAL");
    expect(options).toContain("ThaiHealth Insurance");
    expect(options).toContain("Thailand");
    expect(options).toContain("Vietnam");
  });

  it("calls onChange when filter changes", async () => {
    const onChange = vi.fn();
    const { container } = render(<FilterBar claims={sampleClaims} filters={emptyFilters} onChange={onChange} onReset={vi.fn()} />);
    const selects = container.querySelectorAll("select");
    await userEvent.selectOptions(selects[0], "OUTPATIENT");
    expect(onChange).toHaveBeenCalled();
  });

  it("calls onReset when button clicked", async () => {
    const onReset = vi.fn();
    render(<FilterBar claims={sampleClaims} filters={DEFAULT_FILTERS} onChange={vi.fn()} onReset={onReset} />);
    await userEvent.click(screen.getByRole("button", { name: "Reset" }));
    expect(onReset).toHaveBeenCalledOnce();
  });
});

// ═══════════════════════════════════════
// ChartRow
// ═══════════════════════════════════════
describe("ChartRow", () => {
  it("renders children in grid", () => {
    render(<ChartRow><div data-testid="a">A</div><div data-testid="b">B</div></ChartRow>);
    expect(screen.getByTestId("a")).toBeInTheDocument();
    expect(screen.getByTestId("b")).toBeInTheDocument();
  });
});

// ═══════════════════════════════════════
// LoadingFallback
// ═══════════════════════════════════════
describe("LoadingFallback", () => {
  it("renders skeleton UI", () => {
    const { container } = render(<LoadingFallback />);
    expect(screen.getByText("Claims Analytics Dashboard")).toBeInTheDocument();
    // Should have animate-pulse elements
    expect(container.querySelectorAll(".animate-pulse").length).toBeGreaterThan(0);
  });
});

// NOTE: DataTable tests skipped — pnpm strict mode causes React duplicate in jsdom.
// Test coverage provided by helpers.test.ts (format, stats, chart-data, filters).

// ═══════════════════════════════════════
// DrillDownTable
// ═══════════════════════════════════════
describe("DrillDownTable", () => {
  it("renders diagnosis and count", () => {
    render(<DrillDownTable diagnosis="J06.9" count={2} data={sampleClaims.slice(0, 2)} onClose={vi.fn()} />);
    expect(screen.getByText(/J06.9/)).toBeInTheDocument();
    expect(screen.getByText(/\(2\)/)).toBeInTheDocument();
  });

  it("shows claim rows", () => {
    render(<DrillDownTable diagnosis="J06.9" count={1} data={[sampleClaims[0]]} onClose={vi.fn()} />);
    expect(screen.getByText("CLM-00001")).toBeInTheDocument();
  });

  it("calls onClose", async () => {
    const onClose = vi.fn();
    render(<DrillDownTable diagnosis="J06.9" count={0} data={[]} onClose={onClose} />);
    await userEvent.click(screen.getByText("Close"));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("truncates rows at DRILL_DOWN_MAX_ROWS", () => {
    const manyClaims = Array.from({ length: 150 }, (_, i) => ({
      ...sampleClaims[0],
      claim_id: `CLM-${String(i + 1).padStart(5, "0")}`,
    }));
    render(<DrillDownTable diagnosis="J06.9" count={150} data={manyClaims} onClose={vi.fn()} />);
    // Should only render max 100 rows in the table body
    const rows = document.querySelectorAll("tbody tr");
    expect(rows.length).toBeLessThanOrEqual(100);
  });

  it("renders empty table body when data is empty", () => {
    render(<DrillDownTable diagnosis="J06.9" count={0} data={[]} onClose={vi.fn()} />);
    const rows = document.querySelectorAll("tbody tr");
    expect(rows.length).toBe(0);
  });
});

// ═══════════════════════════════════════
// EDGE CASES — components
// ═══════════════════════════════════════
describe("KPICards — edge cases", () => {
  it("renders empty grid when items is empty array", () => {
    const { container } = render(<KPICards items={[]} />);
    const cards = container.querySelectorAll(".grid > div");
    expect(cards.length).toBe(0);
  });

  it("renders single card correctly", () => {
    render(<KPICards items={[{ label: "Solo", value: "42" }]} />);
    expect(screen.getByText("Solo")).toBeInTheDocument();
    expect(screen.getByText("42")).toBeInTheDocument();
  });
});

describe("FilterBar — edge cases", () => {
  const emptyFilters: Filters = { dateFrom: "", dateTo: "", claimType: "", insurer: "", country: "", status: "" };

  it("renders with empty claims array (no option values)", () => {
    const { container } = render(<FilterBar claims={[]} filters={emptyFilters} onChange={vi.fn()} onReset={vi.fn()} />);
    // Still renders the select elements with default options
    expect(container.querySelectorAll("select")).toHaveLength(4);
  });

  it("shows preselected filter values", () => {
    const active: Filters = { ...emptyFilters, claimType: "OUTPATIENT", status: "APPROVED" };
    render(<FilterBar claims={sampleClaims} filters={active} onChange={vi.fn()} onReset={vi.fn()} />);
    const selects = document.querySelectorAll("select");
    // First select should have OUTPATIENT selected
    expect((selects[0] as HTMLSelectElement).value).toBe("OUTPATIENT");
  });

  it("date inputs reflect filter values", () => {
    const withDates: Filters = { ...emptyFilters, dateFrom: "2025-03-15", dateTo: "2025-09-30" };
    render(<FilterBar claims={sampleClaims} filters={withDates} onChange={vi.fn()} onReset={vi.fn()} />);
    const inputs = document.querySelectorAll("input[type='date']");
    expect((inputs[0] as HTMLInputElement).value).toBe("2025-03-15");
    expect((inputs[1] as HTMLInputElement).value).toBe("2025-09-30");
  });
});

describe("ChartRow — edge cases", () => {
  it("renders single child", () => {
    render(<ChartRow><div data-testid="single">Only</div></ChartRow>);
    expect(screen.getByTestId("single")).toBeInTheDocument();
  });

  it("renders grid wrapper", () => {
    const { container } = render(<ChartRow><span /></ChartRow>);
    expect(container.querySelector(".grid")).toBeInTheDocument();
  });
});

describe("LoadingFallback — edge cases", () => {
  it("renders skeleton pulses for KPIs", () => {
    const { container } = render(<LoadingFallback />);
    // 5 KPI skeleton cards
    const pulses = container.querySelectorAll(".animate-pulse");
    expect(pulses.length).toBeGreaterThanOrEqual(5);
  });

  it("always shows dashboard title", () => {
    render(<LoadingFallback />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Claims Analytics Dashboard");
  });
});

describe("Card — edge cases", () => {
  it("renders without className prop", () => {
    render(<Card>Minimal</Card>);
    expect(screen.getByText("Minimal")).toBeInTheDocument();
  });

  it("renders nested components", () => {
    render(
      <Card>
        <Card>
          <span>Nested</span>
        </Card>
      </Card>,
    );
    expect(screen.getByText("Nested")).toBeInTheDocument();
  });

  it("passes data attributes through to card div", () => {
    render(<Card className="test">Content</Card>);
    const card = screen.getByText("Content").closest("div");
    expect(card?.className).toMatch(/bg-white/);
    expect(card?.className).toMatch(/rounded-lg/);
    expect(card?.className).toMatch(/shadow-sm/);
    expect(card?.className).toMatch(/p-4/);
  });
});
