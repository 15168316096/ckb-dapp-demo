import { ccc } from "@ckb-ccc/connector-react";
import {
  getCells,
  getHeader,
  getHeaderByNumber,
  getTipHeader,
  type CKBScript,
  type IndexerCell,
} from "./rpc";
import {
  calculateDaoSince,
  calculateMaxWithdrawCapacity,
  calculateOccupiedCapacity,
  encodeWitnessArgs,
  epochToFloat,
  extractAR,
  le64HexToNumber,
  numberToLE64Hex,
  parseEpoch,
  isDaoUnlockable,
} from "./utils";

// --- Constants ---

const DAO_MINIMUM_CAPACITY = 10200000000n; // 102 CKB minimum for a DAO cell
const DAO_TX_FEE = 100000n; // 0.001 CKB

// --- Types ---

export interface DaoCell {
  outPoint: { txHash: string; index: string };
  capacity: bigint;
  lock: CKBScript;
  type: CKBScript;
  data: string;
  blockNumber: string;
  status: "deposit" | "withdrawing";
  depositBlockNumber?: bigint;
  depositBlockHash?: string;
  compensation?: bigint;
  unlockable?: boolean;
  remainingEpochs?: number;
}

// --- Resolve DAO script info from CCC client (network-aware) ---

let cachedDaoInfo: { codeHash: string; hashType: string; args: string } | null =
  null;
let cachedDaoClientUrl: string | null = null;

async function getDaoTypeScript(
  client: ccc.Client,
): Promise<{ codeHash: string; hashType: string; args: string }> {
  const clientUrl = (client as any).url ?? "";
  if (cachedDaoInfo && cachedDaoClientUrl === clientUrl) return cachedDaoInfo;
  const info = await client.getKnownScript(ccc.KnownScript.NervosDao);
  cachedDaoInfo = {
    codeHash: info.codeHash,
    hashType: info.hashType,
    args: "0x",
  };
  cachedDaoClientUrl = clientUrl;
  return cachedDaoInfo;
}

function daoScriptToRpc(dao: {
  codeHash: string;
  hashType: string;
}): CKBScript {
  return {
    code_hash: dao.codeHash,
    hash_type: dao.hashType as "type" | "data",
    args: "0x",
  };
}

// --- DAO Cell Queries ---

export async function fetchDaoCells(
  lockScript: CKBScript,
  client: ccc.Client,
): Promise<DaoCell[]> {
  const daoInfo = await getDaoTypeScript(client);
  const daoRpcScript = daoScriptToRpc(daoInfo);

  const result = await getCells(
    {
      script: daoRpcScript,
      script_type: "type",
      filter: { script: lockScript },
      with_data: true,
    },
    "desc",
    "0x64",
  );

  const tipHeader = await getTipHeader();
  const currentEpoch = parseEpoch(tipHeader.epoch);

  const cells: DaoCell[] = [];

  for (const cell of result.objects) {
    const isDeposit = cell.output_data === "0x0000000000000000";
    const capacity = BigInt(cell.output.capacity);

    const daoCell: DaoCell = {
      outPoint: {
        txHash: cell.out_point.tx_hash,
        index: cell.out_point.index,
      },
      capacity,
      lock: cell.output.lock,
      type: cell.output.type!,
      data: cell.output_data,
      blockNumber: cell.block_number,
      status: isDeposit ? "deposit" : "withdrawing",
    };

    if (!isDeposit) {
      const depositBlockNum = le64HexToNumber(cell.output_data);
      daoCell.depositBlockNumber = depositBlockNum;

      try {
        await enrichWithdrawingCell(daoCell, cell, currentEpoch);
      } catch (e) {
        console.error("Failed to enrich withdrawing cell:", e);
      }
    } else {
      try {
        await enrichDepositCell(daoCell, cell, currentEpoch);
      } catch (e) {
        console.error("Failed to enrich deposit cell:", e);
      }
    }

    cells.push(daoCell);
  }

  return cells;
}

