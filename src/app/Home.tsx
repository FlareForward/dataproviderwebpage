import { Link } from "react-router";
import {
  Wallet,
  Landmark,
  Gift,
  ArrowRight,
  Hammer,
  Flame,
  Scale,
  GraduationCap,
  ExternalLink,
  Loader2,
  HeartHandshake,
} from "lucide-react";
import { Card, CardContent } from "./components/Card";
import { StakingBatchTimer, StarshipStrip, useFtso2 } from "./components/StarshipStrip";
import { Ftso2LaunchNotice } from "./components/Ftso2LaunchNotice";
import { useCharity } from "../hooks/useCharity";
import { Button } from "./components/Button";
import { useRewards } from "../hooks/useRewards";
import { settledRate, fmtFlrCompact, fmtPct } from "../lib/rewards";
import { LINKS } from "../lib/links";
import { useBondApy } from "../hooks/useBondApy";
import { VISITOR_BOND_TIERS } from "../lib/bondLot";
import {
  FTSO2_BOND_REWARDS_COPY,
  FTSO2_GOAL_COPY,
  FTSO2_GOAL_FLR,
  FTSO2_GOAL_WINDOW_COPY,
} from "../lib/ftso2Copy";

const HAS_FTSO2 = VISITOR_BOND_TIERS.some((tier) => tier.series === "FTSO 2");

/**
 * / — the front door, built to sell. One job: a visitor who has never heard
 * of FlareForward understands in 30 seconds why to put their vote power with
 * us, and can act (delegate or stake) without leaving the site. Every number
 * shown is sourced live on-chain / from the Flare Systems Explorer — no
 * hardcoded yield claims, ever. Raw network/market data lives on /analytics.
 */
