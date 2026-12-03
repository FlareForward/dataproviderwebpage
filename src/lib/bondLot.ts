/**
 * FlareForward Bonds: lot contract config + ABI.
 *
 * The lot contract is `BondSeriesLot` (repo: ~/nft-bond-series). Terms are
 * immutable: `maxSupply` and `mintPrice` are constructor immutables and
 * `closeMint()` is one-way, so what the page reads is what a buyer gets. The
 * page derives everything from chain reads, never from hardcoded numbers,
 * so it cannot drift from the contract.
 */
import { ADDRESS_RE, TERM_PREVIEW, type TermPreviewConfig } from "./termPreview.js";

/** Minimal ABI: only what the storefront reads and calls. */
export const bondLotAbi = [
  {
    type: "function",
    name: "maxSupply",
    stateMutability: "view",
    inputs: [],
    outputs: [{ type: "uint256" }],
  },
  {
    type: "function",
    name: "totalSupply",
    stateMutability: "view",
    inputs: [],
    outputs: [{ type: "uint256" }],
  },
  {
    type: "function",
    name: "mintPrice",
    stateMutability: "view",
    inputs: [],
    outputs: [{ type: "uint256" }],
  },
  {
    type: "function",
    name: "mintOpen",
    stateMutability: "view",
    inputs: [],
    outputs: [{ type: "bool" }],
  },
  {
    type: "function",
    name: "finalSupply",
    stateMutability: "view",
    inputs: [],
    outputs: [{ type: "uint256" }],
  },
  {
    type: "function",
    name: "balanceOf",
    stateMutability: "view",
    inputs: [{ type: "address" }],
    outputs: [{ type: "uint256" }],
  },
  {
    type: "function",
    name: "mint",
    stateMutability: "payable",
    inputs: [{ name: "quantity", type: "uint256" }],
    outputs: [],
  },
  // ERC721Enumerable — lets the site list a wallet's tokens straight from the
  // contract, with no dependence on a third-party NFT indexer.
  {
    type: "function",
    name: "tokenOfOwnerByIndex",
    stateMutability: "view",
    inputs: [{ type: "address" }, { type: "uint256" }],
    outputs: [{ type: "uint256" }],
  },
] as const;

/** Minimal ABI for the 12 month bonds funding the first validator. */
export const termBondAbi = [
  {
    type: "function",
    name: "isMintOpen",
    stateMutability: "view",
    inputs: [],
    outputs: [{ type: "bool" }],
  },
  {
    type: "function",
    name: "mintDeadline",
    stateMutability: "view",
    inputs: [],
    outputs: [{ type: "uint64" }],
  },
  {
    type: "function",
    name: "bondExpiry",
    stateMutability: "view",
    inputs: [],
    outputs: [{ type: "uint64" }],
  },
  {
    type: "function",
    name: "bondVault",
    stateMutability: "view",
    inputs: [],
    outputs: [{ type: "address" }],
  },
  {
    type: "function",
    name: "saleClosed",
    stateMutability: "view",
    inputs: [],
    outputs: [{ type: "bool" }],
  },
  {
    type: "function",
    name: "mintPrice",
    stateMutability: "view",
    inputs: [],
    outputs: [{ type: "uint256" }],
  },
  {
    type: "function",
    name: "maxSupply",
    stateMutability: "view",
    inputs: [],
    outputs: [{ type: "uint256" }],
  },
  {
    type: "function",
    name: "totalSupply",
    stateMutability: "view",
    inputs: [],
    outputs: [{ type: "uint256" }],
  },
  {
    type: "function",
    name: "balanceOf",
    stateMutability: "view",
    inputs: [{ type: "address" }],
    outputs: [{ type: "uint256" }],
  },
  {
    type: "function",
    name: "tokenOfOwnerByIndex",
    stateMutability: "view",
    inputs: [{ type: "address" }, { type: "uint256" }],
    outputs: [{ type: "uint256" }],
  },
  {
    type: "function",
    name: "mint",
    stateMutability: "payable",
    inputs: [{ name: "quantity", type: "uint256" }],
    outputs: [],
  },
  {
    type: "function",
    name: "burn",
    stateMutability: "nonpayable",
    inputs: [{ name: "tokenId", type: "uint256" }],
    outputs: [{ type: "uint256" }],
  },
] as const;

