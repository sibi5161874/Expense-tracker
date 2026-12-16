import { withTimeout } from "./withTimeout";

describe("withTimeout", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it("resolves with the real value when the promise settles before the timeout", async () => {
    const result = withTimeout(Promise.resolve("real"), 5000, "fallback");
    await Promise.resolve(); // let the microtask queue flush
    jest.advanceTimersByTime(0);
    await expect(result).resolves.toBe("real");
  });

  it("resolves with the fallback instead of rejecting when the promise rejects", async () => {
    const rejecting = Promise.reject(new Error("network down"));
    const result = withTimeout(rejecting, 5000, "fallback");
    jest.advanceTimersByTime(0);
    await expect(result).resolves.toBe("fallback");
  });

  it("resolves with the fallback once the timeout elapses, even if the promise never settles", async () => {
    const neverSettles = new Promise<string>(() => {});
    const result = withTimeout(neverSettles, 5000, "fallback");
    jest.advanceTimersByTime(5000);
    await expect(result).resolves.toBe("fallback");
  });

  it("ignores a late resolution after the timeout already fired", async () => {
    let resolveLate!: (value: string) => void;
    const late = new Promise<string>((resolve) => {
      resolveLate = resolve;
    });
    const result = withTimeout(late, 1000, "fallback");
    jest.advanceTimersByTime(1000);
    resolveLate("too late");
    await expect(result).resolves.toBe("fallback");
  });
});
