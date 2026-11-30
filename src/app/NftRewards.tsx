import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { useReadContracts } from "wagmi";
import { MintLot } from "./components/MintLot";
import { MintTermLot } from "./components/MintTermLot";
import {
  bondLotAbi,
  termBondAbi,
  VISITOR_BOND_TIERS,
  ADDRESS_RE,
  IPFS_GATEWAY,
  isShareTier,
  isTermTier,
  type BondTier,
} from "../lib/bondLot";
import { EXPLORER_URL, TERM_CHAIN } from "../lib/flare";
import { TERM_PREVIEW } from "../lib/termPreview";
import { FTSO_V2_GOAL_FLR, FTSO_V2_LAUNCH_FLR, STARSHIP2_INTRO } from "../lib/starship2Copy";
import {
  FTSO2_BOND_REWARDS_COPY,
  FTSO2_DELEGATION_COPY,
  FTSO2_GOAL_COPY,
  FTSO2_GOAL_FLR,
  FTSO2_GOAL_WINDOW_COPY,
  FTSO2_SNAPSHOT_COPY,
} from "../lib/ftso2Copy";
import { Ftso2LaunchNotice } from "./components/Ftso2LaunchNotice";
import { Gem, Activity, HeartHandshake, FileText, ExternalLink, ChevronDown } from "lucide-react";
import { useBondApy } from "../hooks/useBondApy";
import { fmtPct } from "../lib/rewards";

interface TierStatus {
  key: string;
  address: `0x${string}` | null;
  maxSupply?: bigint;
  sold?: bigint;
  mintOpen?: boolean;
  price?: bigint;
}

/**
 * The live epoch reports 0 until it settles, and 0 is a number — so an
 * unmeasured epoch used to render as "0.00%" on a page selling the bond.
 * Nothing measured means nothing to show.
 */
function fmtCount(v: bigint | null | undefined): string {
  return v != null ? v.toLocaleString("en-US") : "-";
}

function remainingFor(status: TierStatus): bigint | null {
  if (status.maxSupply == null || status.sold == null) return null;
  const remaining = status.maxSupply - status.sold;
  return remaining > 0n ? remaining : 0n;
}

/** A tier is on sale only when the contract says open AND something is left. */
function isOpen(status: TierStatus): boolean {
  return status.mintOpen === true && remainingFor(status) !== 0n;
}

function mintStateLabel(status: TierStatus, loading: boolean): string {
  if (!status.address) return "Mint not open";
  const remaining = remainingFor(status);
  if (remaining === 0n) return "Sold out";
  if (status.mintOpen === false) return "Closed";
  if (status.mintOpen === true) return "Mint open";
  return loading ? "Reading mint state" : "Mint state unavailable";
}

function mintStateTone(status: TierStatus, loading: boolean): string {
  const label = mintStateLabel(status, loading);
  if (label === "Mint open") {
    return "border-emerald-400/40 bg-emerald-400/10 text-emerald-300";
  }
  if (label === "Mint not open" || label === "Reading mint state") {
    return "border-amber-400/40 bg-amber-400/10 text-amber-300";
  }
  return "border-white/15 bg-white/5 text-[#8FA0B8]";
}

function useDisplayedLot() {
  const [searchParams] = useSearchParams();
  const previewAddr = searchParams.get("lot");
  const preview = previewAddr && ADDRESS_RE.test(previewAddr) ? (previewAddr as `0x${string}`) : null;

  const tiers: BondTier[] = useMemo(
    () => {
      if (!preview) return VISITOR_BOND_TIERS;
      const firstShareTier = VISITOR_BOND_TIERS.find(isShareTier) ?? VISITOR_BOND_TIERS[0];
      return [
        {
          ...firstShareTier,
          address: preview,
          name: "Preview lot",
          blurb: "Verification against a deployed contract, not a FlareForward offering.",
        },
        ...VISITOR_BOND_TIERS.filter(isTermTier),
      ];
    },
    [preview],
  );

  return { tiers, preview: !!preview };
}