/** Minimal ABI for a term-bond vault. */
export const bondVaultAbi = [
  {
    type: "function",
    name: "distributionFinalized",
    stateMutability: "view",
    inputs: [],
    outputs: [{ type: "bool" }],
  },
  {
    type: "function",
    name: "payoutPerToken",
    stateMutability: "view",
    inputs: [],
    outputs: [{ type: "uint256" }],
  },
  {
    type: "function",
    name: "claimableForToken",
    stateMutability: "view",
    inputs: [{ type: "uint256" }],
    outputs: [{ type: "uint256" }],
  },
  {
    type: "function",
    name: "totalAssets",
    stateMutability: "view",
    inputs: [],
    outputs: [{ type: "uint256" }],
  },
  {
    type: "function",
    name: "expiry",
    stateMutability: "view",
    inputs: [],
    outputs: [{ type: "uint64" }],
  },
  {
    type: "function",
    name: "emergencyReleased",
    stateMutability: "view",
    inputs: [],
    outputs: [{ type: "bool" }],
  },
] as const;

/** Sale-window delegation rewards paid to FTSO 2 holders in WFLR. */
export const ftso2SaleWindowRewardsAbi = [
  {
    type: "function",
    name: "claim",
    stateMutability: "nonpayable",
    inputs: [
      { name: "bond", type: "address" },
      { name: "tokenIds", type: "uint256[]" },
    ],
    outputs: [{ name: "paid", type: "uint256" }],
  },
  {
    type: "function",
    name: "claimable",
    stateMutability: "view",
    inputs: [
      { name: "bond", type: "address" },
      { name: "tokenId", type: "uint256" },
    ],
    outputs: [{ type: "uint256" }],
  },
  {
    type: "function",
    name: "claimableMany",
    stateMutability: "view",
    inputs: [
      { name: "bond", type: "address" },
      { name: "tokenIds", type: "uint256[]" },
    ],
    outputs: [{ name: "total", type: "uint256" }],
  },
  {
    type: "function",
    name: "releaseCount",
    stateMutability: "view",
    inputs: [{ name: "bond", type: "address" }],
    outputs: [{ type: "uint256" }],
  },
  {
    type: "function",
    name: "releaseAt",
    stateMutability: "view",
    inputs: [
      { name: "bond", type: "address" },
      { name: "index", type: "uint256" },
    ],
    outputs: [
      { name: "cutOff", type: "uint256" },
      { name: "amountPerBond", type: "uint256" },
    ],
  },
  {
    type: "function",
    name: "claimedThrough",
    stateMutability: "view",
    inputs: [
      { name: "bond", type: "address" },
      { name: "tokenId", type: "uint256" },
    ],
    outputs: [{ type: "uint256" }],
  },
  {
    type: "function",
    name: "totalOwed",
    stateMutability: "view",
    inputs: [],
    outputs: [{ type: "uint256" }],
  },
  { type: "error", name: "NothingToClaim", inputs: [] },
  {
    type: "error",
    name: "NotBondOwner",
    inputs: [
      { name: "bond", type: "address" },
      { name: "tokenId", type: "uint256" },
      { name: "caller", type: "address" },
      { name: "owner", type: "address" },
    ],
  },
] as const;

/** Contract-enforced cap on a single mint call. */
export const MAX_BATCH_MINT = 25;

/** Holder payouts from a distributor are always in WFLR. */
export const WFLR_ADDRESS = "0x1D80c49BbBCd1C0911346656B529DF9E5c2F783d" as const;

