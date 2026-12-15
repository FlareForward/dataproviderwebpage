import { ReactNode } from "react";
import { WagmiProvider, createConfig, http } from "wagmi";
import { injected, walletConnect } from "wagmi/connectors";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { chain, FLARE_RPC_URL, TERM_CHAIN } from "../lib/flare";
import { TERM_PREVIEW } from "../lib/termPreview";
import { ledger } from "../lib/connectors/ledger";

// Public WalletConnect Cloud project ID. This is not a secret: Vite inlines
// VITE_* values into the client bundle, so a project ID is always visible in
// the shipped app. We bake in a default so WalletConnect works in every
// deployment without extra build-env configuration; an env var still overrides
// it for local dev or a different project.
const DEFAULT_WALLETCONNECT_PROJECT_ID = "edbee77ea21c931eea27d81df91ac7b9";

const projectId =
  (import.meta.env.VITE_WALLETCONNECT_PROJECT_ID as string | undefined) ||
  DEFAULT_WALLETCONNECT_PROJECT_ID;

/** Whether the WalletConnect-based connectors can be offered. */
export const walletConnectEnabled = Boolean(projectId);

/**
 * Locate the D'CENT-injected EIP-1193 provider. The D'CENT browser extension
 * flags its provider with `isDcentWallet`; we also scan a multi-provider
 * `providers` array in case several wallets are injected side by side.
 */
function dcentProvider(window?: any) {
  const eth = window?.ethereum;
  if (!eth) return undefined;
  const isDcent = (p: any) =>
    Boolean(p && (p.isDcentWallet || p.isDcent || p.isDCENT));
  if (isDcent(eth)) return eth;
  const providers = eth.providers as any[] | undefined;
  return providers?.find(isDcent);
}

/**
 * Locate the Rabby-injected EIP-1193 provider. Rabby exposes `window.rabby`
 * and flags its provider with `isRabby`; like D'CENT we also scan a
 * multi-provider `providers` array in case several wallets are injected.
 */
function rabbyProvider(window?: any) {
  if (window?.rabby) return window.rabby;
  const eth = window?.ethereum;
  if (!eth) return undefined;
  const isRabby = (p: any) => Boolean(p && p.isRabby);
  if (isRabby(eth)) return eth;
  const providers = eth.providers as any[] | undefined;
  return providers?.find(isRabby);
}

const connectors = [
  ledger({ projectId }),
  injected({
    target: {
      id: "dcent",
      name: "D'CENT",
      provider: dcentProvider,
    },
  }),
  injected({
    target: {
      id: "rabby",
      name: "Rabby",
      provider: rabbyProvider,
    },
  }),
  injected({ target: "metaMask" }),
  // Generic injected provider (connector id "injected"): whatever wallet the
  // page is running inside. This is how mobile wallets with a built-in browser
  // (Bifrost and others) connect; they inject window.ethereum but are not one
  // of the named wallets above.
  injected(),
  ...(projectId
    ? [
        walletConnect({
          projectId,
          showQrModal: true,
          metadata: {
            name: "FlareForward",
            description: "Flare Network data provider dashboard and delegation portal",
            // Must match the origin the app is actually served from. WalletConnect
            // verifies (and mobile wallets deep-link back to) this URL; a mismatch
            // silently breaks the session so the wallet never surfaces the signing
            // request. Derive it from the live origin so it's correct on every
            // deployment domain instead of hardcoding one.
            url:
              typeof window !== "undefined"
                ? window.location.origin
                : "https://ftso.flareforward.com",
            icons: [],
          },
        }),
      ]
    : []),
];

const chains = (TERM_PREVIEW ? [chain, TERM_CHAIN] : [chain]) as [typeof chain, ...typeof TERM_CHAIN[]];
const transports = TERM_PREVIEW
  ? { [chain.id]: http(FLARE_RPC_URL), [TERM_CHAIN.id]: http(TERM_PREVIEW.rpc) }
  : { [chain.id]: http(FLARE_RPC_URL) };

export const wagmiConfig = createConfig({
  chains,
  connectors,
  transports,
});

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 2, staleTime: 5_000 },
  },
});

export function Web3Provider({ children }: { children: ReactNode }) {
  return (
    <WagmiProvider config={wagmiConfig}>
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    </WagmiProvider>
  );
}
