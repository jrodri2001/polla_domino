// Run with `npm test`.
import assert from "node:assert/strict";
import { test } from "node:test";
import { drawSalidor } from "./salidor.ts";

const table = ["a", "b", "c", "d"] as const;

test("each of the four players can be drawn", () => {
  assert.deepEqual([0, 1, 2, 3].map((n) => drawSalidor(table, () => n)), ["a", "b", "c", "d"]);
});

test("every player has the same chance", () => {
  const counts = new Map<string, number>();
  for (let i = 0; i < 40_000; i++) {
    const p = drawSalidor(table);
    counts.set(p, (counts.get(p) ?? 0) + 1);
  }
  assert.equal(counts.size, 4);
  for (const n of counts.values()) assert.ok(Math.abs(n - 10_000) < 600, `${n} of 40000`);
});