/**
 * The slice of Jon's RoyaltyDistributor ABI a holder needs. Selectors were
 * validated against the deployed bytecode (see worker/nftRewards.ts) and the
 * claim path was run end to end on mainnet dust lots on 2026-08-12 and 09-15.
 *
 *   claimable(id, token) = (cumulativeRewardPerToken(token)
 *                           - lastClaimedCumulativeReward(id, token)) / PRECISION
 *
 * Accounting is lazy: funds that arrive at the distributor are not reflected in
 * cumulativeRewardPerToken until someone calls processAccumulatedERC20Payments.
 * claimRewards reverts (0xbaf3f0f7) when nothing is owed, so never send it
 * with a computed claimable of zero.
 */
export const distributorAbi = [
  {
    type: "function",
    name: "totalTokenSupply",
    stateMutability: "view",
    inputs: [],
    outputs: [{ type: "uint256" }],
  },
  {
    type: "function",
    name: "PRECISION",
    stateMutability: "view",
    inputs: [],
    outputs: [{ type: "uint256" }],
  },
  {
    type: "function",
    name: "paused",
    stateMutability: "view",
    inputs: [],
    outputs: [{ type: "bool" }],
  },
  {
    type: "function",
    name: "cumulativeRewardPerToken",
    stateMutability: "view",
    inputs: [{ type: "address" }],
    outputs: [{ type: "uint256" }],
  },
  {
    type: "function",
    name: "lastClaimedCumulativeReward",
    stateMutability: "view",
    inputs: [{ type: "uint256" }, { type: "address" }],
    outputs: [{ type: "uint256" }],
  },
  {
    // Balance the distributor has already credited to holders. Anything above
    // it is a release that arrived and has not been processed yet (verified on
    // a mainnet fork 2026-09-24: 0 after poke, 0 after claim, +release after a
    // new send).
    type: "function",
    name: "lastKnownBalance",
    stateMutability: "view",
    inputs: [{ type: "address" }],
    outputs: [{ type: "uint256" }],
  },
  {
    type: "function",
    name: "processAccumulatedERC20Payments",
    stateMutability: "nonpayable",
    inputs: [{ type: "address[]", name: "erc20Tokens" }],
    outputs: [],
  },
  {
    type: "function",
    name: "claimRewards",
    stateMutability: "nonpayable",
    inputs: [
      { type: "uint256[]", name: "tokenIds" },
      { type: "address[]", name: "paymentTokens" },
    ],
    outputs: [],
  },
] as const;

export interface BondTier {
  key: string;
  /** FTSO node this tier belongs to. */
  series: "FTSO 1" | "FTSO 1 · 12 month bonds" | "FTSO 2";
  /** First reward epoch whose payout includes this tier. */
  firstPaidEpoch?: number;
  /** Share tiers are perpetual; term tiers redeem at maturity. */
  kind?: "share" | "term";
  /** Display name for the tier. */
  name: string;
  /** Deployed NFT address, or null until the tier is deployed. */
  address: `0x${string}` | null;
  /** Term vault address, or null until the tier is deployed. */
  vault?: `0x${string}` | null;
  /**
   * The lot's RoyaltyDistributor (VeriGuard rails), deployed only AFTER the lot
   * closes with totalTokenSupply = the final minted count. Null while the lot
   * is open: an open lot has no payout contract and its Claim stays shut.
   */
  distributor?: `0x${string}` | null;
  /** One line on who this tier is for. */
  blurb: string;
  /**
   * IPFS CID of the tier's artwork — the same image referenced by the token
   * metadata this lot was deployed with, so the card shows exactly what a
   * buyer receives. Sourced from config rather than the contract because
   * `tokenURI()` reverts for a token that doesn't exist yet, and a lot with
   * nothing minted has no token to read.
   */
  imageCid: string;
  /** Static launch terms for a term tier before its contracts are deployed. */
  terms?: { priceFlr: number; supply: number; termMonths: 12 };
}

