import assert from "node:assert/strict";
import test from "node:test";
import {
  FTSO_V3_TERM_TIERS,
  PAID_TIERS,
  VISITOR_BOND_TIERS,
  visitorBondTiers,
  withTermPreview,
} from "../src/lib/bondLot.js";
import {
  claimPositiveSaleWindowChunks,
  saleWindowClaimChunks,
} from "../src/lib/saleWindowRewards.js";
import { parseTermPreview } from "../src/lib/termPreview.js";
import { LOTS } from "./nftRewards.js";

const PREVIEW = JSON.stringify({
  chainId: 114,
  rpc: "https://coston2-api.flare.network/ext/C/rpc",
  tiers: {
    "v3-10k": {
      address: "0x0000000000000000000000000000000000000011",
      vault: "0x0000000000000000000000000000000000000012",
    },
    "v3-50k": {
      address: "0x0000000000000000000000000000000000000021",
      vault: "0x0000000000000000000000000000000000000022",
    },
    "v3-100k": {
      address: "0x0000000000000000000000000000000000000031",
      vault: "0x0000000000000000000000000000000000000032",
    },
  },
  saleWindowRewards: "0x0000000000000000000000000000000000000041",
});

test("FTSO V3 stays out of every public list while launch addresses are null", () => {
  assert.deepEqual(
    VISITOR_BOND_TIERS.filter((tier) => tier.series === "FTSO V3"),
    [],
  );
  assert.deepEqual(
    PAID_TIERS.filter((tier) => tier.series === "FTSO V3"),
    [],
  );
  assert.deepEqual(
    LOTS.filter((lot) => lot.slug.startsWith("v3-")),
    [],
  );
});

test("FTSO V3 tiers and rewards address are available through term preview", () => {
  const preview = parseTermPreview(PREVIEW, true);
  assert.ok(preview);
  assert.equal(
    preview.saleWindowRewards,
    "0x0000000000000000000000000000000000000041",
  );
  const visiblePreviewTiers = visitorBondTiers(
    FTSO_V3_TERM_TIERS.map((tier) => withTermPreview(tier, preview)),
    preview.saleWindowRewards,
  );
  assert.deepEqual(
    visiblePreviewTiers.map((tier) => tier.key),
    ["v3-10k", "v3-50k", "v3-100k"],
  );
  assert.ok(visiblePreviewTiers.every((tier) => tier.address && tier.vault));
});

test("sale-window claims split 45 ids into 20, 20, 5 and skip a zero chunk", async () => {
  const tokenIds = Array.from({ length: 45 }, (_, index) => BigInt(index + 1));
  assert.deepEqual(
    saleWindowClaimChunks(tokenIds).map((chunk) => chunk.length),
    [20, 20, 5],
  );

  const reads: number[] = [];
  const writes: number[] = [];
  const claimed = await claimPositiveSaleWindowChunks(
    tokenIds,
    async (chunk) => {
      reads.push(chunk.length);
      return reads.length === 2 ? 0n : 1n;
    },
    async (chunk) => {
      writes.push(chunk.length);
    },
  );

  assert.deepEqual(reads, [20, 20, 5]);
  assert.deepEqual(writes, [20, 5]);
  assert.deepEqual(claimed.map((chunk) => chunk.length), [20, 5]);
});