function useTierStatuses(tiers: BondTier[]) {
  const liveTiers = useMemo(
    () => tiers.filter((t): t is BondTier & { address: `0x${string}` } => !!t.address),
    [tiers],
  );

  const contracts = useMemo(
    () =>
      liveTiers.flatMap((tier) => {
        const contract = { address: tier.address, abi: bondLotAbi } as const;
        return [
          { ...contract, functionName: "maxSupply" as const },
          { ...contract, functionName: "totalSupply" as const },
          { ...contract, functionName: "mintOpen" as const },
          { ...contract, functionName: "mintPrice" as const },
        ];
      }),
    [liveTiers],
  );

  const { data, isLoading } = useReadContracts({
    contracts,
    query: { enabled: contracts.length > 0, refetchInterval: 30_000 },
  });

  const statuses = useMemo(() => {
    const byKey = new Map<string, TierStatus>();
    liveTiers.forEach((tier, index) => {
      const offset = index * 4;
      byKey.set(tier.key, {
        key: tier.key,
        address: tier.address,
        maxSupply: data?.[offset]?.result as bigint | undefined,
        sold: data?.[offset + 1]?.result as bigint | undefined,
        mintOpen: data?.[offset + 2]?.result as boolean | undefined,
        price: data?.[offset + 3]?.result as bigint | undefined,
      });
    });

    return tiers.map(
      (tier) => byKey.get(tier.key) ?? { key: tier.key, address: tier.address },
    );
  }, [data, liveTiers, tiers]);

  return { statuses, statusLoading: isLoading };
}

/**
 * A term series: whether any tier is selling right now, whether every sale is
 * closed on chain, its latest deadline, and the FLR
 * raised so far (bonds sold x mint price, summed over the tiers). Read from
 * the tier contracts; wagmi dedupes these against MintTermLot's own calls.
 * Both are null until measured, so the bar never shows a figure it has not read.
 */
function useTermSeries(termTiers: BondTier[]): {
  selling: boolean | null;
  raisedWei: bigint | null;
  sold: bigint | null;
  saleClosed: boolean;
  mintDeadline: number | null;
} {
  const contracts = useMemo(
    () =>
      termTiers
        .filter((t): t is BondTier & { address: `0x${string}` } => !!t.address)
        .flatMap((tier) => {
          const contract = { address: tier.address, abi: termBondAbi, chainId: TERM_CHAIN.id } as const;
          return [
            { ...contract, functionName: "maxSupply" as const },
            { ...contract, functionName: "totalSupply" as const },
            { ...contract, functionName: "isMintOpen" as const },
            { ...contract, functionName: "saleClosed" as const },
            { ...contract, functionName: "mintPrice" as const },
            { ...contract, functionName: "mintDeadline" as const },
          ];
        }),
    [termTiers],
  );

  const { data, isLoading } = useReadContracts({
    contracts,
    query: { enabled: contracts.length > 0, refetchInterval: 30_000 },
  });

  if (contracts.length === 0) {
    return { selling: false, raisedWei: 0n, sold: 0n, saleClosed: false, mintDeadline: null };
  }
  if (isLoading || !data) {
    return { selling: null, raisedWei: null, sold: null, saleClosed: false, mintDeadline: null };
  }
  let selling = false;
  let allSalesClosed = true;
  let mintDeadline: number | null = null;
  let raisedWei: bigint | null = 0n;
  let soldTotal: bigint | null = 0n;
  for (let i = 0; i < data.length; i += 6) {
    const maxSupply = data[i]?.result as bigint | undefined;
    const sold = data[i + 1]?.result as bigint | undefined;
    const mintOpen = data[i + 2]?.result as boolean | undefined;
    const tierSaleClosed = data[i + 3]?.result as boolean | undefined;
    const price = data[i + 4]?.result as bigint | undefined;
    const soldOut = maxSupply != null && sold != null && sold >= maxSupply;
    if (mintOpen === true && tierSaleClosed !== true && !soldOut) selling = true;
    if (tierSaleClosed !== true) allSalesClosed = false;
    const deadline = data[i + 5]?.result as bigint | undefined;
    if (deadline && deadline > 0n) mintDeadline = Number(deadline);
    raisedWei = raisedWei != null && sold != null && price != null ? raisedWei + sold * price : null;
    soldTotal = soldTotal != null && sold != null ? soldTotal + sold : null;
  }
  return { selling, raisedWei, sold: soldTotal, saleClosed: allSalesClosed, mintDeadline };
}

