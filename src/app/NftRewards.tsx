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
  FTSO_V3_BOND_REWARDS_COPY,
  FTSO_V3_DELEGATION_COPY,
  FTSO_V3_GOAL_FLR,
  FTSO_V3_SNAPSHOT_COPY,
} from "../lib/ftsoV3Copy";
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
 * FTSO V2 as a series: whether any tier is selling right now, and the FLR
 * raised so far (bonds sold x mint price, summed over the tiers). Read from
 * the tier contracts; wagmi dedupes these against MintTermLot's own calls.
 * Both are null until measured, so the bar never shows a figure it has not read.
 */
function useTermSeries(termTiers: BondTier[]): { selling: boolean | null; raisedWei: bigint | null } {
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
          ];
        }),
    [termTiers],
  );

  const { data, isLoading } = useReadContracts({
    contracts,
    query: { enabled: contracts.length > 0, refetchInterval: 30_000 },
  });

  if (contracts.length === 0) return { selling: false, raisedWei: 0n };
  if (isLoading || !data) return { selling: null, raisedWei: null };
  let selling = false;
  let raisedWei: bigint | null = 0n;
  for (let i = 0; i < data.length; i += 5) {
    const maxSupply = data[i]?.result as bigint | undefined;
    const sold = data[i + 1]?.result as bigint | undefined;
    const mintOpen = data[i + 2]?.result as boolean | undefined;
    const saleClosed = data[i + 3]?.result as boolean | undefined;
    const price = data[i + 4]?.result as bigint | undefined;
    const soldOut = maxSupply != null && sold != null && sold >= maxSupply;
    if (mintOpen === true && saleClosed !== true && !soldOut) selling = true;
    raisedWei = raisedWei != null && sold != null && price != null ? raisedWei + sold * price : null;
  }
  return { selling, raisedWei };
}

