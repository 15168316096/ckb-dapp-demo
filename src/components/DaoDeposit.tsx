"use client";

import React, { useState } from "react";
import { ccc } from "@ckb-ccc/connector-react";
import { depositToDao } from "@/src/lib/dao";

interface DaoDepositProps {
  onSuccess: () => void;
}

export function DaoDeposit({ onSuccess }: DaoDepositProps) {
  const signer = ccc.useSigner();
  const [amount, setAmount] = useState("");
  const [loading, setLoading] = useState(false);
  const [txHash, setTxHash] = useState("");
  const [error, setError] = useState("");

  const handleDeposit = async () => {
    if (!signer || !amount) return;

    setLoading(true);
    setError("");
    setTxHash("");

    try {
      const hash = await depositToDao(signer, amount);
      setTxHash(hash);
      setAmount("");
      setTimeout(onSuccess, 3000);
    } catch (e: any) {
      setError(e.message || "Deposit failed");
    } finally {
      setLoading(false);
    }
  };

  const isValid = parseFloat(amount) >= 102;

  return (
    <div className="bg-slate-800/50 border border-slate-700/50 rounded-xl p-6">
      <h2 className="text-lg font-bold text-white mb-1">Deposit to DAO</h2>
      <p className="text-sm text-slate-400 mb-5">
        Lock your CKB to earn secondary issuance rewards. Minimum deposit: 102
        CKB.
      </p>

      <div className="flex gap-3">
        <div className="flex-1 relative">
          <input
            type="number"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="Amount (CKB)"
            min="102"
            step="1"
            disabled={!signer || loading}
            className="w-full px-4 py-3 bg-slate-900 border border-slate-600 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-ckb-primary/50 focus:border-ckb-primary disabled:opacity-50 disabled:cursor-not-allowed"
          />
          <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm text-slate-500">
            CKB
          </span>
        </div>

        <button
          onClick={handleDeposit}
          disabled={!signer || !isValid || loading}
          className="px-8 py-3 rounded-xl bg-ckb-primary hover:bg-ckb-dark text-white font-semibold transition-colors disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-ckb-primary whitespace-nowrap"
        >
          {loading ? (
            <span className="flex items-center gap-2">
              <svg
                className="animate-spin h-4 w-4"
                viewBox="0 0 24 24"
                fill="none"
              >
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="4"
                />
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                />
              </svg>
              Depositing...
            </span>
          ) : (
            "Deposit"
          )}
        </button>
      </div>

      {!signer && (
        <p className="text-sm text-amber-400 mt-3">
          Please connect your wallet first.
        </p>
      )}

      {error && (
        <div className="mt-4 p-3 rounded-lg bg-red-500/10 border border-red-500/20">
          <p className="text-sm text-red-400">{error}</p>
        </div>
      )}

      {txHash && (
        <div className="mt-4 p-3 rounded-lg bg-ckb-primary/10 border border-ckb-primary/20">
          <p className="text-sm text-ckb-primary">Deposit submitted!</p>
          <a
            href={`https://pudge.explorer.nervos.org/transaction/${txHash}`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs text-ckb-light underline break-all"
          >
            {txHash}
          </a>
        </div>
      )}
    </div>
  );
}