/**
 * Raise progress on the first-validator term-lot bar (operator 2026-10-23): the 10M goal, what
 * is raised so far, and the 3M mark where the new validator launches. The goal
 * matches the three tiers sold out; the launch mark is a FlareForward call,
 * not a contract value, so it lives in starship2Copy.
 */
function RaiseProgress({ raisedWei, closed }: { raisedWei: bigint | null; closed: boolean }) {
  const WEI = 10n ** 18n;
  const goal = FTSO_V2_GOAL_FLR * WEI;
  const launch = FTSO_V2_LAUNCH_FLR * WEI;
  const raised = raisedWei ?? 0n;
  const pct = (wei: bigint) => Math.min(100, Number((wei * 10000n) / goal) / 100);
  const launched = raisedWei != null && raised >= launch;
  const flr = (wei: bigint) => (wei / WEI).toLocaleString("en-US");

  // A closed series only needs its final total: the bar and launch copy were
  // for the raise while it ran (operator 2026-11-26, "taking up too much room").
  if (closed) {
    return (
      <span className="flex items-baseline justify-end gap-2 text-xs">
        <span className="uppercase tracking-wide text-[#8FA0B8]">Raised</span>
        <span className="text-sm font-semibold tabular-nums text-[#FAFAFA]">
          {raisedWei == null ? "-" : flr(raised)} FLR
        </span>
      </span>
    );
  }

  return (
    <span className="block">
      <span className="flex items-baseline justify-between gap-3 text-xs">
        <span className="uppercase tracking-wide text-[#8FA0B8]">Raised</span>
        <span className="tabular-nums text-[#8FA0B8]">
          <span className="text-sm font-semibold text-[#FAFAFA]">
            {raisedWei == null ? "-" : flr(raised)}
          </span>{" "}
          / {flr(goal)} FLR goal
        </span>
      </span>
      <span
        className="relative mt-2 block h-2 rounded-full bg-white/10"
        role="progressbar"
        aria-label="FTSO 1 12 month bonds raised toward the goal"
        aria-valuemin={0}
        aria-valuemax={Number(FTSO_V2_GOAL_FLR)}
        aria-valuenow={Number(raised / WEI)}
      >
        <span
          className="block h-full rounded-full bg-gradient-to-r from-[#EE1A58] to-[#E85A95] transition-[width] duration-700 motion-reduce:transition-none"
          style={{ width: `${pct(raised)}%`, minWidth: raised > 0n ? "0.5rem" : undefined }}
        />
        <span
          className="absolute -bottom-1 -top-1 w-0.5 rounded-full bg-white/80"
          style={{ left: `${pct(launch)}%` }}
          aria-hidden="true"
        />
      </span>
      <span className="relative mt-1 block h-4 text-[10px] font-semibold uppercase tracking-wide text-[#FAFAFA]/80">
        <span className="absolute -translate-x-1/2 whitespace-nowrap" style={{ left: `${pct(launch)}%` }}>
          Launch {flr(launch)}
        </span>
      </span>
      <span className="mt-1 block text-xs leading-snug text-[#8FA0B8]">
        {launched
          ? `${flr(launch)} FLR reached, the launch amount for the FTSO 1 validator. The raise continues to the ${flr(goal)} FLR goal.`
          : `The FTSO 1 validator launches the moment we reach ${flr(launch)} FLR.`}
      </span>
    </span>
  );
}

