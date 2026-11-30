export const MAX_SALE_WINDOW_CLAIM_IDS = 20;

export function saleWindowClaimChunks(
  tokenIds: bigint[],
  chunkSize = MAX_SALE_WINDOW_CLAIM_IDS,
): bigint[][] {
  if (!Number.isInteger(chunkSize) || chunkSize < 1) {
    throw new Error("Claim chunk size must be a positive integer");
  }
  const chunks: bigint[][] = [];
  for (let start = 0; start < tokenIds.length; start += chunkSize) {
    chunks.push(tokenIds.slice(start, start + chunkSize));
  }
  return chunks;
}

/** Read before every write because the contract rejects a zero-value batch. */
export async function claimPositiveSaleWindowChunks(
  tokenIds: bigint[],
  claimableMany: (chunk: bigint[]) => Promise<bigint>,
  claim: (chunk: bigint[]) => Promise<void>,
): Promise<bigint[][]> {
  const claimed: bigint[][] = [];
  for (const chunk of saleWindowClaimChunks(tokenIds)) {
    if ((await claimableMany(chunk)) <= 0n) continue;
    await claim(chunk);
    claimed.push(chunk);
  }
  return claimed;
}

