"use client";

import React, { useState } from "react";
import { useWallet } from "@/src/contexts/WalletContext";

const FAUCET_URL = "https://faucet.nervos.org";

export function Faucet() {
  const { address } = useWallet();
  const [copied, setCopied] = useState(false);

  const copyAddress = async () => {
    if (!address) return;
    try {
      await navigator.clipboard.writeText(address);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // fallback ignored
    }
  };

  return (
    <div className="bg-slate-800/50 border border-slate-700/50 rounded-xl p-6">
      <div className="flex items-center gap-2 mb-1">
        <h2 className="text-lg font-bold text-white">Testnet Faucet</h2>
        <span className="text-xs px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-400 border border-blue-500/20">
          Free
        </span>
      </div>
      <p className="text-sm text-slate-400 mb-4">
        Claim free testnet CKB to test DAO deposit and withdrawal. Copy your
        address below, then visit the faucet to claim tokens.
      </p>

      {address && (
        <div className="mb-4">
          <label className="block text-xs text-slate-500 mb-1">
            Your Address
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              value={address}
              readOnly
              className="flex-1 px-4 py-2.5 bg-slate-900 border border-slate-600 rounded-xl text-white text-sm font-mono truncate focus:outline-none"
            />
            <button
              onClick={copyAddress}
              className="px-4 py-2.5 rounded-xl bg-slate-700 hover:bg-slate-600 text-white text-sm font-medium transition-colors whitespace-nowrap border border-slate-600"
            >
              {copied ? "Copied!" : "Copy"}
            </button>
          </div>
        </div>
      )}

      <a
        href={FAUCET_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm transition-colors"
      >
        Open Faucet
        <svg
          className="w-4 h-4"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={2}
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"
          />
        </svg>
      </a>

      <p className="text-xs text-slate-600 mt-4">
        Paste your address on{" "}
        <a
          href={FAUCET_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="text-slate-500 hover:text-slate-400 underline"
        >
          faucet.nervos.org
        </a>{" "}
        to receive up to 300,000 testnet CKB. Tokens typically arrive within a
        few seconds.
      </p>
    </div>
  );
}