export default function Home() {
  const { data: rewards, isLoading } = useRewards();
  const bondApy = useBondApy();

  return (
    <div className="p-4 lg:p-8">
      <div className="max-w-7xl mx-auto space-y-10 lg:space-y-14">
        {/* ---------------------------------------------------------- Hero */}
        <section className="pt-4 lg:pt-10 text-center max-w-3xl mx-auto">
          <div className="inline-flex items-center gap-2 glass-panel px-3.5 py-1.5 text-xs font-semibold text-[#8FA0B8]">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" aria-hidden="true" />
            Flare FTSO data provider &amp; validator, live on Mainnet
          </div>
          <h1 className="mt-5 text-4xl lg:text-6xl font-extrabold tracking-tight leading-[1.05]">
            Delegate to{" "}
            <span className="bg-gradient-to-br from-[#EE1A58] to-[#E85A95] bg-clip-text text-transparent">
              builders
            </span>
            , not just an oracle.
          </h1>
          <p className="mt-5 text-base lg:text-lg text-[#8FA0B8] leading-relaxed">
            FlareForward is an education platform and a builder collective on the
            Flare network. Delegating your vote power to us backs people who ship
            for this ecosystem every day, and your FLR stays under your own keys.
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Link to="/delegation">
              <Button variant="primary" size="lg" className="gap-2">
                <Wallet size={18} /> Delegate WFLR <ArrowRight size={16} />
              </Button>
            </Link>
            <Link to="/staking">
              <Button variant="outline" size="lg" className="gap-2">
                <Landmark size={18} /> Stake on P-chain
              </Button>
            </Link>
            <Link to="/rewards">
              <Button variant="ghost" size="lg" className="gap-2 text-[#8FA0B8] hover:text-[#FAFAFA]">
                <Gift size={18} /> Check my rewards
              </Button>
            </Link>
          </div>
          <p className="mt-3 text-xs text-[#8FA0B8]">
            Non-custodial. Delegation and staking never move your FLR. You stay
            in control, always.
          </p>
        </section>

        {/* ------------------------------------------- Live proof numbers */}
        <section aria-label="Live performance">
          {isLoading && !rewards ? (
            <div className="glass-panel p-6 flex items-center justify-center gap-2 text-sm text-[#8FA0B8]">
              <Loader2 size={16} className="animate-spin" /> Pulling live numbers from the chain…
            </div>
          ) : rewards ? (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <ProofStat
                  label="Delegation APY"
                  value={fmtPct(settledRate(rewards.rates.delegation_annual_pct))}
                  sub="Current rate, WFLR delegators"
                  emphasize
                />
                <ProofStat
                  label="Staking APY"
                  value={fmtPct(settledRate(rewards.rates.staking_annual_pct))}
                  sub="Current rate, P-chain stakers"
                  emphasize
                />
                {/* Shown beside the staking rate on purpose: the bond earns more
                    than a delegator does, and that difference is what the Bonds
                    series sells. */}
                <ProofStat
                  label="Bond APY"
                  value={fmtPct(bondApy.apyPct)}
                  sub="APY so far, from real payouts"
                  emphasize
                />
              </div>
              {rewards.staking.has_validator &&
                rewards.staking.capacity_flr != null &&
                rewards.staking.total_stake_flr != null && (
                  <StakingCapacityStrip
                    staked={rewards.staking.total_stake_flr}
                    capacity={rewards.staking.capacity_flr}
                    spaceLeft={rewards.staking.space_left_flr}
                    termEnd={rewards.staking.active_end_unix}
                  />
                )}
              <Ftso2Strip />
              <CharityStrip />
              <p className="mt-2 text-[11px] text-[#8FA0B8] text-center">
                Sourced live from the Flare Systems Explorer and Flare RPC. Rates
                vary epoch to epoch and are not a guarantee of future rewards.
              </p>
            </>
          ) : null}
        </section>

        {/* -------------------------------------------------- Proof strip */}
        <section aria-labelledby="why-heading" className="space-y-5">
          <div className="text-center max-w-2xl mx-auto">
            <h2 id="why-heading" className="text-2xl lg:text-3xl font-bold tracking-tight">
              Why bond your vote power to FlareForward?
            </h2>
            <p className="mt-2 text-sm text-[#8FA0B8]">
              Every provider signs the same oracle feeds. Here's what your
              delegation actually funds when it sits with us.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <WhyCard
              icon={<GraduationCap size={20} />}
              title="We teach this network"
              body="FlareForward gives away its DeFi courses: free, plain-English education that turns curious FLR holders into confident ones. Your delegation funds people bringing the next wave of users into Flare."
              cta={{ label: "Take the free DeFi courses", href: LINKS.university }}
            />
            <WhyCard
              icon={<Hammer size={20} />}
              title="We build here, every day"
              body="We're a builder collective, not a passive node operator. Trading tools, payment rails, and data infrastructure are shipped on Flare by the same team signing your feeds."
              cta={{ label: "See what we've built", href: LINKS.site }}
            />
            <WhyCard
              icon={<Flame size={20} />}
              title="We give value back"
              body="We've engineered burn protocols around our systems so the things we build return value to the network, and we publish what our infrastructure actually earns rather than what we hope it will."
              cta={{
                label: "See the FLR burn in Apex's fee split",
                href: LINKS.apexDocsFees,
              }}
            />
            <WhyCard
              icon={<Scale size={20} />}
              title="We're straight with you"
              body="FIP.16 rebalanced how FTSO providers earn, network-wide. We won't pretend otherwise. The rates on this page are pulled live and shown as they are. No inflated promises, just the real number."
            />
          </div>
        </section>

        {/* -------------------------------------------------- How it works */}
        <section aria-labelledby="how-heading" className="space-y-5">
          <div className="text-center max-w-2xl mx-auto">
            <h2 id="how-heading" className="text-2xl lg:text-3xl font-bold tracking-tight">
              Support us in any of these ways
            </h2>
            <p className="mt-2 text-sm text-[#8FA0B8]">
              Pick whichever suits you. Delegating and staking are non-custodial. Your FLR
              stays yours. Minting a bond is a purchase: that FLR funds the validator bond and
              is not returned.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <SupportCard
              to="/delegation"
              icon={<Wallet size={18} />}
              title="Delegate WFLR"
              body="Point your vote power at our data provider. Reversible any time, about a minute to do."
            />
            <SupportCard
              to="/staking"
              icon={<Landmark size={18} />}
              title="Stake on P-chain"
              body="Stake FLR to our validator for the bond period you choose."
            />
            <SupportCard
              to="/nft"
              icon={<Flame size={18} />}
              title="FlareForward Bonds"
              body={
                HAS_FTSO2
                  ? "FTSO 1 bonds fund the first validator self-bond. FTSO 1 · 12 month bonds are staked in the FTSO 1 validator. FTSO 2 bonds fund the second validator and redeem at maturity. While the FTSO 2 sale is open, its FLR is delegated and earns delegation rewards for holders to claim."
                  : "FTSO 1 bonds fund the validator self-bond; the FLR is not returned and every original lot is closed today. FTSO 1 · 12 month bonds closed Nov 25, 2026 and are now bonded to the FTSO 1 validator. They pay rewards every two weeks and redeem at maturity. The next lot is announced here when it opens."
              }
            />
            {/* The odd one out: the first three are ways to back us, this one
                is where you go once you have. It keeps its slot in the row, but
                it carries the destination's own name — everywhere else in the
                app that page is "My Rewards", and a card called "See what
                you've earned" landed people somewhere that never used the
                phrase. */}
            <SupportCard
              to="/rewards"
              icon={<Gift size={18} />}
              title="My Rewards"
              body="Already backing us? See your delegation, staking, bonds, and what is ready to claim."
            />
          </div>
        </section>

        {/* ---------------------------------------------------- Community */}
        <section aria-labelledby="community-heading">
          <Card>
            <CardContent className="p-6 lg:p-8">
              <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
                <div className="max-w-xl">
                  <h2 id="community-heading" className="text-xl lg:text-2xl font-bold tracking-tight">
                    Powered by FlareForward
                  </h2>
                  <p className="mt-2 text-sm text-[#8FA0B8] leading-relaxed">
                    Learn who we are at{" "}
                    <a
                      href={LINKS.site}
                      className="text-[#EE1A58] hover:underline"
                    >
                      flareforward.com
                    </a>{" "}
                    or follow{" "}
                    <a
                      href={LINKS.x}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#EE1A58] hover:underline"
                    >
                      @flareforward
                    </a>{" "}
                    on X.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2 shrink-0">
                  <a href={LINKS.site}>
                    <Button variant="outline" className="gap-2">
                      <ExternalLink size={16} /> flareforward.com
                    </Button>
                  </a>
                  <a href={LINKS.x} target="_blank" rel="noopener noreferrer">
                    <Button variant="ghost" className="gap-2 text-[#8FA0B8] hover:text-[#FAFAFA]">
                      <XGlyph /> FlareForward
                    </Button>
                  </a>
                </div>
              </div>
            </CardContent>
          </Card>
        </section>

        {/* -------------------------------------------------- Closing CTA */}
        <section className="pb-6">
          <div className="glass-card p-8 lg:p-12 text-center">
            <h2 className="text-2xl lg:text-4xl font-extrabold tracking-tight">
              Your vote power is sitting idle.{" "}
              <span className="bg-gradient-to-br from-[#EE1A58] to-[#E85A95] bg-clip-text text-transparent">
                Put it with builders.
              </span>
            </h2>
            <p className="mt-3 text-sm lg:text-base text-[#8FA0B8] max-w-xl mx-auto">
              Two minutes to set up. Delegating is non-custodial from start to finish. And
              it funds a team that gives back to the network you're part of.
            </p>
            <p className="mt-4 text-xs text-[#8FA0B8]">
              Pick a way to support us above, or{" "}
              <Link to="/analytics" className="text-[#EE1A58] hover:underline">
                see our full performance analytics
              </Link>{" "}
              first.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}

/** X (Twitter) logo — lucide has no up-to-date X mark, so a small inline glyph. */
function XGlyph() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}