function Ftso2RaiseProgress({
  raisedWei,
  saleClosed,
  mintDeadline,
}: {
  raisedWei: bigint | null;
  saleClosed: boolean;
  mintDeadline: number | null;
}) {
  const WEI = 10n ** 18n;
  const goal = FTSO2_GOAL_FLR * WEI;
  const raised = raisedWei ?? 0n;
  const progress = Math.min(100, Number((raised * 10000n) / goal) / 100);
  const flr = (wei: bigint) => (wei / WEI).toLocaleString("en-US");
  const latestClose = mintDeadline
    ? new Date(mintDeadline * 1000).toLocaleDateString(undefined, {
        year: "numeric",
        month: "long",
        day: "numeric",
      })
    : null;

  if (saleClosed) {
    return (
      <div className="flex items-baseline justify-end gap-2 text-xs">
        <span className="uppercase tracking-wide text-[#8FA0B8]">Raised</span>
        <span className="text-sm font-semibold tabular-nums text-[#FAFAFA]">
          {raisedWei == null ? "-" : flr(raised)} FLR
        </span>
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-baseline justify-between gap-3 text-xs">
        <span className="uppercase tracking-wide text-[#8FA0B8]">Raise goal</span>
        <span className="tabular-nums text-[#8FA0B8]">
          <span className="text-sm font-semibold text-[#FAFAFA]">
            {FTSO2_GOAL_FLR.toLocaleString("en-US")} FLR
          </span>
        </span>
      </div>
      <div
        className="relative mt-2 h-2 rounded-full bg-white/10"
        role="progressbar"
        aria-label="FTSO 2 raised toward the goal"
        aria-valuemin={0}
        aria-valuemax={Number(FTSO2_GOAL_FLR)}
        aria-valuenow={Number(raised / WEI)}
      >
        <span
          className="block h-full rounded-full bg-gradient-to-r from-[#EE1A58] to-[#E85A95] transition-[width] duration-700 motion-reduce:transition-none"
          style={{ width: `${progress}%`, minWidth: raised > 0n ? "0.5rem" : undefined }}
        />
      </div>
      <p className="mt-2 text-xs leading-snug text-[#8FA0B8]">
        {raisedWei == null ? "Reading amount raised." : `${flr(raised)} FLR raised.`}
      </p>
      <div className="mt-3 space-y-1.5 text-xs leading-snug text-[#FAFAFA]/90">
        <p>{FTSO2_GOAL_COPY}</p>
        <p>{FTSO2_GOAL_WINDOW_COPY}</p>
        <Ftso2LaunchNotice saleClosed={saleClosed} />
        {latestClose && (
          <p className="text-[11px] text-[#8FA0B8]">Latest the sale can close: {latestClose}.</p>
        )}
      </div>
    </div>
  );
}

/** "Bond open" / "Bond closed" on a series bar, so the state reads before the click. */
function SeriesState({ open, rose = false }: { open: boolean | null; rose?: boolean }) {
  if (open == null) return null;
  if (open) {
    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold uppercase tracking-wide ${
          rose
            ? "border-[#E85A95]/50 bg-[#E85A95]/10 text-[#FAFAFA]"
            : "border-emerald-400/40 bg-emerald-400/10 text-emerald-300"
        }`}
      >
        <span className="relative flex h-1.5 w-1.5" aria-hidden="true">
          <span className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-60 motion-reduce:animate-none ${rose ? "bg-[#E85A95]" : "bg-emerald-400"}`} />
          <span className={`relative inline-flex h-1.5 w-1.5 rounded-full ${rose ? "bg-[#E85A95]" : "bg-emerald-400"}`} />
        </span>
        Bond open
      </span>
    );
  }
  return (
    <span className="inline-flex rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-[#8FA0B8]">
      Bond closed
    </span>
  );
}

