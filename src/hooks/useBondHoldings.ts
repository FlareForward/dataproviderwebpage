import { useMemo } from "react";
import { useReadContracts } from "wagmi";
import { isAddress } from "viem";
import {
  bondLotAbi,
  isShareTier,
  isTermTier,
  termBondAbi,
  VISITOR_BOND_TIERS,
  type BondTier,
} from "../lib/bondLot";
import { TERM_CHAIN } from "../lib/flare";
import { sumBondHoldings, type BondHoldingsTotal } from "../lib/bondHoldings";

const SHARE_TIERS = VISITOR_BOND_TIERS.filter(
  (t): t is BondTier & { address: `0x${string}` } => isShareTier(t) && !!t.address,
);
const TERM_TIERS = VISITOR_BOND_TIERS.filter(
  (t): t is BondTier & { kind: "term"; address: `0x${string}` } => isTermTier(t) && !!t.address,
);

const ZERO = "0x0000000000000000000000000000000000000000" as const;

/** Total FLR behind a wallet's bonds, read from every live lot contract. */
export function useBondHoldings(
  address: `0x${string}` | undefined,
): BondHoldingsTotal & { isLoading: boolean } {
  const valid = !!address && isAddress(address);
  const owner = valid ? address : ZERO;

  const share = useReadContracts({
    contracts: SHARE_TIERS.flatMap((tier) => [
      { address: tier.address, abi: bondLotAbi, functionName: "balanceOf" as const, args: [owner] as const },
      { address: tier.address, abi: bondLotAbi, functionName: "mintPrice" as const },
    ]),
    query: { enabled: valid && SHARE_TIERS.length > 0, refetchInterval: 60_000 },
  });

  const term = useReadContracts({
    contracts: TERM_TIERS.flatMap((tier) => [
      {
        address: tier.address,
        abi: termBondAbi,
        functionName: "balanceOf" as const,
        args: [owner] as const,
        chainId: TERM_CHAIN.id,
      },
      { address: tier.address, abi: termBondAbi, functionName: "mintPrice" as const, chainId: TERM_CHAIN.id },
    ]),
    query: { enabled: valid && TERM_TIERS.length > 0, refetchInterval: 60_000 },
  });

  const total = useMemo(() => {
    const reads = [
      ...SHARE_TIERS.map((_, i) => ({
        held: share.data?.[i * 2]?.result as bigint | undefined,
        priceWei: share.data?.[i * 2 + 1]?.result as bigint | undefined,
      })),
      ...TERM_TIERS.map((_, i) => ({
        held: term.data?.[i * 2]?.result as bigint | undefined,
        priceWei: term.data?.[i * 2 + 1]?.result as bigint | undefined,
      })),
    ];
    return sumBondHoldings(reads);
  }, [share.data, term.data]);

  return { ...total, isLoading: valid && (share.isLoading || term.isLoading) };
}
