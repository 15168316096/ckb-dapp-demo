"use client";

import React, { useCallback, useEffect, useState } from "react";
import { ccc } from "@ckb-ccc/connector-react";
import { Header } from "@/src/components/Header";
import { DaoOverview } from "@/src/components/DaoOverview";
import { DaoDeposit } from "@/src/components/DaoDeposit";
import { DaoCells } from "@/src/components/DaoCells";
import { Faucet } from "@/src/components/Faucet";
import { useWallet } from "@/src/contexts/WalletContext";
import { fetchDaoCells, type DaoCell } from "@/src/lib/dao";

export default function Home() {
  const signer = ccc.useSigner();
  const { client } = ccc.useCcc();
  const { lockScript, refreshBalance } = useWallet();
  const [cells, setCells] = useState<DaoCell[]>([]);
  const [loading, setLoading] = useState(false);

  const loadCells = useCallback(async () => {
    if (!lockScript || !client) {
      setCells([]);
      return;
    }

    setLoading(true);
    try {
      const daoCells = await fetchDaoCells(lockScript, client);
      setCells(daoCells);
    } catch (e) {
      console.error("Failed to load DAO cells:", e);
    } finally {
      setLoading(false);
    }
  }, [lockScript, client]);

  useEffect(() => {
    loadCells();
  }, [loadCells]);

  const handleTxSuccess = useCallback(async () => {
    await loadCells();
    await refreshBalance();
  }, [loadCells, refreshBalance]);

  return (
    <div className="min-h-screen bg-slate-950">
      <Header />

      <main className="max-w-6xl mx-auto px-4 py-8 space-y-6">
        {/* Banner */}
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-slate-800 via-slate-800 to-slate-900 border border-slate-700/50 p-8">
          <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNjAiIGhlaWdodD0iNjAiIHZpZXdCb3g9IjAgMCA2MCA2MCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48ZyBmaWxsPSJub25lIiBmaWxsLXJ1bGU9ImV2ZW5vZGQiPjxnIGZpbGw9IiMyMDI4M2EiIGZpbGwtb3BhY2l0eT0iMC40Ij48cGF0aCBkPSJNMzYgMzRoLTJ2LTRoMnY0em0wLTZ2LTRoLTJ2NGgyem0tNiA2di00aC0ydjRoMnptMC02di00aC0ydjRoMnoiLz48L2c+PC9nPjwvc3ZnPg==')] opacity-30" />
          <div className="relative">
            <h2 className="text-2xl font-bold text-white mb-2">
              Nervos DAO
            </h2>
            <p className="text-slate-400 max-w-xl">
              Deposit your CKB into Nervos DAO to receive secondary issuance
              rewards, protecting your holdings from dilution. The lock period
              is approximately 30 days (180 epochs).
            </p>
          </div>
        </div>

        {/* Faucet */}
        <Faucet />

        {/* Overview Stats */}
        {signer && <DaoOverview cells={cells} loading={loading} />}

        {/* Deposit Form */}
        <DaoDeposit onSuccess={handleTxSuccess} />

        {/* DAO Cells */}
        {signer && (
          <DaoCells
            cells={cells}
            loading={loading}
            onSuccess={handleTxSuccess}
          />
        )}

        {/* Info Section */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-8">
          <InfoCard
            title="How Deposit Works"
            description="Send a transaction to lock your CKB in a Nervos DAO cell. Your tokens start earning secondary issuance rewards immediately."
          />
          <InfoCard
            title="Withdrawal Process"
            description="Withdrawal requires two phases: first initiate (Phase 1), then wait for the lock period to expire before unlocking (Phase 2)."
          />
          <InfoCard
            title="Compensation"
            description="Rewards are calculated using the Accumulated Rate (AR) from block headers. The longer you deposit, the more compensation you earn."
          />
        </div>
      </main>

      <footer className="border-t border-slate-800 mt-16">
        <div className="max-w-6xl mx-auto px-4 py-6 text-center text-sm text-slate-500">
          Built with{" "}
          <a
            href="https://github.com/ckb-devrel/ccc"
            target="_blank"
            rel="noopener noreferrer"
            className="text-ckb-primary hover:underline"
          >
            CCC
          </a>{" "}
          |{" "}
          <a
            href="https://github.com/nervosnetwork/rfcs/tree/master/rfcs/0023-dao-deposit-withdraw"
            target="_blank"
            rel="noopener noreferrer"
            className="text-ckb-primary hover:underline"
          >
            RFC 0023
          </a>
        </div>
      </footer>
    </div>
  );
}

function InfoCard({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="bg-slate-800/30 border border-slate-700/30 rounded-xl p-5">
      <h3 className="text-sm font-semibold text-white mb-2">{title}</h3>
      <p className="text-sm text-slate-400 leading-relaxed">{description}</p>
    </div>
  );
}
