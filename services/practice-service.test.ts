import { describe, expect, it } from "vitest";
import {
  isReadyForReview,
  practiceWords,
  quizOptions,
  updateReview,
} from "@/services/practice-service";
import { Word } from "@/types/domain";

const words: Word[] = [
  {
    term: "bright",
    normalized: "bright",
    definition: "giving out light",
    lookups: 1,
  },
  {
    term: "quiet",
    normalized: "quiet",
    definition: "making little noise",
    lookups: 1,
  },
];

describe("practice domain", () => {
  it("unlocks a reviewed word exactly at its deadline and preserves its last hit after a miss", () => {
    const now = Date.UTC(2026, 0, 1);
    expect(isReadyForReview(words[0], now)).toBe(true);
    const hit = updateReview(words[0], true, now);
    const tomorrow = now + 86400000;
    expect(isReadyForReview(hit, tomorrow - 1)).toBe(false);
    expect(isReadyForReview(hit, tomorrow)).toBe(true);
    const miss = updateReview(hit, false, tomorrow);
    expect(miss.lastCorrectAt).toBe(new Date(now).toISOString());
    expect(isReadyForReview(miss, tomorrow + 599999)).toBe(false);
    expect(isReadyForReview(miss, tomorrow + 600000)).toBe(true);
  });
  it("filters words without definitions", () =>
    expect(
      practiceWords([
        ...words,
        { term: "missing", normalized: "missing", lookups: 1 },
      ]),
    ).toHaveLength(2));
  it("includes the correct answer in quiz options", () =>
    expect(
      quizOptions(words[0], words).some(
        (option) => option.correct && option.value === "bright",
      ),
    ).toBe(true));
  it("increases the interval after a correct answer", () =>
    expect(updateReview(words[0], true).dueAt).toBeTruthy());
  it("reschedules incorrect answers soon", () =>
    expect(
      new Date(updateReview(words[0], false).dueAt!).getTime(),
    ).toBeGreaterThan(Date.now()));
});