/** Public IPFS gateway used for artwork. */
export const IPFS_GATEWAY = "https://gateway.pinata.cloud/ipfs";

export interface BondLotConfig {
  /** e.g. "Lot 1" */
  label: string;
  tiers: BondTier[];
}

export function tierKind(tier: BondTier): "share" | "term" {
  return tier.kind ?? "share";
}

export function isShareTier(tier: BondTier): tier is BondTier & { kind?: "share" } {
  return tierKind(tier) === "share";
}

export function isTermTier(tier: BondTier): tier is BondTier & { kind: "term" } {
  return tierKind(tier) === "term";
}

/** The Lot 2 artwork, still used by Lot 3. The first term lot used it until its own art arrived. */
const LOT2_ART_CID = "bafkreidevzhlpgczv3xt7nksocfigjckrshffwdtwmoejkyrxadkqezxie";

/**
 * First-validator term-bond artwork from Whale, pinned on the FlareForward Pinata gateway (2026-09-30).
 * Keep these equal to the `image_ipfs` CIDs in public/bonds/starship2-*.json.
 */
const STARSHIP2_ART_CID = {
  // In Whale's numbering order: 003, 004, 005 from the smallest tier up.
  "s2-10k": "bafybeiaxbbjjlqtpjkzwdzqbm4jny5ksqvs5vndywortlhsoepb3bmfu34", // 003, whale surfacing
  "s2-50k": "bafybeicxpbg4n6ofzekn6rofzf46nhvpce63sjecz2gwbsuhztzjol375a", // 004, whale tail
  "s2-100k": "bafybeibtowcpvbaa3avnzdyy52hbauk77w4s2htccbzvr72hqxe35x4gju", // 005, underwater whale
} as const;

/**
 * FTSO 2 artwork from Whale, pinned on the FlareForward Pinata gateway (2026-12-02).
 * Keep these equal to the `image_ipfs` CIDs in public/bonds/ftso-2-*.json.
 */
const FTSO2_ART_CID = {
  // In Whale's numbering order: 007, 008, 009 from the smallest tier up.
  "f2-10k": "bafkreigyothito7uzsumiz5mj2e3nncxo7ovtxvzq6jeoioim7es5uuokm", // 007, dolphin pod
  "f2-50k": "bafkreia5ubpok3wg4rytyfo7i3k4tujvuluwtrvz64w73b7s6wpri2wrya", // 008, four whales surfacing
  "f2-100k": "bafkreiaaiemhn45dnmrqi3de7d33iet2ygczu5lbpuiwduc2shdyi73cda", // 009, whale breaching
} as const;

export function withTermPreview(
  tier: BondTier,
  preview: TermPreviewConfig | null = TERM_PREVIEW,
): BondTier {
  if (tier.kind !== "term") return tier;
  const previewTier = preview?.tiers[tier.key];
  return previewTier
    ? { ...tier, address: previewTier.address, vault: previewTier.vault }
    : tier;
}