/**
 * Raise progress on the FTSO V2 bar (operator 2026-10-23): the 10M goal, what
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
        aria-label="FTSO V2 raised toward the goal"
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
          ? `${flr(launch)} FLR reached, the launch amount for the new FlareForward validator. The raise continues to the ${flr(goal)} FLR goal.`
          : `The new FlareForward validator launches the moment we reach ${flr(launch)} FLR.`}
      </span>
    </span>
  );
}

function V3RaiseProgress({ raisedWei, closed }: { raisedWei: bigint | null; closed: boolean }) {
  const WEI = 10n ** 18n;
  const goal = FTSO_V3_GOAL_FLR * WEI;
  const raised = raisedWei ?? 0n;
  const progress = Math.min(100, Number((raised * 10000n) / goal) / 100);
  const flr = (wei: bigint) => (wei / WEI).toLocaleString("en-US");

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
        <span className="uppercase tracking-wide text-[#8FA0B8]">Raise goal</span>
        <span className="tabular-nums text-[#8FA0B8]">
          <span className="text-sm font-semibold text-[#FAFAFA]">
            {FTSO_V3_GOAL_FLR.toLocaleString("en-US")} FLR
          </span>
        </span>
      </span>
      <span
        className="relative mt-2 block h-2 rounded-full bg-white/10"
        role="progressbar"
        aria-label="FTSO V3 raised toward the goal"
        aria-valuemin={0}
        aria-valuemax={Number(FTSO_V3_GOAL_FLR)}
        aria-valuenow={Number(raised / WEI)}
      >
        <span
          className="block h-full rounded-full bg-gradient-to-r from-[#EE1A58] to-[#E85A95] transition-[width] duration-700 motion-reduce:transition-none"
          style={{ width: `${progress}%`, minWidth: raised > 0n ? "0.5rem" : undefined }}
        />
      </span>
      <span className="mt-2 block text-xs leading-snug text-[#8FA0B8]">
        {raisedWei == null ? "Reading amount raised." : `${flr(raised)} FLR raised.`}
      </span>
    </span>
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

function TermSeriesSection({
  series,
  tiers,
}: {
  series: "FTSO V2" | "FTSO V3";
  tiers: BondTier[];
}) {
  const [choice, setChoice] = useState<boolean | null>(null);
  const { selling, raisedWei } = useTermSeries(tiers);
  const open = choice ?? selling === true;
  const titleId = series === "FTSO V2" ? "starship2-title" : "ftso-v3-title";

  if (tiers.length === 0) return null;

  return (
    <section className="mt-10" aria-labelledby={titleId}>
      <button
        type="button"
        onClick={() => setChoice(!open)}
        aria-expanded={open}
        className="glass-panel flex w-full flex-wrap items-center justify-between gap-4 p-4 text-left"
      >
        <span className="flex items-center gap-3">
          <span>
            <span className="flex flex-wrap items-center gap-2.5">
              <span id={titleId} className="text-xl font-semibold">{series}</span>
              <SeriesState open={selling} rose={series === "FTSO V3"} />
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
        <span className="order-3 w-full sm:order-none sm:ml-auto sm:w-[min(360px,34%)] sm:min-w-[260px]">
          {series === "FTSO V3" ? (
            <V3RaiseProgress raisedWei={raisedWei} closed={selling === false} />
          ) : (
            <RaiseProgress raisedWei={raisedWei} closed={selling === false} />
          )}
        </span>
        <ChevronDown
          className={`order-2 transition-transform motion-reduce:transition-none sm:order-none ${open ? "rotate-180" : ""}`}
          size={18}
        />
      </button>
      {open && (
        <div className="mt-3">
          {series === "FTSO V3" ? (
            <div className="max-w-3xl space-y-2 text-sm leading-relaxed text-[#8FA0B8]">
              <p>{FTSO_V3_DELEGATION_COPY}</p>
              <p>{FTSO_V3_BOND_REWARDS_COPY}</p>
              <p>{FTSO_V3_SNAPSHOT_COPY}</p>
              <Link to="/nft/redeem" className="inline-block font-medium text-[#E85A95] hover:underline">
                How redemption works
              </Link>
            </div>
          ) : (
            <p className="max-w-3xl text-sm leading-relaxed text-[#8FA0B8]">
              {STARSHIP2_INTRO}{" "}
              <Link to="/nft/redeem" className="font-medium text-[#E85A95] hover:underline">
                How redemption works
              </Link>
            </p>
          )}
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

  const v2Tiers = tiers.filter((tier) => isTermTier(tier) && tier.series === "FTSO V2");
  const v3Tiers = tiers.filter((tier) => isTermTier(tier) && tier.series === "FTSO V3");
  const shareTiers = tiers.filter(isShareTier);
  const openTiers = shareTiers.filter((t) => t.address && isOpen(statusFor(t)));
  const closedTiers = shareTiers.filter((t) => t.address && !isOpen(statusFor(t)));
  const anyOpen = openTiers.length > 0;
  const v1BondCount = statuses.reduce((total, status) => total + (status.sold ?? 0n), 0n);
  const v1Selling = statusLoading ? null : anyOpen;
  // FLR raised = bonds sold x mint price per lot, read from each contract.
  // Null until every lot is read, so a partial sum never shows.
  const v1RaisedWei = statuses.every((st) => st.sold != null && st.price != null)
    ? statuses.reduce((total, st) => total + st.sold! * st.price!, 0n)
    : null;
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
              <span id="starship1-title" className="text-xl font-semibold">FTSO V1</span>
              <SeriesState open={v1Selling} />
            </span>
            <span className="mt-0.5 block text-sm text-[#8FA0B8]">
              {statusLoading ? "Reading bonds" : `${fmtCount(v1BondCount)} bonds`}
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
          </div>
        )}
      </section>

      <TermSeriesSection series="FTSO V2" tiers={v2Tiers} />
      <TermSeriesSection series="FTSO V3" tiers={v3Tiers} />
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
  const hasV3 = tiers.some((tier) => tier.series === "FTSO V3");
  const { statuses, statusLoading } = useTierStatuses(shareTiers);

  return (
    <div className="p-4 lg:p-8">
      <div className="max-w-3xl">
        <div className="flex items-center gap-3">
          <Gem size={24} className="text-[#E85A95]" />
          <h1 className="text-2xl font-bold tracking-tight">FlareForward Bonds</h1>
        </div>
        <p className="mt-3 text-lg leading-relaxed text-[#FAFAFA]/90">
          {hasV3
            ? "FTSO V1 bonds are perpetual shares of holder distributions. FTSO V2 and V3 bonds have a 12 month term, earn bond rewards once staked to the validator, and redeem through their tier vault after maturity."
            : "FTSO V1 bonds are perpetual shares of holder distributions. FTSO V2 bonds are bonded to the FlareForward validator, pay rewards every two weeks that you claim on the bonds page, and redeem through their tier vault after their 12 month term."}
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
