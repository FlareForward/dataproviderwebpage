import { useCallback, useMemo, useState } from "react";
import { useAccount, usePublicClient, useReadContracts, useWriteContract } from "wagmi";
import { toast } from "sonner";
import {
  FTSO2_SALE_WINDOW_REWARDS_ADDRESS,
  VISITOR_BOND_TIERS,
  ftso2SaleWindowRewardsAbi,
  termBondAbi,
  type BondTier,
} from "../lib/bondLot";
import { TERM_CHAIN } from "../lib/flare";
import { claimPositiveSaleWindowChunks } from "../lib/saleWindowRewards";

const ZERO = "0x0000000000000000000000000000000000000000" as const;

type LiveFtso2Tier = BondTier & { kind: "term"; address: `0x${string}` };

export type SaleWindowClaimPhase = "idle" | "claiming" | "claimed" | "failed";

export interface SaleWindowRewardTier {
  tier: LiveFtso2Tier;
  held: number;
  tokenIds: bigint[];
  claimableWei: bigint;
}

const LIVE_FTSO2_TIERS = VISITOR_BOND_TIERS.filter(
  (tier): tier is LiveFtso2Tier => tier.series === "FTSO 2" && tier.kind === "term",
);

export function useSaleWindowRewards(viewedAddress?: `0x${string}`) {
  const { address, status } = useAccount();
  const owner = viewedAddress ?? address;
  const isConnected = status === "connected";
  const isViewingConnectedWallet =
    !!address && !!owner && address.toLowerCase() === owner.toLowerCase();
  const publicClient = usePublicClient({ chainId: TERM_CHAIN.id });
  const { writeContractAsync } = useWriteContract();
  const [phase, setPhase] = useState<SaleWindowClaimPhase>("idle");
  const [activeTierKey, setActiveTierKey] = useState<string | null>(null);
  const [lastTx, setLastTx] = useState<`0x${string}` | null>(null);
  const active = !!FTSO2_SALE_WINDOW_REWARDS_ADDRESS && LIVE_FTSO2_TIERS.length > 0;

  const {
    data: balances,
    refetch: refetchBalances,
    isLoading: balancesLoading,
    isError: balancesError,
  } = useReadContracts({
    contracts: active
      ? LIVE_FTSO2_TIERS.map((tier) => ({
          address: tier.address,
          abi: termBondAbi,
          functionName: "balanceOf" as const,
          args: [owner ?? ZERO] as const,
          chainId: TERM_CHAIN.id,
        }))
      : [],
    query: { enabled: active && !!owner, refetchInterval: 30_000, refetchOnWindowFocus: true },
  });

  const indexCalls = useMemo(
    () =>
      LIVE_FTSO2_TIERS.flatMap((tier, tierIndex) => {
        const held = Number((balances?.[tierIndex]?.result as bigint | undefined) ?? 0n);
        return Array.from({ length: held }, (_, index) => ({ tier, index }));
      }),
    [balances],
  );

  const {
    data: ids,
    refetch: refetchIds,
    isLoading: idsLoading,
    isError: idsError,
  } = useReadContracts({
    contracts: active
      ? indexCalls.map(({ tier, index }) => ({
          address: tier.address,
          abi: termBondAbi,
          functionName: "tokenOfOwnerByIndex" as const,
          args: [owner ?? ZERO, BigInt(index)] as const,
          chainId: TERM_CHAIN.id,
        }))
      : [],
    query: { enabled: active && !!owner && indexCalls.length > 0 },
  });

  const tokenIdsByTier = useMemo(() => {
    const byTier = new Map<string, bigint[]>();
    indexCalls.forEach(({ tier }, index) => {
      const tokenId = ids?.[index]?.result as bigint | undefined;
      if (tokenId == null) return;
      const tokenIds = byTier.get(tier.key) ?? [];
      tokenIds.push(tokenId);
      byTier.set(tier.key, tokenIds);
    });
    return byTier;
  }, [ids, indexCalls]);

  const claimableCalls = useMemo(
    () => {
      const rewardsAddress = FTSO2_SALE_WINDOW_REWARDS_ADDRESS;
      if (!active || !rewardsAddress) return [];
      return LIVE_FTSO2_TIERS.flatMap((tier) => {
        const tokenIds = tokenIdsByTier.get(tier.key) ?? [];
        return tokenIds.length > 0
          ? [
              {
                tier,
                contract: {
                  address: rewardsAddress,
                  abi: ftso2SaleWindowRewardsAbi,
                  functionName: "claimableMany" as const,
                  args: [tier.address, tokenIds] as const,
                  chainId: TERM_CHAIN.id,
                },
              },
            ]
          : [];
      });
    },
    [active, tokenIdsByTier],
  );

  const {
    data: claimable,
    refetch: refetchClaimable,
    isLoading: claimableLoading,
    isError: claimableError,
  } = useReadContracts({
    contracts: claimableCalls.map((call) => call.contract),
    query: {
      enabled: active && claimableCalls.length > 0,
      refetchInterval: 30_000,
      refetchOnWindowFocus: true,
    },
  });

  const perTier = useMemo<SaleWindowRewardTier[]>(() => {
    return LIVE_FTSO2_TIERS.map((tier, tierIndex) => {
      const callIndex = claimableCalls.findIndex((call) => call.tier.key === tier.key);
      return {
        tier,
        held: Number((balances?.[tierIndex]?.result as bigint | undefined) ?? 0n),
        tokenIds: tokenIdsByTier.get(tier.key) ?? [],
        claimableWei:
          callIndex >= 0
            ? ((claimable?.[callIndex]?.result as bigint | undefined) ?? 0n)
            : 0n,
      };
    });
  }, [balances, claimable, claimableCalls, tokenIdsByTier]);

  const claimableWei = perTier.reduce((total, tier) => total + tier.claimableWei, 0n);
  const held = perTier.reduce((total, tier) => total + tier.held, 0);
  const readFailed =
    balances?.some((result) => result.status === "failure") ||
    ids?.some((result) => result.status === "failure") ||
    claimable?.some((result) => result.status === "failure") ||
    false;
  const mayClaim =
    active && isConnected && isViewingConnectedWallet && claimableWei > 0n;

  const refresh = useCallback(async () => {
    await refetchBalances();
    await refetchIds();
    await refetchClaimable();
  }, [refetchBalances, refetchClaimable, refetchIds]);

  const claimTierRewards = useCallback(
    async (reward: SaleWindowRewardTier) => {
      const rewardsAddress = FTSO2_SALE_WINDOW_REWARDS_ADDRESS;
      if (!rewardsAddress || !publicClient || reward.tokenIds.length === 0) return;
      setActiveTierKey(reward.tier.key);
      const claimed = await claimPositiveSaleWindowChunks(
        reward.tokenIds,
        (chunk) =>
          publicClient.readContract({
            address: rewardsAddress,
            abi: ftso2SaleWindowRewardsAbi,
            functionName: "claimableMany",
            args: [reward.tier.address, chunk],
          }),
        async (chunk) => {
          const hash = await writeContractAsync({
            address: rewardsAddress,
            abi: ftso2SaleWindowRewardsAbi,
            functionName: "claim",
            args: [reward.tier.address, chunk],
            chainId: TERM_CHAIN.id,
          });
          await publicClient.waitForTransactionReceipt({ hash });
          setLastTx(hash);
        },
      );
      if (claimed.length > 0) {
        toast.success(`${reward.tier.name}: delegation rewards claimed as WFLR`);
      }
    },
    [publicClient, writeContractAsync],
  );

  const finishClaim = useCallback(
    async (action: () => Promise<void>) => {
      if (!mayClaim || phase === "claiming") return;
      setLastTx(null);
      setPhase("claiming");
      try {
        await action();
        setPhase("claimed");
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        if (/rejected|denied|User rejected/i.test(message)) {
          setPhase("idle");
          return;
        }
        setPhase("failed");
        toast.error("Claim failed", { description: message.slice(0, 160) });
      } finally {
        setActiveTierKey(null);
        void refresh();
      }
    },
    [mayClaim, phase, refresh],
  );

  const claimTier = useCallback(
    async (tierKey: string) => {
      const reward = perTier.find((tier) => tier.tier.key === tierKey);
      if (!reward || reward.claimableWei <= 0n) return;
      await finishClaim(() => claimTierRewards(reward));
    },
    [claimTierRewards, finishClaim, perTier],
  );

  const claimAll = useCallback(async () => {
    await finishClaim(async () => {
      for (const reward of perTier) {
        if (reward.claimableWei > 0n) await claimTierRewards(reward);
      }
    });
  }, [claimTierRewards, finishClaim, perTier]);

  return {
    active,
    isConnected,
    isViewingConnectedWallet,
    isLoading:
      active && !!owner && (balancesLoading || idsLoading || claimableLoading),
    isError: active && (balancesError || idsError || claimableError || readFailed),
    held,
    perTier,
    claimableWei,
    mayClaim,
    phase,
    activeTierKey,
    lastTx,
    claimTier,
    claimAll,
    refresh,
  };
}
