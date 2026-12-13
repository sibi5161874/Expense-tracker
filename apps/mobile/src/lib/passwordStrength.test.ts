import { scorePassword } from "./passwordStrength";

describe("scorePassword", () => {
  it("reports nothing for an empty value", () => {
    expect(scorePassword("")).toEqual({ score: 0, strength: "empty", label: "" });
  });

  it("never calls a password under 8 characters fair, even with variety", () => {
    expect(scorePassword("Ab1!xy").strength).toBe("tooShort");
  });

  it("rates 8+ characters with two signals as fair", () => {
    expect(scorePassword("abcdefgh1").strength).toBe("fair");
  });

  it("rates long mixed-case passwords with a symbol as strong", () => {
    const result = scorePassword("KashMap@2026");
    expect(result.strength).toBe("strong");
    expect(result.score).toBe(4);
  });
});
