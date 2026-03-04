const CKB_RPC_URL =
  process.env.NEXT_PUBLIC_CKB_RPC_URL || "https://testnet.ckb.dev/rpc";

let rpcId = 0;

export async function ckbRpc<T = unknown>(
  method: string,
  params: unknown[] = [],
): Promise<T> {
  const res = await fetch(CKB_RPC_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id: ++rpcId, jsonrpc: "2.0", method, params }),
  });
  const json = await res.json();
  if (json.error) {
    throw new Error(`RPC error [${json.error.code}]: ${json.error.message}`);
  }
  return json.result as T;
}

export interface CKBHeader {
  compact_target: string;
  dao: string;
  epoch: string;
  hash: string;
  nonce: string;
  number: string;
  parent_hash: string;
  proposals_hash: string;
  timestamp: string;
  transactions_root: string;
  extra_hash: string;
  version: string;
}

export interface CKBScript {
  code_hash: string;
  hash_type: "type" | "data" | "data1" | "data2";
  args: string;
}

export interface CKBCellOutput {
  capacity: string;
  lock: CKBScript;
  type: CKBScript | null;
}

export interface IndexerCell {
  block_number: string;
  out_point: { tx_hash: string; index: string };
  output: CKBCellOutput;
  output_data: string;
  tx_index: string;
}

export interface GetCellsResult {
  last_cursor: string;
  objects: IndexerCell[];
}

export async function getHeader(blockHash: string): Promise<CKBHeader> {
  return ckbRpc<CKBHeader>("get_header", [blockHash]);
}

export async function getHeaderByNumber(
  blockNumber: string,
): Promise<CKBHeader> {
  return ckbRpc<CKBHeader>("get_header_by_number", [blockNumber]);
}

export async function getTipHeader(): Promise<CKBHeader> {
  return ckbRpc<CKBHeader>("get_tip_header", []);
}

export async function getBlockHash(blockNumber: string): Promise<string> {
  return ckbRpc<string>("get_block_hash", [blockNumber]);
}

export async function getCells(
  searchKey: {
    script: CKBScript;
    script_type: "lock" | "type";
    filter?: { script?: CKBScript };
    with_data?: boolean;
  },
  order: "asc" | "desc" = "asc",
  limit: string = "0x64",
  afterCursor?: string,
): Promise<GetCellsResult> {
  const params: unknown[] = [searchKey, order, limit];
  if (afterCursor) params.push(afterCursor);
  return ckbRpc<GetCellsResult>("get_cells", params);
}

export async function getTransaction(txHash: string) {
  return ckbRpc<{
    transaction: {
      hash: string;
      inputs: { previous_output: { tx_hash: string; index: string } }[];
      outputs: CKBCellOutput[];
      outputs_data: string[];
    };
    tx_status: { block_hash: string; status: string };
  }>("get_transaction", [txHash]);
}