/**
 * FTSO 1 validator capacity, with the 14-day staking payout window under it:
 * when the current batch of four reward epochs ends and about when Flare pays
 * it. The per-epoch timer stays out; the batch is the date that matters.
 */
function StakingCapacityStrip({
  staked,
  capacity,
  spaceLeft,
  termEnd,
}: {
  staked: number;
  capacity: number;
  spaceLeft: number | null;
  termEnd: number | null;
}) {
  const open = spaceLeft ?? Math.max(0, capacity - staked);
  return (
    <StarshipStrip
      className="mt-4"
      name="FTSO 1"
      label="Validator capacity"
      // Under 1 FLR open is full in practice: the node reports dust like 0.29 FLR.
      badge={open < 1 ? { text: "Full", tone: "neutral" } : undefined}
      barPct={capacity > 0 ? (staked / capacity) * 100 : 0}
      barTone="pink"
      left={`${fmtFlrCompact(staked)} FLR staked`}
      right={`${fmtFlrCompact(open)} FLR open of ${fmtFlrCompact(capacity)} FLR`}
      link={{ to: "/nft", text: "FTSO 1 NFTs" }}
      corner={termEnd ? <ValidatorTermNote endUnix={termEnd} /> : undefined}
      footer={<StakingBatchTimer />}
    />
  );
}