const STARSHIP2_TERM_TIERS: BondTier[] = [
  {
    key: "s2-10k",
    series: "FTSO 1 · 12 month bonds",
    firstPaidEpoch: 455,
    kind: "term",
    name: "FTSO 1 · 12 month bond · 10,000 FLR",
    // Deployed 2026-09-30 by the operations Trezor with the Bond Treasury Safe as owner,
    // admin, vault manager and only emergency signer. Addresses copied from the launch tool's
    // verified state, not typed.
    address: "0xe32F7E02475a100C0C22Da26A47b16cb904a770b",
    vault: "0xE4c96479529975a452EDa8e724a8F8DaAA15AeF8",
    distributor: "0x432ebe4Bb53a6f606EA6Ef23d768e449598EcECe",
    blurb: "A 12 month term bond funding the FTSO 1 validator.",
    imageCid: STARSHIP2_ART_CID["s2-10k"],
    terms: { priceFlr: 10_000, supply: 250, termMonths: 12 },
  },
  {
    key: "s2-50k",
    series: "FTSO 1 · 12 month bonds",
    firstPaidEpoch: 455,
    kind: "term",
    name: "FTSO 1 · 12 month bond · 50,000 FLR",
    // Deployed 2026-09-30 by the operations Trezor with the Bond Treasury Safe as owner,
    // admin, vault manager and only emergency signer. Addresses copied from the launch tool's
    // verified state, not typed.
    address: "0x3878b78AfbA836634d76B2905b38d856C07c07ba",
    vault: "0x53ED4c1Db2e66FB1D21b0581f8ddEB880f37bc6A",
    distributor: "0x511F01C8E602b36CAD2C4765e20B97B767FD2214",
    blurb: "A 12 month term bond funding the FTSO 1 validator.",
    imageCid: STARSHIP2_ART_CID["s2-50k"],
    terms: { priceFlr: 50_000, supply: 50, termMonths: 12 },
  },
  {
    key: "s2-100k",
    series: "FTSO 1 · 12 month bonds",
    firstPaidEpoch: 455,
    kind: "term",
    name: "FTSO 1 · 12 month bond · 100,000 FLR",
    // Deployed 2026-09-30 by the operations Trezor with the Bond Treasury Safe as owner,
    // admin, vault manager and only emergency signer. Addresses copied from the launch tool's
    // verified state, not typed.
    address: "0x378564Fb9c045E3D7F2AF7440708c95C46F3e738",
    vault: "0xD4b275C1FBE7f45c949B36ad77e4e2F798Eaa409",
    distributor: "0x88f0090D2903Ad7009E6a191F1aE9d8a51d6831F",
    blurb: "A 12 month term bond funding the FTSO 1 validator.",
    imageCid: STARSHIP2_ART_CID["s2-100k"],
    terms: { priceFlr: 100_000, supply: 50, termMonths: 12 },
  },
];

/**
 * FTSO 2 is invisible until its three bond addresses are populated.
 */
export const FTSO2_TERM_TIERS: BondTier[] = [
  {
    key: "f2-10k",
    series: "FTSO 2",
    kind: "term",
    name: "FTSO 2 · 10,000 FLR",
    address: "0xA48792fca1890AB59Dd69c2385E5db263749bAc7",
    vault: "0x16524CCe72d0796E5Ec44dE31e289741146BE44F",
    distributor: null,
    blurb: "A 12 month bond funding the FTSO 2 validator.",
    imageCid: FTSO2_ART_CID["f2-10k"],
    terms: { priceFlr: 10_000, supply: 250, termMonths: 12 },
  },
  {
    key: "f2-50k",
    series: "FTSO 2",
    kind: "term",
    name: "FTSO 2 · 50,000 FLR",
    address: "0x25C33AD139204176AE1C725a75c6017A74829866",
    vault: "0xf7b306690bAAffe335Ca4D47F5Bb1b98b6ff6a24",
    distributor: null,
    blurb: "A 12 month bond funding the FTSO 2 validator.",
    imageCid: FTSO2_ART_CID["f2-50k"],
    terms: { priceFlr: 50_000, supply: 50, termMonths: 12 },
  },
  {
    key: "f2-100k",
    series: "FTSO 2",
    kind: "term",
    name: "FTSO 2 · 100,000 FLR",
    address: "0xdD6CD5a431a358C5bB4db39d4322dEb9D5641606",
    vault: "0x6C671bA305785e01eab64DF24942fe0a6A0D60A1",
    distributor: null,
    blurb: "A 12 month bond funding the FTSO 2 validator.",
    imageCid: FTSO2_ART_CID["f2-100k"],
    terms: { priceFlr: 100_000, supply: 50, termMonths: 12 },
  },
];

