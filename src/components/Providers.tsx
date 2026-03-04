"use client";

import React, { useMemo, type CSSProperties } from "react";
import { ccc } from "@ckb-ccc/connector-react";
import { WalletProvider } from "@/src/contexts/WalletContext";

const connectorStyle: CSSProperties = {
  "--background": "#0f172a",
  "--divider": "rgba(255, 255, 255, 0.08)",
  "--btn-primary": "#1e293b",
  "--btn-primary-hover": "#334155",
  "--btn-secondary": "#1e293b",
  "--btn-secondary-hover": "#334155",
  "--icon-primary": "#FFFFFF",
  "--icon-secondary": "rgba(255, 255, 255, 0.6)",
  color: "#f8fafc",
  "--tip-color": "#94a3b8",
} as CSSProperties;

/**
 * Custom SignersController that skips dummy/fallback wallet signers.
 * CCC's default controller registers MetaMask, OKX, UniSat, UTXO Global
 * as "dummy" link-redirect signers even when those wallets aren't installed.
 * Each registered signer gets probed via isConnected(), which floods wallet
 * extensions with concurrent RPC requests and triggers rate limiting.
 */
class LeanSignersController extends ccc.SignersController {
  async addDummySigners() {
    // Skip dummy link signers entirely — only real detected wallets are registered
  }
}

export function Providers({ children }: { children: React.ReactNode }) {
  const defaultClient = useMemo(() => new ccc.ClientPublicTestnet(), []);
  const clientOptions = useMemo(
    () => [
      { name: "CKB Testnet", client: new ccc.ClientPublicTestnet() },
      { name: "CKB Mainnet", client: new ccc.ClientPublicMainnet() },
    ],
    [],
  );
  const signersController = useMemo(() => new LeanSignersController(), []);

  return (
    <ccc.Provider
      connectorProps={{ style: connectorStyle }}
      defaultClient={defaultClient}
      clientOptions={clientOptions}
      signersController={signersController}
    >
      <WalletProvider>{children}</WalletProvider>
    </ccc.Provider>
  );
}