/**
 * When the validator's current term ends, read live from the P-chain through
 * /api/rewards (operator 2026-11-09: "everybody can kind of see it so they
 * understand"). Shown in the visitor's own time zone.
 */
function ValidatorTermNote({ endUnix }: { endUnix: number }) {
  const endMs = endUnix * 1000;
  const days = Math.max(0, Math.ceil((endMs - Date.now()) / 86_400_000));
  const when = new Date(endMs).toLocaleString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  });
  if (endMs <= Date.now()) {
    return (
      <>
        <span className="font-medium text-[#FAFAFA]">Term ended.</span> Renewing now.
      </>
    );
  }
  return (
    <>
      Term ends <span className="font-medium text-[#FAFAFA]">{when}</span>
      <span className="block text-[11px]">{days === 1 ? "1 day" : `${days} days`} left</span>
    </>
  );
}

function Ftso2Strip() {
  const series = useFtso2();
  if (!series) return null;
  const goal = Number(FTSO2_GOAL_FLR);
  const latestClose = series.mintDeadline
    ? new Date(series.mintDeadline * 1000).toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : null;

  return (
    <StarshipStrip
      className="mt-3"
      name="FTSO 2"
      label="12 month bond"
      badge={
        series.saleClosed
          ? { text: "Closed", tone: "neutral" }
          : series.anyOpen
            ? { text: "Mint open", tone: "neutral" }
            : { text: "Awaiting close", tone: "neutral" }
      }
      barPct={goal > 0 ? (series.raised / goal) * 100 : 0}
      barTone="pink"
      left={`${goal.toLocaleString("en-US")} FLR raise goal`}
      right={`${series.raised.toLocaleString("en-US", { maximumFractionDigits: 0 })} FLR raised`}
      note={
        series.saleClosed ? (
          FTSO2_BOND_REWARDS_COPY
        ) : (
          <span className="block space-y-1.5">
            <span className="block text-[#FAFAFA]/90">{FTSO2_GOAL_COPY}</span>
            <span className="block text-[#FAFAFA]/90">{FTSO2_GOAL_WINDOW_COPY}</span>
            <Ftso2LaunchNotice saleClosed={series.saleClosed} />
            {latestClose && (
              <span className="block text-[11px]">Latest the sale can close: {latestClose}.</span>
            )}
          </span>
        )
      }
      link={{
        to: "/nft",
        text: series.saleClosed ? "FTSO 2 bonds" : "Mint FTSO 2",
        showArrow: false,
      }}
    />
  );
}

/**
 * The charity Safe: what 5% of FTSO profit has sent it so far, read live
 * through /api/charity (operator 2026-11-26: "funds raised from profits",
 * on the home page where the first term-lot strip was).
 */
