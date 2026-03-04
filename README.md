# Nervos DAO dApp

A decentralized application for depositing and withdrawing CKB from the Nervos DAO, built with Next.js, CCC (Common Chains Connector), and Tailwind CSS.

**Live demo (Testnet):** [Deploy on Vercel and add your app URL here]

---

## Features

- **Wallet connection** — Connect via JoyID, MetaMask, OKX Wallet, UniSat, Phantom, and more through CCC
- **DAO deposit** — Lock CKB to earn secondary issuance rewards (minimum 102 CKB per deposit)
- **Withdraw Phase 1** — Initiate withdrawal by converting a deposit cell into a withdrawing cell
- **Withdraw Phase 2** — After the lock period (~180 epochs, ~30 days), unlock tokens with accumulated compensation
- **Dashboard** — View total deposited, estimated compensation, active deposits, and pending withdrawals
- **Network support** — Switch between CKB Testnet and Mainnet in the wallet connector

---

## How Nervos DAO Works (RFC 0023)

1. **Deposit** — Create a DAO cell with 8 bytes of zero data. Your CKB starts accruing secondary issuance rewards.
2. **Withdraw Phase 1** — Transform the deposit cell into a “withdrawing” cell; the cell data records the deposit block number.
3. **Withdraw Phase 2** — After the lock period, unlock with compensation:  
   `(capacity - occupied) × AR_withdraw / AR_deposit - (capacity - occupied)`  
   (AR = Accumulated Rate from block headers.)

---

## Getting Started

### Prerequisites

- Node.js 18+
- npm or pnpm

### Install and run

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Build for production

```bash
npm run build
npm start
```

---

## Actual Usage (Step-by-Step)

### 1. Connect wallet

- Click the wallet button in the top-right.
- Choose a supported wallet (e.g. JoyID, MetaMask, Phantom) and connect.
- The header will show your CKB address and balance.

### 2. Get testnet CKB (Testnet only)

- Copy your address using the “Copy address” link in the **Testnet Faucet** section.
- Open [faucet.nervos.org](https://faucet.nervos.org) in a new tab.
- Paste your address and request testnet CKB (e.g. up to 300,000 CKB).
- Tokens usually arrive within a few seconds; the balance in the header will update.

### 3. Deposit to DAO

- In **Deposit to DAO**, enter an amount (minimum 102 CKB).
- Click **Deposit** and approve the transaction in your wallet.
- After confirmation, the **DAO Cells** list will show a new cell with status **DEPOSITED**, and **Total Deposited** / **Active Deposits** will update.

### 4. View compensation and cells

- **Total Deposited** — Sum of CKB in all your DAO deposit/withdrawing cells.
- **Estimated Compensation** — Approximate secondary issuance rewards for your deposits.
- **DAO Cells** — Each cell shows amount, estimated compensation, and status (**DEPOSITED** or **WITHDRAWING**).

### 5. Withdraw (Phase 1)

- For a **DEPOSITED** cell, click **Withdraw**.
- Approve the transaction. The cell becomes **WITHDRAWING** and starts the lock period (~180 epochs).

### 6. Unlock with compensation (Phase 2)

- After the lock period, a **WITHDRAWING** cell will show an **Unlock** button.
- Click **Unlock**, approve the transaction, and receive your original CKB plus compensation.

---

## Configuration

Optional environment variable (defaults to public testnet RPC):

```bash
NEXT_PUBLIC_CKB_RPC_URL=https://testnet.ckb.dev/rpc
```

---

## Tech Stack

- **Framework:** Next.js 14 (App Router)
- **Wallet SDK:** [@ckb-ccc/connector-react](https://github.com/ckb-devrel/ccc) (CCC)
- **Styling:** Tailwind CSS
- **Language:** TypeScript

---

## Project Structure

```
src/
├── app/
│   ├── layout.tsx       # Root layout, CCC Provider
│   ├── page.tsx         # Main dashboard
│   └── globals.css      # Global styles
├── components/
│   ├── Providers.tsx    # CCC wallet provider
│   ├── Header.tsx       # Wallet connection & balance
│   ├── DaoOverview.tsx  # Summary cards
│   ├── DaoDeposit.tsx   # Deposit form
│   ├── DaoCells.tsx     # DAO cells list & actions
│   └── Faucet.tsx       # Testnet faucet link & copy address
├── contexts/
│   └── WalletContext.tsx # Wallet state (address, balance, lock script)
└── lib/
    ├── rpc.ts           # CKB JSON-RPC client
    ├── dao.ts           # DAO logic (deposit, withdraw, unlock)
    └── utils.ts         # Epoch, AR, since, encoding helpers
```

---

## CI / Build Verification

GitHub Actions runs on push/PR to `main`, `master`, and `sdk-go`:

- Install dependencies (`npm ci`)
- Lint (`npm run lint`)
- Build (`npm run build`)

See [.github/workflows/ci.yml](.github/workflows/ci.yml).

---

## Deploy on Vercel

1. Push this repo to GitHub (e.g. `main` or `sdk-go`).
2. In [Vercel](https://vercel.com), import the repository.
3. Use default settings (framework: Next.js; build: `npm run build`; output: default).
4. (Optional) Set `NEXT_PUBLIC_CKB_RPC_URL` if you use a custom RPC.
5. Deploy. Your Nervos DAO dApp will be available at `https://<your-project>.vercel.app`.

After deployment, add the live URL to the **Live demo** line at the top of this README.

---

## Release / Tag

To cut a release (e.g. after merging to `main`):

```bash
git tag -a v0.1.0 -m "Release v0.1.0: Nervos DAO dApp"
git push origin v0.1.0
```

Create a GitHub Release from the tag for changelog and binary assets if needed.

---

## Feedback & improvements

Development notes and issues (DAO cell_dep resolve, wallet rate limiting, signing/connection with CCC) are documented against [ckb-dev-skills v0.1](https://github.com/chenyukang/ckb-dev-skills/tree/v0.1): see [docs/FEEDBACK_AND_IMPROVEMENTS.md](docs/FEEDBACK_AND_IMPROVEMENTS.md).

---

## References

- [Nervos DAO RFC 0023](https://github.com/nervosnetwork/rfcs/blob/master/rfcs/0023-dao-deposit-withdraw/0023-dao-deposit-withdraw.md)
- [CCC Documentation](https://docs.ckbccc.com/)
- [CKB Documentation](https://docs.nervos.org/)
- [NervDAO Reference](https://github.com/ckb-devrel/nervdao)