async function enrichDepositCell(
  daoCell: DaoCell,
  raw: IndexerCell,
  _currentEpoch: { number: bigint; index: bigint; length: bigint },
) {
  const depositBlockHash = await getBlockHashByNumber(raw.block_number);
  const depositHeader = await getHeader(depositBlockHash);
  const tipHeader = await getTipHeader();

  const depositAR = extractAR(depositHeader.dao);
  const currentAR = extractAR(tipHeader.dao);

  const lockArgsLen = (daoCell.lock.args.length - 2) / 2;
  const occupiedCapacity = calculateOccupiedCapacity(lockArgsLen);

  daoCell.compensation =
    calculateMaxWithdrawCapacity(
      daoCell.capacity,
      occupiedCapacity,
      depositAR,
      currentAR,
    ) - daoCell.capacity;
  daoCell.depositBlockHash = depositBlockHash;
}

async function enrichWithdrawingCell(
  daoCell: DaoCell,
  raw: IndexerCell,
  currentEpoch: { number: bigint; index: bigint; length: bigint },
) {
  const depositBlockNum = daoCell.depositBlockNumber!;
  const depositBlockNumHex = "0x" + depositBlockNum.toString(16);

  const depositBlockHash = await getBlockHashByNumber(depositBlockNumHex);
  const depositHeader = await getHeader(depositBlockHash);

  const withdrawBlockHash = await getBlockHashByNumber(raw.block_number);
  const withdrawHeader = await getHeader(withdrawBlockHash);

  const depositAR = extractAR(depositHeader.dao);
  const withdrawAR = extractAR(withdrawHeader.dao);

  const lockArgsLen = (daoCell.lock.args.length - 2) / 2;
  const occupiedCapacity = calculateOccupiedCapacity(lockArgsLen);

  daoCell.compensation =
    calculateMaxWithdrawCapacity(
      daoCell.capacity,
      occupiedCapacity,
      depositAR,
      withdrawAR,
    ) - daoCell.capacity;
  daoCell.depositBlockHash = depositBlockHash;

  const depositEpoch = parseEpoch(depositHeader.epoch);
  const withdrawEpoch = parseEpoch(withdrawHeader.epoch);

  daoCell.unlockable = isDaoUnlockable(
    depositEpoch,
    withdrawEpoch,
    currentEpoch,
  );

  if (!daoCell.unlockable) {
    const LOCK_PERIOD = 180;
    const depositF = epochToFloat(depositEpoch);
    const withdrawF = epochToFloat(withdrawEpoch);
    const lockPeriods = Math.ceil((withdrawF - depositF) / LOCK_PERIOD);
    const unlockEpoch = depositF + lockPeriods * LOCK_PERIOD;
    daoCell.remainingEpochs = Math.max(
      0,
      unlockEpoch - epochToFloat(currentEpoch),
    );
  }
}

async function getBlockHashByNumber(blockNumber: string): Promise<string> {
  const header = await getHeaderByNumber(blockNumber);
  return header.hash;
}

// --- DAO Operations ---

/**
 * Deposit CKB into Nervos DAO.
 * Uses CCC's KnownScript to resolve the correct DAO cell dep for the network.
 */
export async function depositToDao(
  signer: ccc.Signer,
  amountCKB: string,
): Promise<string> {
  const amountShannons = BigInt(Math.floor(parseFloat(amountCKB) * 1e8));

  if (amountShannons < DAO_MINIMUM_CAPACITY) {
    throw new Error(
      `Minimum deposit is ${Number(DAO_MINIMUM_CAPACITY) / 1e8} CKB`,
    );
  }

  const client = signer.client;
  const daoInfo = await getDaoTypeScript(client);

  const address = await signer.getRecommendedAddress();
  const addressObj = await ccc.Address.fromString(address, client);
  const lockScript = addressObj.script;

  const tx = ccc.Transaction.from({
    outputs: [
      {
        lock: lockScript,
        type: ccc.Script.from({
          codeHash: daoInfo.codeHash,
          hashType: daoInfo.hashType,
          args: daoInfo.args,
        }),
        capacity: amountShannons,
      },
    ],
    outputsData: ["0x0000000000000000"],
  });

  await tx.addCellDepsOfKnownScripts(client, ccc.KnownScript.NervosDao);

  await tx.completeInputsByCapacity(signer);
  await tx.completeFeeBy(signer, 1000);

  const txHash = await signer.sendTransaction(tx);
  return txHash;
}

/**
 * Withdraw Phase 1: Convert a deposit cell into a withdrawing cell.
 */