function CharityStrip() {
  const { data } = useCharity();
  if (!data) return null;
  const total = data.received_flr ?? data.balance_flr;
  if (total == null) return null;
  const last = data.last_received_unix
    ? new Date(data.last_received_unix * 1000).toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : null;
  return (
    <div className="mt-3 glass-panel p-4 space-y-2">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <span className="flex items-center gap-2 pt-0.5 text-[11px] uppercase tracking-wider text-[#8FA0B8]">
          <HeartHandshake size={14} className="text-[#E85A95]" aria-hidden="true" />
          <span className="font-semibold text-[#FAFAFA]">Charity wallet</span>
          <span aria-hidden="true">·</span>
          5% of FTSO profit
        </span>
        <a
          href={`https://flare-explorer.flare.network/address/${data.address}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 rounded-lg border border-white/12 bg-white/5 px-2.5 py-1 text-xs font-medium text-[#FAFAFA] transition hover:bg-white/10"
        >
          View wallet <ExternalLink size={12} />
        </a>
      </div>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <span className="text-sm font-medium text-[#FAFAFA] tabular-nums">
          {total.toLocaleString("en-US", { maximumFractionDigits: 0 })} FLR{" "}
          {data.received_flr != null ? "raised from profits" : "in the charity wallet"}
        </span>
        {data.payouts != null && last && (
          <span className="text-xs text-[#8FA0B8] tabular-nums">
            {data.payouts} payouts · last {last}
          </span>
        )}
      </div>
    </div>
  );
}

function ProofStat({
  label,
  value,
  sub,
  emphasize,
}: {
  label: string;
  value: string;
  sub?: string;
  emphasize?: boolean;
}) {
  return (
    <Card className="glass-card-hover">
      <CardContent className="p-5">
        <div className="text-[11px] uppercase tracking-wider text-[#8FA0B8]">{label}</div>
        <div
          className={`mt-1 font-bold tabular-nums ${
            emphasize ? "text-3xl text-emerald-400" : "text-2xl text-[#FAFAFA]"
          }`}
        >
          {value}
        </div>
        {sub && <div className="text-xs text-[#8FA0B8] mt-1">{sub}</div>}
      </CardContent>
    </Card>
  );
}

function WhyCard({
  icon,
  title,
  body,
  cta,
}: {
  icon: React.ReactNode;
  title: string;
  body: string;
  cta?: { label: string; href: string; external?: boolean };
}) {
  return (
    <Card className="glass-card-hover">
      <CardContent className="p-6 space-y-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EE1A58]/10 text-[#EE1A58]">
          {icon}
        </div>
        <h3 className="text-lg font-semibold tracking-tight">{title}</h3>
        <p className="text-sm text-[#8FA0B8] leading-relaxed">{body}</p>
        {cta && (
          <a
            href={cta.href}
            target={cta.external ? "_blank" : undefined}
            rel={cta.external ? "noopener noreferrer" : undefined}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#EE1A58] hover:underline"
          >
            {cta.label} <ExternalLink size={13} />
          </a>
        )}
      </CardContent>
    </Card>
  );
}

/**
 * One way to support FlareForward. The whole card is the link — the page used
 * to repeat "Delegate" and "Stake" as buttons in three separate places, so
 * these carry the navigation instead of another row of CTAs.
 */
function SupportCard({
  to,
  icon,
  title,
  body,
}: {
  to: string;
  icon: React.ReactNode;
  title: string;
  body: string;
}) {
  return (
    <Link to={to} className="group block h-full">
      <Card className="h-full transition-colors group-hover:border-[#EE1A58]/40">
        <CardContent className="p-6 flex h-full flex-col">
          <div className="flex items-center gap-3">
            <span className="text-[#EE1A58]">{icon}</span>
            <h3 className="text-base font-semibold tracking-tight group-hover:text-[#EE1A58] transition-colors">
              {title}
            </h3>
          </div>
          <p className="mt-3 flex-1 text-sm text-[#8FA0B8] leading-relaxed">{body}</p>
          <span className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-[#EE1A58]">
            Go <ArrowRight size={13} />
          </span>
        </CardContent>
      </Card>
    </Link>
  );
}
