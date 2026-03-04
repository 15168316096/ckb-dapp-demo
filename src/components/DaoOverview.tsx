"use client";

import React from "react";
import { shannonsToCKB } from "@/src/lib/utils";
import type { DaoCell } from "@/src/lib/dao";

interface DaoOverviewProps {
  cells: DaoCell[];
  loading: boolean;
}

export function DaoOverview({ cells, loading }: DaoOverviewProps) {
  const totalDeposited = cells.reduce((sum, c) => sum + c.capacity, 0n);
  const totalCompensation = cells.reduce(
    (sum, c) => sum + (c.compensation ?? 0n),
    0n,
  );
  const depositCount = cells.filter((c) => c.status === "deposit").length;
  const withdrawingCount = cells.filter(
    (c) => c.status === "withdrawing",
  ).length;

  const stats = [
    {
      label: "Total Deposited",
      value: loading ? null : `${shannonsToCKB(totalDeposited)} CKB`,
      color: "text-white",
    },
    {
      label: "Estimated Compensation",
      value: loading ? null : `+${shannonsToCKB(totalCompensation)} CKB`,
      color: "text-ckb-primary",
    },
    {
      label: "Active Deposits",
      value: loading ? null : String(depositCount),
      color: "text-white",
    },
    {
      label: "Pending Withdrawals",
      value: loading ? null : String(withdrawingCount),
      color: "text-amber-400",
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {stats.map((stat) => (
        <div
          key={stat.label}
          className="bg-slate-800/50 border border-slate-700/50 rounded-xl p-5"
        >
          <p className="text-sm text-slate-400 mb-1">{stat.label}</p>
          {stat.value !== null ? (
            <p className={`text-xl font-bold ${stat.color}`}>{stat.value}</p>
          ) : (
            <div className="h-7 w-32 skeleton rounded mt-1" />
          )}
        </div>
      ))}
    </div>
  );
}
