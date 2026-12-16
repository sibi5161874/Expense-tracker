import { isRetryableMutationError } from "./retryableMutationError";

function postgrestError(code: string): Error {
  const error = new Error("Row level security prevented the request");
  error.name = "PostgrestError";
  (error as unknown as { code: string }).code = code;
  return error;
}

describe("isRetryableMutationError", () => {
  it("does not retry a PostgrestError — the server already rejected the request", () => {
    expect(isRetryableMutationError(postgrestError("42501"))).toBe(false);
    expect(isRetryableMutationError(postgrestError("23505"))).toBe(false);
  });

  it("retries a plain network-looking error", () => {
    expect(isRetryableMutationError(new TypeError("Network request failed"))).toBe(true);
    expect(isRetryableMutationError(new Error("Failed to fetch"))).toBe(true);
    const abort = new Error("Aborted");
    abort.name = "AbortError";
    expect(isRetryableMutationError(abort)).toBe(true);
  });

  it("retries anything that isn't a recognised server rejection, including non-Error throws", () => {
    expect(isRetryableMutationError("some string")).toBe(true);
    expect(isRetryableMutationError(undefined)).toBe(true);
    expect(isRetryableMutationError({ message: "plain object" })).toBe(true);
  });
});
