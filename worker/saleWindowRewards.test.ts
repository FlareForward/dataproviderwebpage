import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import {
  FTSO2_TERM_TIERS,
  PAID_TIERS,
  VISITOR_BOND_TIERS,
  visitorBondTiers,
  withTermPreview,
} from "../src/lib/bondLot.js";
import {
  claimPositiveSaleWindowChunks,
  saleWindowClaimChunks,
} from "../src/lib/saleWindowRewards.js";
import { formatFtso2LaunchNotice, getFtso2LaunchState } from "../src/lib/ftso2Copy.js";
import { parseTermPreview } from "../src/lib/termPreview.js";
import { LOTS } from "./nftRewards.js";

const PREVIEW = JSON.stringify({
  chainId: 114,
  rpc: "https://coston2-api.flare.network/ext/C/rpc",
  tiers: {
    "f2-10k": {
      address: "0x0000000000000000000000000000000000000011",
      vault: "0x0000000000000000000000000000000000000012",
    },
    "f2-50k": {
      address: "0x0000000000000000000000000000000000000021",
      vault: "0x0000000000000000000000000000000000000022",
    },
    "f2-100k": {
      address: "0x0000000000000000000000000000000000000031",
      vault: "0x0000000000000000000000000000000000000032",
    },
  },
  saleWindowRewards: "0x0000000000000000000000000000000000000041",
});

test("FTSO 2 is public with its mainnet addresses, and stays out of the paid lists until a distributor is wired", () => {
  const live = VISITOR_BOND_TIERS.filter((tier) => tier.series === "FTSO 2");
  assert.deepEqual(
    live.map((tier) => tier.key),
    ["f2-10k", "f2-50k", "f2-100k"],
  );
  assert.ok(live.every((tier) => tier.address && tier.vault));
  // Jon's distributor is wired only after a tier's sale closes (rule of Oct 27 2026).
  assert.deepEqual(
    PAID_TIERS.filter((tier) => tier.series === "FTSO 2"),
    [],
  );
  assert.deepEqual(
    LOTS.filter((lot) => lot.slug.startsWith("f2-")),
    [],
  );
});

test("FTSO 2 tiers and rewards address are available through term preview", () => {
  const preview = parseTermPreview(PREVIEW, true);
  assert.ok(preview);
  assert.equal(
    preview.saleWindowRewards,
    "0x0000000000000000000000000000000000000041",
  );
  const visiblePreviewTiers = visitorBondTiers(
    FTSO2_TERM_TIERS.map((tier) => withTermPreview(tier, preview)),
    preview.saleWindowRewards,
  );
  assert.deepEqual(
    visiblePreviewTiers.map((tier) => tier.key),
    ["f2-10k", "f2-50k", "f2-100k"],
  );
  assert.ok(visiblePreviewTiers.every((tier) => tier.address && tier.vault));
});

test("FTSO 2 launch notice has off, scheduled, and launching states at a fixed clock", () => {
  const now = Date.UTC(2026, 10, 30, 18, 0, 0) / 1000;
  assert.equal(getFtso2LaunchState(null, false, now), null);
  const scheduled = getFtso2LaunchState(now + 86_400, false, now);
  assert.deepEqual(scheduled, {
    status: "scheduled",
    launchAt: now + 86_400,
  });
  assert.ok(scheduled);
  assert.match(
    formatFtso2LaunchNotice(scheduled),
    /^Goal reached\. FTSO 2 launches .+\. The sale stays open until then\.$/,
  );
  const launching = getFtso2LaunchState(now - 1, false, now);
  assert.deepEqual(launching, { status: "launching" });
  assert.ok(launching);
  assert.equal(formatFtso2LaunchNotice(launching), "FTSO 2 is launching.");
  assert.equal(getFtso2LaunchState(now + 86_400, true, now), null);
});

function sourceFiles(root: string): string[] {
  return readdirSync(root, { withFileTypes: true }).flatMap((entry) => {
    const path = join(root, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return /\.(?:ts|tsx)$/.test(entry.name) && !entry.name.endsWith(".test.ts") ? [path] : [];
  });
}

test("visitor-facing source contains no validator-version names", () => {
  const files = [
    ...sourceFiles("src"),
    ...sourceFiles("worker"),
    "public/bonds/ftso-2-10k.json",
    "public/bonds/ftso-2-50k.json",
    "public/bonds/ftso-2-100k.json",
  ];
  const forbidden = /FTSO V(?:1|2|3)|FTSO 3/;
  const violations = files.filter((file) => forbidden.test(readFileSync(file, "utf8")));
  assert.deepEqual(violations, []);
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
