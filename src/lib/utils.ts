export interface EpochInfo {
  number: bigint;
  index: bigint;
  length: bigint;
}

/**
 * Parse CKB epoch from the packed u64 format:
 *   epoch_length (bits 55-40) | block_index (bits 39-24) | epoch_number (bits 23-0)
 */
export function parseEpoch(epochHex: string): EpochInfo {
  const epoch = BigInt(epochHex);
  return {
    number: epoch & 0xffffffn,
    index: (epoch >> 24n) & 0xffffn,
    length: (epoch >> 40n) & 0xffffn,
  };
}

export function epochToFloat(epoch: EpochInfo): number {
  if (epoch.length === 0n) return Number(epoch.number);
  return Number(epoch.number) + Number(epoch.index) / Number(epoch.length);
}

/**
 * Calculate the since value for DAO Phase 2 withdrawal.
 * Lock period = 180 epochs from the deposit point.
 * The since must be the smallest epoch >= withdraw_epoch that also satisfies the lock period.
 */
export function calculateDaoSince(
  depositEpoch: EpochInfo,
  withdrawEpoch: EpochInfo,
): bigint {
  const LOCK_PERIOD = 180n;

  const depositEpochFloat = epochToFloat(depositEpoch);
  const withdrawEpochFloat = epochToFloat(withdrawEpoch);
  const elapsedEpochs = withdrawEpochFloat - depositEpochFloat;
  const lockPeriods = BigInt(Math.ceil(elapsedEpochs / Number(LOCK_PERIOD)));
  const sinceEpochNumber = depositEpoch.number + lockPeriods * LOCK_PERIOD;

  // Encode the since with the deposit epoch's sub-epoch precision
  const sinceEpochValue =
    (depositEpoch.length << 40n) |
    (depositEpoch.index << 24n) |
    sinceEpochNumber;

  // Set absolute epoch flag (bit 61 = 1, resulting in 0x20... prefix)
  const EPOCH_FLAG = 0x2000000000000000n;
  return EPOCH_FLAG | sinceEpochValue;
}

/**
 * Check if the DAO lock period has passed based on current epoch.
 */
export function isDaoUnlockable(
  depositEpoch: EpochInfo,
  withdrawEpoch: EpochInfo,
  currentEpoch: EpochInfo,
): boolean {
  const LOCK_PERIOD = 180n;
  const depositF = epochToFloat(depositEpoch);
  const withdrawF = epochToFloat(withdrawEpoch);
  const currentF = epochToFloat(currentEpoch);

  const lockPeriods = Math.ceil((withdrawF - depositF) / Number(LOCK_PERIOD));
  const unlockEpoch = depositF + lockPeriods * Number(LOCK_PERIOD);

  return currentF >= unlockEpoch;
}

/**
 * Convert a number to 64-bit unsigned little-endian hex string.
 */
export function numberToLE64Hex(num: bigint): string {
  const buf = new ArrayBuffer(8);
  const view = new DataView(buf);
  view.setBigUint64(0, num, true);
  return (
    "0x" +
    Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("")
  );
}

/**
 * Parse a 64-bit unsigned little-endian hex string to number.
 */
export function le64HexToNumber(hex: string): bigint {
  const cleaned = hex.startsWith("0x") ? hex.slice(2) : hex;
  const bytes = cleaned.match(/.{2}/g)!;
  const buf = new ArrayBuffer(8);
  const view = new DataView(buf);
  bytes.forEach((b, i) => view.setUint8(i, parseInt(b, 16)));
  return view.getBigUint64(0, true);
}

/**
 * Extract AR (accumulated rate) from the DAO field in a block header.
 * The DAO field is 32 bytes, AR is stored at offset 8-16 (second u64 LE).
 */
export function extractAR(daoHex: string): bigint {
  const cleaned = daoHex.startsWith("0x") ? daoHex.slice(2) : daoHex;
  // AR is the second 8 bytes (offset 8-16), each byte is 2 hex chars
  const arHex = cleaned.slice(16, 32);
  return le64HexToNumber("0x" + arHex);
}

/**
 * Calculate the maximum withdrawal capacity from a DAO cell.
 * Formula: (total_capacity - occupied_capacity) * AR_withdraw / AR_deposit + occupied_capacity
 */
