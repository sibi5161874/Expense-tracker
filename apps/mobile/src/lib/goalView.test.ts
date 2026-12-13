import { goalIconKey, goalStatusLabel, orderGoals } from "./goalView";

const goal = (id: string, priority: string, target_date: string, saved = 0, target = 100) => ({
  id,
  priority,
  target_date,
  saved_amount: saved,
  target_amount: target,
});

describe("goalIconKey", () => {
  it("prefers the name over the category", () => {
    expect(goalIconKey("Konkan trip", "Other")).toBe("plane");
    expect(goalIconKey("Workstation", "Gadgets")).toBe("laptop");
    expect(goalIconKey("Parents health", "Health")).toBe("health");
    expect(goalIconKey("Scary movie fund", "Other")).toBe("target");
  });

  it("falls back to the category, then a target", () => {
    expect(goalIconKey("Rainy day", "Other")).toBe("shield");
    expect(goalIconKey("Something", "Home")).toBe("home");
    expect(goalIconKey("Something", "Misc")).toBe("target");
  });
});

describe("orderGoals", () => {
  it("puts unfinished, high-priority, nearest goals first", () => {
    const ordered = orderGoals([
      goal("done", "High", "2026-01-01", 100, 100),
      goal("low", "Low", "2026-02-01"),
      goal("high-late", "High", "2028-01-01"),
      goal("high-soon", "High", "2027-01-01"),
    ]);
    expect(ordered.map((g) => g.id)).toEqual(["high-soon", "high-late", "low", "done"]);
  });
});

it("sentence-cases status labels", () => {
  expect(goalStatusLabel("On Track")).toBe("On track");
});