/** The FTSO 2 series bar: the open lot, with its raise bar and launch notice. */
function Ftso2Section({ tiers }: { tiers: BondTier[] }) {
  const [choice, setChoice] = useState<boolean | null>(null);
  const { selling, raisedWei, saleClosed, mintDeadline } = useTermSeries(tiers);
  const open = choice ?? selling === true;

  if (tiers.length === 0) return null;

  return (
    <section className="mt-10" aria-labelledby="ftso2-title">
      <button
        type="button"
        onClick={() => setChoice(!open)}
        aria-expanded={open}
        className="glass-panel flex w-full flex-wrap items-center justify-between gap-4 p-4 text-left"
      >
        <span className="flex items-center gap-3">
          <span>
            <span className="flex flex-wrap items-center gap-2.5">
              <span id="ftso2-title" className="text-xl font-semibold">FTSO 2</span>
              <SeriesState open={selling} rose />
            </span>
            <span className="mt-0.5 block text-sm text-[#8FA0B8]">
              {tiers.length} {tiers.length === 1 ? "tier" : "tiers"}
            </span>
          </span>
          {TERM_PREVIEW && (
            <span className="rounded-full border border-sky-300/40 bg-sky-300/10 px-2.5 py-0.5 text-[10px] font-medium text-sky-200">
              TESTNET PREVIEW
            </span>
          )}
        </span>
        <div className="order-3 w-full sm:order-none sm:ml-auto sm:w-[min(420px,42%)] sm:min-w-[280px]">
          <Ftso2RaiseProgress
            raisedWei={raisedWei}
            saleClosed={saleClosed}
            mintDeadline={mintDeadline}
          />
        </div>
        <ChevronDown
          className={`order-2 transition-transform motion-reduce:transition-none sm:order-none ${open ? "rotate-180" : ""}`}
          size={18}
        />
      </button>
      {open && (
        <div className="mt-3">
          <div className="max-w-3xl space-y-2 text-sm leading-relaxed text-[#8FA0B8]">
            <p>{FTSO2_DELEGATION_COPY}</p>
            <p>{FTSO2_BOND_REWARDS_COPY}</p>
            <p>{FTSO2_SNAPSHOT_COPY}</p>
            <Link to="/nft/redeem" className="inline-block font-medium text-[#E85A95] hover:underline">
              How redemption works
            </Link>
          </div>
          <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {tiers.map((tier) => (
              <MintTermLot key={tier.key} tier={tier} />
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

/**
 * The FTSO 1 12 month bonds, shown INSIDE the FTSO 1 card (operator 2026-11-30:
 * one FTSO 1 card with one total; the parts stay one click away for anyone
 * tracking them). Its own raised figure and tier cards are unchanged.
 */
function Ftso1TermBlock({
  tiers,
  selling,
  raisedWei,
}: {
  tiers: BondTier[];
  selling: boolean | null;
  raisedWei: bigint | null;
}) {
  if (tiers.length === 0) return null;
  return (
    <div className="glass-panel mt-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <span>
          <span className="flex flex-wrap items-center gap-2.5">
            <span id="first-term-lot-title" className="text-lg font-semibold">
              FTSO 1 · 12 month bonds
            </span>
            <SeriesState open={selling} />
          </span>
          <span className="mt-0.5 block text-sm text-[#8FA0B8]">
            {tiers.length} {tiers.length === 1 ? "tier" : "tiers"}
          </span>
        </span>
        <div className="w-full sm:ml-auto sm:w-[min(420px,42%)] sm:min-w-[280px]">
          <RaiseProgress raisedWei={raisedWei} closed={selling === false} />
        </div>
      </div>
      <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[#8FA0B8]">
        {STARSHIP2_INTRO}{" "}
        <Link to="/nft/redeem" className="font-medium text-[#E85A95] hover:underline">
          How redemption works
        </Link>
      </p>
      <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {tiers.map((tier) => (
          <MintTermLot key={tier.key} tier={tier} />
        ))}
      </div>
    </div>
  );
}

function MeasuredPerformance() {
  const bondApy = useBondApy();

  return (
    <section className="mt-10">
      <div className="flex items-center gap-3">
        <Activity size={20} className="text-[#E85A95]" />
        <h2 className="text-xl font-semibold">Bond earnings</h2>
      </div>
      <div className="glass-panel mt-4 p-5">
        <p className="text-xs uppercase tracking-wide text-[#8FA0B8]">
          APY so far, from real payouts
        </p>
        <p className="mt-1 text-3xl font-semibold tabular-nums text-emerald-400">
          {fmtPct(bondApy.apyPct)}
        </p>
      </div>
    </section>
  );
}

/**
 * The lots. Closed lots collapse to one row each; only a lot that is actually
 * on sale gets the full storefront card. Every figure is read from the tier
 * contract, so when the next lot deploys its card appears on its own.
 *
 * Each series bar starts expanded while that series is selling and collapsed
 * once it closes (operator 2026-10-23): a buyer lands on the open bond, and a
 * closed one stays one click away. A visitor's own click always wins.
 */
function Lots({
  tiers,
  statuses,
  statusLoading,
  preview,
}: {
  tiers: BondTier[];
  statuses: TierStatus[];
  statusLoading: boolean;
  preview: boolean;
}) {
  const [v1Choice, setV1Choice] = useState<boolean | null>(null);
  const statusFor = (tier: BondTier): TierStatus =>
    statuses.find((s) => s.key === tier.key) ?? { key: tier.key, address: tier.address };

  const ftso1TermTiers = tiers.filter(
    (tier) => isTermTier(tier) && tier.series === "FTSO 1 · 12 month bonds",
  );
  const ftso2Tiers = tiers.filter((tier) => isTermTier(tier) && tier.series === "FTSO 2");
  const shareTiers = tiers.filter(isShareTier);
  const openTiers = shareTiers.filter((t) => t.address && isOpen(statusFor(t)));
  const closedTiers = shareTiers.filter((t) => t.address && !isOpen(statusFor(t)));
  const anyOpen = openTiers.length > 0;
  const shareBondCount = statuses.reduce((total, status) => total + (status.sold ?? 0n), 0n);
  const shareSelling = statusLoading ? null : anyOpen;
  // FLR raised = bonds sold x mint price per lot, read from each contract.
  // Null until every lot is read, so a partial sum never shows.
  const shareRaisedWei = statuses.every((st) => st.sold != null && st.price != null)
    ? statuses.reduce((total, st) => total + st.sold! * st.price!, 0n)
    : null;
  // The 12 month bonds fund the same validator, so the FTSO 1 card carries one total:
  // share lots plus term tiers (operator 2026-11-30). Each part keeps its own figures inside.
  const term = useTermSeries(ftso1TermTiers);
  const v1Selling =
    shareSelling == null || term.selling == null ? null : shareSelling || term.selling;
  const v1BondCount = term.sold == null ? null : shareBondCount + term.sold;
  const v1RaisedWei =
    shareRaisedWei == null || term.raisedWei == null ? null : shareRaisedWei + term.raisedWei;
  const v1Open = v1Choice ?? v1Selling === true;

  return (
    <>
      <section className="mt-10" aria-labelledby="starship1-title">
        <button
          type="button"
          onClick={() => setV1Choice(!v1Open)}
          aria-expanded={v1Open}
          className="glass-panel flex w-full flex-wrap items-center justify-between gap-4 p-4 text-left"
        >
          <span>
            <span className="flex flex-wrap items-center gap-2.5">
              <span id="starship1-title" className="text-xl font-semibold">FTSO 1</span>
              <SeriesState open={v1Selling} />
            </span>
            <span className="mt-0.5 block text-sm text-[#8FA0B8]">
              {statusLoading || v1BondCount == null ? "Reading bonds" : `${fmtCount(v1BondCount)} bonds`}
            </span>
          </span>
          {v1RaisedWei != null && (
            <span className="ml-auto flex items-baseline gap-2 text-xs">
              <span className="uppercase tracking-wide text-[#8FA0B8]">Raised</span>
              <span className="text-sm font-semibold tabular-nums text-[#FAFAFA]">
                {(v1RaisedWei / 10n ** 18n).toLocaleString("en-US")} FLR
              </span>
            </span>
          )}
          <ChevronDown
            className={`${v1RaisedWei != null ? "" : "ml-auto "}transition-transform motion-reduce:transition-none ${v1Open ? "rotate-180" : ""}`}
            size={18}
          />
        </button>

        {v1Open && (
          <div className="mt-3">
            {anyOpen && (
              <div className="grid gap-3 md:grid-cols-2">
                {openTiers.map((tier) => (
                  <TierOffer
                    key={tier.key}
                    tier={tier}
                    status={statusFor(tier)}
                    statusLoading={statusLoading}
                    preview={preview}
                  />
                ))}
              </div>
            )}
            {closedTiers.length > 0 && (
              <ul className={`glass-panel ${anyOpen ? "mt-3" : ""} divide-y divide-white/8 p-0`}>
                {closedTiers.map((tier) => {
                  const status = statusFor(tier);
                  return (
                    <li key={tier.key} className="flex items-center gap-4 px-4 py-3">
                      <img
                        src={`${IPFS_GATEWAY}/${tier.imageCid}`}
                        alt=""
                        loading="lazy"
                        className="h-10 w-10 shrink-0 rounded-lg object-cover"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-[#FAFAFA]">{tier.name}</p>
                        <p className="text-xs text-[#8FA0B8]">{fmtCount(status.sold)} bonds</p>
                      </div>
                      <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${mintStateTone(status, statusLoading)}`}>
                        {mintStateLabel(status, statusLoading)}
                      </span>
                      {tier.address && (
                        <a
                          href={`${EXPLORER_URL}/address/${tier.address}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[#8FA0B8] hover:text-[#FAFAFA]"
                          aria-label={`${tier.name} contract on the explorer`}
                        >
                          <ExternalLink size={14} />
                        </a>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
            <Ftso1TermBlock tiers={ftso1TermTiers} selling={term.selling} raisedWei={term.raisedWei} />
          </div>
        )}
      </section>

      <Ftso2Section tiers={ftso2Tiers} />
    </>
  );
}

function TierOffer({
  tier,
  status,
  statusLoading,
  preview,
}: {
  tier: BondTier;
  status: TierStatus;
  statusLoading: boolean;
  preview: boolean;
}) {
  const remaining = remainingFor(status);
  const state = mintStateLabel(status, statusLoading);
  const tone = mintStateTone(status, statusLoading);

  return (
    <div>
      <div className="rounded-t-xl border border-white/10 bg-white/[0.045] px-4 py-3">
        <span className={`inline-flex rounded-full border px-3 py-1 text-[11px] font-semibold uppercase tracking-wide ${tone}`}>
          {state}
        </span>
        <p className="mt-2 text-sm font-medium text-[#FAFAFA]">
          {fmtCount(status.sold)} / {fmtCount(status.maxSupply)} minted ·{" "}
          {fmtCount(remaining)} remaining
        </p>
      </div>
      <div className="-mt-px [&>.glass-panel]:rounded-t-none">
        <MintLot tier={tier} preview={preview} />
      </div>
    </div>
  );
}

export default function NftRewards() {
  const { tiers, preview } = useDisplayedLot();
  const shareTiers = useMemo(() => tiers.filter(isShareTier), [tiers]);
  const hasFtso2 = tiers.some((tier) => tier.series === "FTSO 2");
  const { statuses, statusLoading } = useTierStatuses(shareTiers);

  return (
    <div className="p-4 lg:p-8">
      <div className="max-w-3xl">
        <div className="flex items-center gap-3">
          <Gem size={24} className="text-[#E85A95]" />
          <h1 className="text-2xl font-bold tracking-tight">FlareForward Bonds</h1>
        </div>
        <p className="mt-3 text-lg leading-relaxed text-[#FAFAFA]/90">
          {hasFtso2
            ? "FTSO 1 bonds are perpetual shares of holder distributions. FTSO 1 · 12 month bonds fund the FTSO 1 validator. FTSO 2 bonds fund the second validator. Both term lots earn bond rewards once staked and redeem through their tier vault after maturity."
            : "FTSO 1 bonds are perpetual shares of holder distributions. FTSO 1 · 12 month bonds are bonded to the FTSO 1 validator, pay rewards every two weeks that you claim on the bonds page, and redeem through their tier vault after maturity."}
        </p>
      </div>

      <Lots tiers={tiers} statuses={statuses} statusLoading={statusLoading} preview={preview} />

      {/* The one link a buyer needs before they buy, kept next to the lots
          rather than in a footer. Disclosure nobody reaches is not disclosure. */}
      <Link
        to="/nft/disclosures"
        className="glass-panel mt-4 flex items-center gap-3 p-4 text-sm transition hover:bg-white/[0.06]"
      >
        <FileText size={18} className="shrink-0 text-[#E85A95]" />
        <span className="text-[#FAFAFA]">
          Read the disclosures before you buy:{" "}
          <span className="text-[#8FA0B8]">who holds your money, what you are taking on, and the terms.</span>
        </span>
      </Link>

      <MeasuredPerformance />

      <section className="mt-10">
        <div className="glass-panel p-5">
          <p className="flex items-start gap-3 text-sm leading-relaxed text-[#8FA0B8]">
            <HeartHandshake size={18} className="mt-0.5 shrink-0 text-[#E85A95]" />
            <span>
              5% of the FTSO&apos;s profit goes straight to a{" "}
              <a
                href="https://flare-explorer.flare.network/address/0xD797c533f890F2f1ECf4f5D6e7d7BF3bBF6eeCfa"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#E85A95] hover:underline"
              >
                charity wallet
              </a>
              , automatically.
            </span>
          </p>
        </div>
      </section>
    </div>
  );
}
