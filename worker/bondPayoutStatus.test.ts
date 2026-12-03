import assert from "node:assert/strict";
import test from "node:test";
import { CURRENT_LOT } from "../src/lib/bondLot.js";
import { bondRewardStatus, epochEndTs } from "../src/lib/rewards.js";

process.env.TZ = "America/Chicago";

const HOUR_MS = 3_600_000;

test("epoch 455 ends at the measured Flare mainnet timestamp", () => {
  assert.equal(epochEndTs(455), 1_796_324_400);
});

test("only the three FTSO 1 term tiers declare their first paid epoch", () => {
  assert.deepEqual(
    CURRENT_LOT.tiers
      .filter((tier) => tier.firstPaidEpoch != null)
      .map((tier) => [tier.key, tier.firstPaidEpoch]),
    [
      ["s2-10k", 455],
      ["s2-50k", 455],
      ["s2-100k", 455],
    ],
  );
});

test("first payout status uses the local payout-window date before the window", () => {
  const endMs = epochEndTs(455) * 1_000;

  assert.equal(
    bondRewardStatus({ key: "s2-10k", firstPaidEpoch: 455 }, false, endMs),
    "First payout expected Fri Dec 4",
  );
});

test("first payout status shows both local dates when the window crosses midnight", () => {
  const endMs = epochEndTs(456) * 1_000;

  assert.equal(
    bondRewardStatus({ key: "s2-50k", firstPaidEpoch: 456 }, false, endMs),
    "First payout expected Mon Dec 7–Tue Dec 8",
  );
});

test("a tier earns normally once its first payout window has ended", () => {
  const afterWindow = epochEndTs(455) * 1_000 + 31 * HOUR_MS;

  assert.equal(
    bondRewardStatus({ key: "s2-100k", firstPaidEpoch: 455 }, false, afterWindow),
    "Earning rewards every 3.5 days",
  );
});

test("unclaimed rewards take priority over every other tier state", () => {
  assert.equal(
    bondRewardStatus(
      { key: "s2-10k", firstPaidEpoch: 455 },
      true,
      epochEndTs(455) * 1_000 + 31 * HOUR_MS,
    ),
    "Ready to claim",
  );
});

test("an FTSO 2 tier without a first paid epoch explains when rewards start", () => {
  assert.equal(
    bondRewardStatus({ key: "f2-10k" }, false, Date.UTC(2026, 11, 3)),
    "Rewards start the reward period after you mint",
  );
});

test("a share tier without a first paid epoch reports ongoing earnings", () => {
  assert.equal(
    bondRewardStatus({ key: "tier-a" }, false, Date.UTC(2026, 11, 3)),
    "Earning rewards every 3.5 days",
  );
});
