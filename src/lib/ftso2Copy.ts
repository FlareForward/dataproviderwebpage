export const FTSO2_GOAL_FLR = 3_000_000n;

export const FTSO2_GOAL_COPY =
  "Goal: 3,000,000 FLR. When the goal is reached we announce it, and the FTSO 2 validator launches 24 hours later.";

export const FTSO2_GOAL_WINDOW_COPY =
  "The sale stays open during those 24 hours, so you can still buy and go straight into staking.";

export const FTSO2_DELEGATION_COPY =
  "When you mint, your FLR is delegated to the FlareForward FTSO and starts earning delegation rewards. This is delegation, not staking, and it is the lower rate. You claim those rewards on the bonds page.";

export const FTSO2_BOND_REWARDS_COPY =
  "Once the lot closes and the bond is staked to the validator, your bond earns bond rewards instead, claimed the same way.";

export const FTSO2_SNAPSHOT_COPY =
  "Rewards start with the first reward snapshot after your FLR is delegated.";

export type Ftso2LaunchState =
  | { status: "scheduled"; launchAt: number }
  | { status: "launching" }
  | null;

export function getFtso2LaunchState(
  launchAt: number | null,
  saleClosed: boolean,
  now = Math.floor(Date.now() / 1000),
): Ftso2LaunchState {
  if (saleClosed || launchAt == null) return null;
  return launchAt > now ? { status: "scheduled", launchAt } : { status: "launching" };
}

export function formatFtso2LaunchNotice(state: Exclude<Ftso2LaunchState, null>): string {
  if (state.status === "launching") return "FTSO 2 is launching.";
  const when = new Date(state.launchAt * 1000).toLocaleString(undefined, {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  });
  return `Goal reached. FTSO 2 launches ${when}. The sale stays open until then.`;
}