/** Launch-day address. TERM_PREVIEW may override it only in local development. */
const FTSO2_SALE_WINDOW_REWARDS_DEPLOYMENT: `0x${string}` | null =
  "0x9aA684162822D90aeBba8177835F59DC0B9DA580";

export const FTSO2_SALE_WINDOW_REWARDS_ADDRESS: `0x${string}` | null =
  TERM_PREVIEW?.saleWindowRewards ?? FTSO2_SALE_WINDOW_REWARDS_DEPLOYMENT;

/** Set to the goal-reached time plus 24 hours when the FTSO 2 goal is met. */
export const FTSO2_LAUNCH_AT: number | null = null;

/**
 * Current lot. Tier addresses stay null until deploy — the page renders the
 * "opening soon" state on null and the live storefront once an address lands.
 *
 * NOTE: deploying a lot OPENS its mint immediately (mintOpen is true from the
 * constructor and cannot be re-opened once closed), so addresses go in here at
 * launch time, not before.
 */
export const CURRENT_LOT: BondLotConfig = {
  label: "FTSO 1 and 2",
  tiers: [
    {
      key: "tier-a",
      series: "FTSO 1",
      kind: "share",
      name: "Lot 1 · 10,000 FLR",
      address: "0x697e2ece036253afb08ee35cb1bcb83fec361736",
      // Wired 2026-09-24 from the Bond Treasury Safe (Safe nonce 8): supply 250,
      // registered with the VeriGuard registry, royalty receiver set to it.
      distributor: "0x283CB0179c827d87f15927540098e5815697d21a",
      blurb: "The larger position. Sold out.",
      imageCid: "bafkreigm7v2lvlfy7dt44sfgt6b4lygrm3dqo4oc2varpb6uadnjvi6vfm",
    },
    {
      key: "tier-b",
      series: "FTSO 1",
      kind: "share",
      name: "Lot 1 · 2,500 FLR",
      address: "0xbfa14e5949eae2180af20bb30511d9023c67daf9",
      // Wired 2026-10-02 from the Bond Treasury Safe after close (21/21).
      distributor: "0x43EFE3eC5084762f8ba0DDC6478a8C6b27810811",
      blurb: "The accessible entry.",
      imageCid: "bafkreidvawf44wunnoabyz3kr2q4llv34ayekmz4vj3o3ygjihlstni37a",
    },
    {
      // Lot 2: a second run of the 10,000 FLR position after Lot 1's sold out.
      // Same contract code and terms shape; its own collection and, after close,
      // its own distributor. Address lands here the moment it is deployed.
      key: "lot2-10k",
      series: "FTSO 1",
      kind: "share",
      name: "Lot 2 · 10,000 FLR",
      address: "0xd7b8d7f436b4b30b94a12457615f872dc4d5895a",
      // Wired 2026-10-02 from the Bond Treasury Safe after close (28/28).
      distributor: "0xA7a2E4563bd19C3b987236D401174B3D87834712",
      blurb: "Second run of the larger position. Sold out.",
      imageCid: "bafkreidevzhlpgczv3xt7nksocfigjckrshffwdtwmoejkyrxadkqezxie",
    },
    {
      // Lot 3: a third denomination, not a re-run. Ten positions at 1,000,000
      // FLR. Its own collection and, after close, its own distributor, so its
      // payouts never mix with the 10,000 and 2,500 tiers. Deployed OWNED BY
      // THE BOND TREASURY SAFE FROM ITS FIRST BLOCK — unlike Lots 1 and 2,
      // there was never a window in which a single key controlled it.
      key: "lot3-1m",
      series: "FTSO 1",
      kind: "share",
      name: "Lot 3 · 1,000,000 FLR",
      address: "0xf963b3d02d5b17f87a2caac6f6a388841cd58da6",
      // Wired 2026-10-02 from the Bond Treasury Safe after close (2/2).
      distributor: "0x86F3fE537B30257Bd9ad4f4D30300DF66DFdE22B",
      blurb: "The largest position. Sold out.",
      imageCid: "bafybeidn5n7ltt5qbaka3rjrzw6g3udwmqtracvnncqvudh2uhcgg4wgei",
    },
    ...STARSHIP2_TERM_TIERS.map((tier) => withTermPreview(tier)),
    ...FTSO2_TERM_TIERS.map((tier) => withTermPreview(tier)),
  ],
};