export function calculateMaxWithdrawCapacity(
  totalCapacity: bigint,
  occupiedCapacity: bigint,
  depositAR: bigint,
  withdrawAR: bigint,
): bigint {
  const countedCapacity = totalCapacity - occupiedCapacity;
  return (countedCapacity * withdrawAR) / depositAR + occupiedCapacity;
}

/**
 * Calculate the occupied capacity for a DAO cell.
 * A DAO cell occupies: 8 (capacity) + lock_script_size + type_script_size + 8 (data) bytes
 * Each byte costs 1 CKB = 10^8 shannons
 */
export function calculateOccupiedCapacity(
  lockArgsLength: number,
): bigint {
  // 8 bytes capacity field
  // lock script: 32 (code_hash) + 1 (hash_type) + lockArgsLength (args)
  // type script: 32 (code_hash) + 1 (hash_type) + 0 (args for DAO)
  // 8 bytes cell data
  const bytes = 8 + (32 + 1 + lockArgsLength) + (32 + 1 + 0) + 8;
  return BigInt(bytes) * 100000000n;
}

/**
 * Format shannons to CKB string with decimals.
 */
export function shannonsToCKB(shannons: bigint): string {
  const CKB_UNIT = 100000000n;
  const whole = shannons / CKB_UNIT;
  const frac = shannons % CKB_UNIT;
  if (frac === 0n) return whole.toString();
  const fracStr = frac.toString().padStart(8, "0").replace(/0+$/, "");
  return `${whole}.${fracStr}`;
}

/**
 * Truncate an address for display.
 */
export function truncateAddress(addr: string, start = 10, end = 6): string {
  if (addr.length <= start + end) return addr;
  return `${addr.slice(0, start)}...${addr.slice(-end)}`;
}

/**
 * Encode a WitnessArgs structure in molecule format.
 * Used for DAO Phase 2 where input_type must contain the deposit header index.
 */
export function encodeWitnessArgs(
  lock: string | null,
  inputType: string | null,
  outputType: string | null,
): string {
  const HEADER_SIZE = 4 + 3 * 4; // total_size + 3 offsets

  const lockBytes = lock ? hexToBytes(lock) : new Uint8Array(0);
  const inputTypeBytes = inputType
    ? hexToBytes(inputType)
    : new Uint8Array(0);
  const outputTypeBytes = outputType
    ? hexToBytes(outputType)
    : new Uint8Array(0);

  const lockSize = lockBytes.length > 0 ? 4 + lockBytes.length : 0;
  const inputTypeSize =
    inputTypeBytes.length > 0 ? 4 + inputTypeBytes.length : 0;
  const outputTypeSize =
    outputTypeBytes.length > 0 ? 4 + outputTypeBytes.length : 0;

  const totalSize = HEADER_SIZE + lockSize + inputTypeSize + outputTypeSize;

  const lockOffset = HEADER_SIZE;
  const inputTypeOffset = lockOffset + lockSize;
  const outputTypeOffset = inputTypeOffset + inputTypeSize;

  const buf = new ArrayBuffer(totalSize);
  const view = new DataView(buf);
  let offset = 0;

  view.setUint32(offset, totalSize, true);
  offset += 4;
  view.setUint32(offset, lockOffset, true);
  offset += 4;
  view.setUint32(offset, inputTypeOffset, true);
  offset += 4;
  view.setUint32(offset, outputTypeOffset, true);
  offset += 4;

  if (lockBytes.length > 0) {
    view.setUint32(offset, lockBytes.length, true);
    offset += 4;
    new Uint8Array(buf, offset).set(lockBytes);
    offset += lockBytes.length;
  }

  if (inputTypeBytes.length > 0) {
    view.setUint32(offset, inputTypeBytes.length, true);
    offset += 4;
    new Uint8Array(buf, offset).set(inputTypeBytes);
    offset += inputTypeBytes.length;
  }

  if (outputTypeBytes.length > 0) {
    view.setUint32(offset, outputTypeBytes.length, true);
    offset += 4;
    new Uint8Array(buf, offset).set(outputTypeBytes);
    offset += outputTypeBytes.length;
  }

  return bytesToHex(new Uint8Array(buf));
}

function hexToBytes(hex: string): Uint8Array {
  const cleaned = hex.startsWith("0x") ? hex.slice(2) : hex;
  const bytes = new Uint8Array(cleaned.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(cleaned.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

function bytesToHex(bytes: Uint8Array): string {
  return (
    "0x" +
    Array.from(bytes)
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("")
  );
}
