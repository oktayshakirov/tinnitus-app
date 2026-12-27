import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { saved } from "./setup";
import {
  buildWidgetData,
  computeStreak,
  dateKey,
  editingDayAfterMidnight,
  factorImpact,
  last7Levels,
  levelMeta,
  loadEntries,
  mostCommonFactor,
  saveEntry,
  type CheckinMap,
} from "../services/checkin";
import { addCustomFactor, removeCustomFactor } from "../services/customFactors";

const today = new Date(2026, 5, 15, 9);
const entry = (level: number, ...factors: string[]) => ({ level, factors });

beforeEach(() => saved.clear());

test("an app left open overnight writes to the new day, not over yesterday", () => {
  const [yesterday, next] = ["2026-06-14", "2026-06-15"];
  assert.equal(editingDayAfterMidnight(yesterday, yesterday, next), next);
});

test("a past day picked from the calendar stays open after midnight", () => {
  assert.equal(
    editingDayAfterMidnight("2026-06-10", "2026-06-14", "2026-06-15"),
    "2026-06-10"
  );
});

test("a day is the user's own calendar day, not UTC", () => {
  assert.equal(dateKey(new Date(2026, 0, 5, 0, 1)), "2026-01-05");
  assert.equal(dateKey(new Date(2026, 0, 5, 23, 59)), "2026-01-05");
});

test("the streak survives until the day is really over", () => {
  const entries: CheckinMap = {
    "2026-06-12": entry(2),
    "2026-06-13": entry(3),
    "2026-06-14": entry(3),
  };
  assert.equal(computeStreak(entries, today), 3);
  assert.equal(computeStreak({ ...entries, "2026-06-15": entry(1) }, today), 4);
});

test("a missed day ends the streak", () => {
  const entries: CheckinMap = { "2026-06-12": entry(2), "2026-06-13": entry(3) };
  assert.equal(computeStreak(entries, today), 0);
  assert.equal(computeStreak({}, today), 0);
});

test("the streak counts across a month and a clock change", () => {
  const entries: CheckinMap = {};
  for (let i = 0; i < 40; i += 1) entries[dateKey(new Date(2026, 3, 10 - i))] = entry(2);
  assert.equal(computeStreak(entries, new Date(2026, 3, 10, 0, 30)), 40);
});

test("the week chart is oldest first, with 0 for days without an entry", () => {
  const entries: CheckinMap = { "2026-06-09": entry(5), "2026-06-15": entry(1) };
  assert.deepEqual(last7Levels(entries, today), [5, 0, 0, 0, 0, 0, 1]);
});

test("the most common factor only looks at the asked days", () => {
  const entries: CheckinMap = {
    "2026-06-15": entry(3, "Stress"),
    "2026-06-14": entry(3, "Stress", "Caffeine"),
    "2026-01-01": entry(3, "Caffeine"),
    "2026-01-02": entry(3, "Caffeine"),
  };
  assert.equal(mostCommonFactor(entries, 30, today), "Stress");
  assert.equal(mostCommonFactor({}, 30, today), null);
});

test("a factor's effect compares days with it to days without it", () => {
  const entries: CheckinMap = {
    "2026-06-15": entry(4, "Poor sleep"),
    "2026-06-14": entry(4, "Poor sleep"),
    "2026-06-13": entry(4, "Poor sleep", "Caffeine"),
    "2026-06-12": entry(2),
    "2026-06-11": entry(2),
  };
  // Caffeine was noted once, too rarely to say anything about it.
  assert.deepEqual(factorImpact(entries, 90, today), [
    { factor: "Poor sleep", count: 3, avgLevelWith: 4, avgLevelWithout: 2, deltaPercent: 100 },
  ]);
});

test("a factor noted every day has nothing to compare with", () => {
  const entries: CheckinMap = {
    "2026-06-15": entry(4, "Stress"),
    "2026-06-14": entry(4, "Stress"),
    "2026-06-13": entry(4, "Stress"),
  };
  assert.deepEqual(factorImpact(entries, 90, today), []);
});

test("levels outside 1 to 5 use the nearest one", () => {
  assert.equal(levelMeta(0).label, "Quiet");
  assert.equal(levelMeta(9).label, "Severe");
});

test("entries are saved and feed the widget", async () => {
  await saveEntry(dateKey(), entry(3, "Stress"));
  const widget = await buildWidgetData();
  assert.equal(widget.streak, 1);
  assert.equal(widget.todayLevel, 3);
  assert.equal(widget.last7.at(-1), 3);
});

test("a failed read never replaces the diary with one entry", async (t) => {
  await saveEntry("2026-06-14", entry(2));
  const read = t.mock.method(saved, "get", () => {
    throw new Error("storage not available");
  });
  await assert.rejects(saveEntry("2026-06-15", entry(4)));
  read.mock.restore();
  assert.deepEqual(Object.keys(await loadEntries()), ["2026-06-14"]);
});

test("damaged storage starts empty instead of crashing", async () => {
  saved.set("checkin_entries", "{broken");
  assert.deepEqual(await loadEntries(), {});
});

test("own factors: no blanks, no doubles, at most twelve", async () => {
  assert.equal((await addCustomFactor("   ", [])).error, "empty");
  assert.equal((await addCustomFactor("stress", [])).error, "duplicate");
  assert.equal((await addCustomFactor("Tea", ["tea"])).error, "duplicate");
  const full = Array.from({ length: 12 }, (_, i) => `F${i}`);
  assert.equal((await addCustomFactor("One more", full)).error, "limit");
  assert.deepEqual((await addCustomFactor(" Tea ", [])).factors, ["Tea"]);
  assert.deepEqual(await removeCustomFactor("Tea", ["Tea", "Wind"]), ["Wind"]);
});
