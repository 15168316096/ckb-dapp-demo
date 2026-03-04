"use client";

import React, { useState } from "react";
import { ccc } from "@ckb-ccc/connector-react";
import {
  startWithdrawFromDao,
  completeWithdrawFromDao,
  type DaoCell,
} from "@/src/lib/dao";
import { shannonsToCKB } from "@/src/lib/utils";

interface DaoCellsProps {
  cells: DaoCell[];
  loading: boolean;
  onSuccess: () => void;
}

export function DaoCells({ cells, loading, onSuccess }: DaoCellsProps) {
  const signer = ccc.useSigner();

  if (loading) {
    return (
      <div className="bg-slate-800/50 border border-slate-700/50 rounded-xl p-6">
        <h2 className="text-lg font-bold text-white mb-4">DAO Cells</h2>
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-20 skeleton rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  if (cells.length === 0) {
    return (
      <div className="bg-slate-800/50 border border-slate-700/50 rounded-xl p-6">
        <h2 className="text-lg font-bold text-white mb-4">DAO Cells</h2>
        <div className="text-center py-12 text-slate-500">
          <svg
            className="w-12 h-12 mx-auto mb-3 text-slate-600"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={1.5}
              d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4"
            />
          </svg>
          <p className="font-medium">No DAO deposits yet</p>
          <p className="text-sm mt-1">
            Deposit CKB above to start earning rewards
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-slate-800/50 border border-slate-700/50 rounded-xl p-6">
      <h2 className="text-lg font-bold text-white mb-4">
        DAO Cells{" "}
        <span className="text-sm font-normal text-slate-400">
          ({cells.length})
        </span>
      </h2>
      <div className="space-y-3">
        {cells.map((cell) => (
          <DaoCellRow
            key={`${cell.outPoint.txHash}-${cell.outPoint.index}`}
            cell={cell}
            signer={signer}
            onSuccess={onSuccess}
          />
        ))}
      </div>
    </div>
  );
}

function DaoCellRow({
  cell,
  signer,
  onSuccess,
}: {
  cell: DaoCell;
  signer: ccc.Signer | undefined;
  onSuccess: () => void;
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [txHash, setTxHash] = useState("");

  const handleAction = async () => {
    if (!signer) return;
    setLoading(true);
    setError("");
    setTxHash("");

    try {
      let hash: string;
      if (cell.status === "deposit") {
        hash = await startWithdrawFromDao(signer, cell);
      } else {
        hash = await completeWithdrawFromDao(signer, cell);
      }
      setTxHash(hash);
      setTimeout(onSuccess, 5000);
    } catch (e: any) {
      setError(e.message || "Transaction failed");
    } finally {
      setLoading(false);
    }
  };

  const isDeposit = cell.status === "deposit";
  const isWithdrawingUnlockable =
    cell.status === "withdrawing" && cell.unlockable;
  const canAct = isDeposit || isWithdrawingUnlockable;

  return (
    <div className="bg-slate-900/50 border border-slate-700/30 rounded-xl p-4 hover:border-slate-600/50 transition-colors">
      <div className="flex items-center justify-between gap-4">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <span
              className={`inline-block w-2 h-2 rounded-full ${
                isDeposit ? "bg-ckb-primary" : "bg-amber-400"
              }`}
            />
            <span className="text-xs font-medium uppercase tracking-wider text-slate-400">
              {isDeposit ? "Deposited" : "Withdrawing"}
            </span>
            {cell.status === "withdrawing" && !cell.unlockable && (
              <span className="text-xs px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-400 border border-amber-500/20">
                Locked
              </span>
            )}
            {cell.status === "withdrawing" && cell.unlockable && (
              <span className="text-xs px-1.5 py-0.5 rounded bg-ckb-primary/10 text-ckb-primary border border-ckb-primary/20">
                Ready
              </span>
            )}
          </div>

          <div className="flex items-baseline gap-3">
            <p className="text-lg font-bold text-white">
              {shannonsToCKB(cell.capacity)} CKB
            </p>
            {cell.compensation !== undefined && cell.compensation > 0n && (
              <p className="text-sm text-ckb-primary font-medium">
                +{shannonsToCKB(cell.compensation)} CKB
              </p>
            )}
          </div>

          {cell.status === "withdrawing" &&
            !cell.unlockable &&
            cell.remainingEpochs !== undefined && (
              <p className="text-xs text-slate-500 mt-1">
                ~{Math.ceil(cell.remainingEpochs * 4)} hours remaining (
                {cell.remainingEpochs.toFixed(1)} epochs)
              </p>
            )}

          <p className="text-xs text-slate-600 mt-1 font-mono truncate">
            {cell.outPoint.txHash.slice(0, 18)}...
          </p>
        </div>

        <div className="flex flex-col items-end gap-2">
          <button
            onClick={handleAction}
            disabled={!signer || !canAct || loading}
            className={`px-4 py-2 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap disabled:opacity-40 disabled:cursor-not-allowed ${
              isDeposit
                ? "bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 border border-amber-500/20"
                : "bg-ckb-primary/10 hover:bg-ckb-primary/20 text-ckb-primary border border-ckb-primary/20"
            }`}
          >
            {loading ? (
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
            ) : isDeposit ? (
              "Withdraw"
            ) : cell.unlockable ? (
              "Unlock"
            ) : (
              "Locked"
            )}
          </button>
        </div>
      </div>

      {error && (
        <div className="mt-3 p-2 rounded-lg bg-red-500/10 border border-red-500/20">
          <p className="text-xs text-red-400">{error}</p>
        </div>
      )}

      {txHash && (
        <div className="mt-3 p-2 rounded-lg bg-ckb-primary/10 border border-ckb-primary/20">
          <p className="text-xs text-ckb-primary">Transaction submitted!</p>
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
