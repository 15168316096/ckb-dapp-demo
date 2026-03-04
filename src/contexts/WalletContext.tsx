"use client";

import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  useRef,
  type ReactNode,
} from "react";
import { ccc } from "@ckb-ccc/connector-react";
import { shannonsToCKB } from "@/src/lib/utils";
import type { CKBScript } from "@/src/lib/rpc";

interface WalletState {
  address: string;
  balance: string;
  lockScript: CKBScript | null;
  refreshBalance: () => Promise<void>;
}

const WalletContext = createContext<WalletState>({
  address: "",
  balance: "",
  lockScript: null,
  refreshBalance: async () => {},
});

export function useWallet() {
  return useContext(WalletContext);
}

const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function withRetry<T>(
  fn: () => Promise<T>,
  retries = 4,
  baseDelayMs = 1500,
): Promise<T> {
  for (let i = 0; i < retries; i++) {
    try {
      return await fn();
    } catch (e: any) {
      const isRateLimit =
        e?.message?.includes("rate limit") ||
        e?.message?.includes("rate limited");
      if (isRateLimit && i < retries - 1) {
        await delay(baseDelayMs * (i + 1));
        continue;
      }
      throw e;
    }
  }
  throw new Error("Max retries reached");
}

export function WalletProvider({ children }: { children: ReactNode }) {
  const signer = ccc.useSigner();
  const [address, setAddress] = useState("");
  const [balance, setBalance] = useState("");
  const [lockScript, setLockScript] = useState<CKBScript | null>(null);
  const initRef = useRef(0);

  const fetchBalance = useCallback(async () => {
    if (!signer) return;
    try {
      const cap = await withRetry(() => signer.getBalance());
      setBalance(shannonsToCKB(cap));
    } catch (e) {
      console.error("Failed to fetch balance:", e);
    }
  }, [signer]);

  useEffect(() => {
    if (!signer) {
      setAddress("");
      setBalance("");
      setLockScript(null);
      return;
    }

    const generation = ++initRef.current;

    (async () => {
      // Wait for CCC's internal signer probing (isConnected calls) to settle
      // before making our own requests to the wallet extension.
      await delay(1200);
      if (generation !== initRef.current) return;

      try {
        const addr = await withRetry(() => signer.getRecommendedAddress());
        if (generation !== initRef.current) return;
        setAddress(addr);

        const addressObj = await ccc.Address.fromString(addr, signer.client);
        const script = addressObj.script;
        if (generation !== initRef.current) return;
        setLockScript({
          code_hash: script.codeHash,
          hash_type: script.hashType as "type" | "data",
          args: script.args,
        });

        // Small gap between address and balance calls
        await delay(300);
        if (generation !== initRef.current) return;

        const cap = await withRetry(() => signer.getBalance());
        if (generation !== initRef.current) return;
        setBalance(shannonsToCKB(cap));
      } catch (e) {
        if (generation === initRef.current) {
          console.error("Failed to initialize wallet:", e);
        }
      }
    })();
  }, [signer]);

  return (
    <WalletContext.Provider
      value={{ address, balance, lockScript, refreshBalance: fetchBalance }}
    >
      {children}
    </WalletContext.Provider>
  );
}
