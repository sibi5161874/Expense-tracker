import { snapToStep } from "./SliderField";

describe("snapToStep", () => {
  it("clamps to the range and snaps to the step without float dust", () => {
    expect(snapToStep(12.26, 1, 30, 0.5)).toBe(12.5);
    expect(snapToStep(0.1 + 0.2, 0, 1, 0.1)).toBe(0.3);
    expect(snapToStep(-50, 500, 200000, 500)).toBe(500);
    expect(snapToStep(999999, 500, 200000, 500)).toBe(200000);
    expect(snapToStep(14_760, 500, 200000, 500)).toBe(15000);
  });
});
