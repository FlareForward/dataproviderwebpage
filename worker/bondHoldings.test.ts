import assert from "node:assert/strict";
import test from "node:test";
import { parseUnits } from "viem";
import { sumBondHoldings } from "../src/lib/bondHoldings.js";

const flr = (n: string) => parseUnits(n, 18);

test("sums held x mintPrice across lots and counts NFTs and lots", () => {
  const total = sumBondHoldings([
    { held: 6n, priceWei: flr("10000") },
    { held: 0n, priceWei: flr("2500") },
    { held: 7n, priceWei: flr("2500") },
    { held: 1n, priceWei: flr("1000000") },
  ]);
  assert.equal(total.count, 14);
  assert.equal(total.lots, 3);
  assert.equal(total.principalWei, flr("1077500"));
  assert.equal(total.complete, true);
});

test("an empty wallet is a complete zero", () => {
  const total = sumBondHoldings([
    { held: 0n, priceWei: flr("10000") },
    { held: 0n, priceWei: undefined },
  ]);
  assert.deepEqual(total, { count: 0, lots: 0, principalWei: 0n, complete: true });
});

test("a missing balance or a missing price on a held lot marks the total incomplete", () => {
  assert.equal(sumBondHoldings([{ held: undefined, priceWei: flr("1") }]).complete, false);
  const missingPrice = sumBondHoldings([
    { held: 2n, priceWei: undefined },
    { held: 1n, priceWei: flr("10000") },
  ]);
  assert.equal(missingPrice.complete, false);
  assert.equal(missingPrice.count, 3);
  assert.equal(missingPrice.principalWei, flr("10000"));
});
