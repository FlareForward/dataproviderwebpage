/**
 * "In your NFTs": the FLR a wallet's bonds stand for, summed per lot as
 * held x mintPrice. Both numbers come from each lot contract, so the total
 * cannot drift from what the holder actually paid.
 */
export interface LotHoldingRead {
  /** balanceOf(wallet); undefined while loading or if the read failed. */
  held: bigint | undefined;
  /** mintPrice(); undefined while loading or if the read failed. */
  priceWei: bigint | undefined;
}

export interface BondHoldingsTotal {
  /** NFTs held across every lot. */
  count: number;
  /** Lots with at least one NFT held. */
  lots: number;
  /** Sum of held x mintPrice, in wei. */
  principalWei: bigint;
  /** False when any lot's read is missing, so the total may be short. */
  complete: boolean;
}

export function sumBondHoldings(reads: LotHoldingRead[]): BondHoldingsTotal {
  let count = 0;
  let lots = 0;
  let principalWei = 0n;
  let complete = true;
  for (const { held, priceWei } of reads) {
    if (held == null) {
      complete = false;
      continue;
    }
    if (held === 0n) continue;
    count += Number(held);
    lots += 1;
    if (priceWei == null) {
      complete = false;
      continue;
    }
    principalWei += held * priceWei;
  }
  return { count, lots, principalWei, complete };
}
