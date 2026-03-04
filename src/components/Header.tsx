"use client";

import React from "react";
import { ccc } from "@ckb-ccc/connector-react";
import { truncateAddress } from "@/src/lib/utils";
import { useWallet } from "@/src/contexts/WalletContext";

export function Header() {
  const { open, wallet } = ccc.useCcc();
  const { address, balance } = useWallet();

  return (
    <header className="border-b border-slate-800 bg-slate-900/80 backdrop-blur-sm sticky top-0 z-50">
      <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-ckb-primary to-emerald-400 flex items-center justify-center">
            <span className="text-white font-bold text-sm">N</span>
          </div>
          <h1 className="text-lg font-bold text-white">Nervos DAO</h1>
          <span className="text-xs px-2 py-0.5 rounded-full bg-ckb-primary/10 text-ckb-primary border border-ckb-primary/20">
            Testnet
          </span>
        </div>

        {wallet ? (
          <button
            onClick={open}
            className="flex items-center gap-3 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 transition-colors"
          >
            {wallet.icon && (
              <img
                src={wallet.icon}
                alt="wallet"
                className="w-5 h-5 rounded-full"
              />
            )}
            <div className="text-right">
              <p className="text-sm font-semibold text-white">
                {balance ? `${balance} CKB` : "..."}
              </p>
              <p className="text-xs text-slate-400">
                {truncateAddress(address, 8, 6)}
              </p>
            </div>
          </button>
        ) : (
          <button
            onClick={open}
            className="px-5 py-2.5 rounded-xl bg-ckb-primary hover:bg-ckb-dark text-white font-semibold text-sm transition-colors"
          >
            Connect Wallet
          </button>
        )}
      </div>
    </header>
  );
}