export async function startWithdrawFromDao(
  signer: ccc.Signer,
  depositCell: DaoCell,
): Promise<string> {
  const client = signer.client;
  const daoInfo = await getDaoTypeScript(client);

  const depositBlockHash =
    depositCell.depositBlockHash ||
    (await getBlockHashByNumber(depositCell.blockNumber));

  const depositHeader = await getHeader(depositBlockHash);
  const depositBlockNumber = BigInt(depositHeader.number);
  const blockNumberLE = numberToLE64Hex(depositBlockNumber);

  const tx = ccc.Transaction.from({
    headerDeps: [depositBlockHash],
    inputs: [
      {
        previousOutput: {
          txHash: depositCell.outPoint.txHash,
          index: parseInt(depositCell.outPoint.index, 16),
        },
        since: 0n,
      },
    ],
    outputs: [
      {
        lock: ccc.Script.from({
          codeHash: depositCell.lock.code_hash,
          hashType: depositCell.lock.hash_type,
          args: depositCell.lock.args,
        }),
        type: ccc.Script.from({
          codeHash: daoInfo.codeHash,
          hashType: daoInfo.hashType,
          args: daoInfo.args,
        }),
        capacity: depositCell.capacity,
      },
    ],
    outputsData: [blockNumberLE],
    witnesses: ["0x"],
  });

  await tx.addCellDepsOfKnownScripts(client, ccc.KnownScript.NervosDao);

  await tx.completeFeeBy(signer, 1000);

  const txHash = await signer.sendTransaction(tx);
  return txHash;
}

/**
 * Withdraw Phase 2: Unlock tokens from a withdrawing cell with compensation.
 */
export async function completeWithdrawFromDao(
  signer: ccc.Signer,
  withdrawingCell: DaoCell,
): Promise<string> {
  if (!withdrawingCell.depositBlockNumber) {
    throw new Error("Missing deposit block number in withdrawing cell");
  }

  const client = signer.client;

  const depositBlockNumHex =
    "0x" + withdrawingCell.depositBlockNumber.toString(16);
  const depositBlockHash = await getBlockHashByNumber(depositBlockNumHex);
  const depositHeader = await getHeader(depositBlockHash);

  const withdrawBlockHash = await getBlockHashByNumber(
    withdrawingCell.blockNumber,
  );
  const withdrawHeader = await getHeader(withdrawBlockHash);

  // Calculate max withdrawal capacity
  const depositAR = extractAR(depositHeader.dao);
  const withdrawAR = extractAR(withdrawHeader.dao);
  const lockArgsLen = (withdrawingCell.lock.args.length - 2) / 2;
  const occupiedCapacity = calculateOccupiedCapacity(lockArgsLen);
  const maxCapacity = calculateMaxWithdrawCapacity(
    withdrawingCell.capacity,
    occupiedCapacity,
    depositAR,
    withdrawAR,
  );

  // Calculate since
  const depositEpoch = parseEpoch(depositHeader.epoch);
  const withdrawEpoch = parseEpoch(withdrawHeader.epoch);
  const since = calculateDaoSince(depositEpoch, withdrawEpoch);

  // Build witness with input_type containing deposit header index (0 as LE u64)
  const depositHeaderIndexLE = "0x0000000000000000";
  const witness = encodeWitnessArgs(null, depositHeaderIndexLE, null);

  const tx = ccc.Transaction.from({
    headerDeps: [depositBlockHash, withdrawBlockHash],
    inputs: [
      {
        previousOutput: {
          txHash: withdrawingCell.outPoint.txHash,
          index: parseInt(withdrawingCell.outPoint.index, 16),
        },
        since,
      },
    ],
    outputs: [
      {
        lock: ccc.Script.from({
          codeHash: withdrawingCell.lock.code_hash,
          hashType: withdrawingCell.lock.hash_type,
          args: withdrawingCell.lock.args,
        }),
        capacity: maxCapacity - DAO_TX_FEE,
      },
    ],
    outputsData: ["0x"],
    witnesses: [witness],
  });

  await tx.addCellDepsOfKnownScripts(client, ccc.KnownScript.NervosDao);

  const txHash = await signer.sendTransaction(tx);
  return txHash;
}