/**
 * The sole source for visitor-facing tier lists. FTSO 2 turns on as one unit only
 * after all three bonds, all three vaults, and its rewards contract are set.
 */
export function visitorBondTiers(
  tiers: BondTier[],
  saleWindowRewardsAddress: `0x${string}` | null | undefined =
    FTSO2_SALE_WINDOW_REWARDS_ADDRESS,
): Array<BondTier & { address: `0x${string}` }> {
  const ftso2Tiers = tiers.filter((tier) => tier.series === "FTSO 2");
  const ftso2Ready =
    !!saleWindowRewardsAddress &&
    ftso2Tiers.length === 3 &&
    ftso2Tiers.every((tier) => !!tier.address && !!tier.vault);
  return tiers.filter(
    (tier): tier is BondTier & { address: `0x${string}` } =>
      !!tier.address && (tier.series !== "FTSO 2" || ftso2Ready),
  );
}

export const VISITOR_BOND_TIERS = visitorBondTiers(CURRENT_LOT.tiers);

export type PaidBondTier = BondTier & {
  address: `0x${string}`;
  distributor: `0x${string}`;
};

/** Share or term tiers that have both a collection and a payout contract. */
export const PAID_TIERS: PaidBondTier[] = VISITOR_BOND_TIERS.filter(
  (tier): tier is PaidBondTier => !!tier.address && !!tier.distributor,
);

/**
 * Preview override: `?lot=0x...` renders the storefront against any deployed
 * BondSeriesLot (used to verify against the mainnet dust lot before launch).
 * Read-only public chain data, and the UI labels it clearly.
 */
export { ADDRESS_RE };

/**
 * Custody facts /nft/disclosures publishes, verbatim from chain. These are
 * the addresses that control buyer capital; the page publishes the Safe
 * address plus the transaction that moved control. Keep this checkable —
 * the whole point of the section is that a reader can verify every line.
 */
export const CUSTODY = {
  /** Trezor EOA that ran Lots 1 and 2 until 2026-09-17. Owns no lot today; gas and script signer only. */
  treasuryKey: "0xc166B192F8e1F16cE4998De6d6893b3970781B1b" as `0x${string}`,
  /** 2-of-3 Safe, FTSO fee revenue only. Never holds bond capital. */
  operatingSafe: "0x619E7ed806838B36053Deb7089B7ECd4016C06dc" as `0x${string}`,
  /**
   * 2-of-3 Safe for buyer capital. `null` until deployed; then the address and
   * the tx hash of the first transfer of lot ownership into it go here.
   */
  bondTreasurySafe: "0x5Be87714FFc21F26945AA60e9ab6B7A3B023B70c" as `0x${string}` | null,
  /**
   * Tier A's `transferOwnership` — the first real lot handed to the Safe, on
   * 2026-09-17. Tier B (0xac1a1536…) and Lot 2 (0xb815332c…) followed in the
   * same sitting, so "every lot is owned by that Safe" is true as written.
   * Verified after: `owner()` reads the Safe on all three, and `closeMint()`
   * and `withdraw()` both revert `OwnableUnauthorizedAccount` for the old key.
   */
  bondTreasurySafeControlTx:
    "0x668f92bb43838a036cc8d151af4d54d5319677376bc02337d9ec86e05ba389a8" as
      | `0x${string}`
      | null,
  /** The first lot to close, and the date it closed — the "nothing paid yet" anchor. */
  firstClosedLot: { name: "Lot 1 · 10,000 FLR", closedOn: "2026-09-07" },
} as const;
