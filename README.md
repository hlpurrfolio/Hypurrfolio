# Hypurrfolio — Hyperliquid Portfolio & Asset Dashboard

[![Website](https://img.shields.io/badge/Website-hypurrfolio.xyz-080f12)](https://hypurrfolio.xyz/)
[![Launch Dashboard](https://img.shields.io/badge/Dashboard-app.hypurrfolio.xyz-10B981)](https://app.hypurrfolio.xyz/)
[![Guides](https://img.shields.io/badge/Guides-Technical_Docs-2563EB)](https://hypurrfolio.xyz/guides/)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

**Hypurrfolio** is a zero-backend, non-custodial **Hyperliquid portfolio and asset dashboard**. Inspect any `0x` address, Hyperliquid Explorer link, or Live Mainnet Demo with zero wallet connection—then connect only when executing **13 direct wallet-signed L1 actions** across all **6 Hyperliquid asset layers** with native Unified Margin reconciliation and ~0.4s incremental state sync.

<p align="left">
  <a href="https://app.hypurrfolio.xyz/?address=0x24fb6523036ebcb3cc51deff138066dccf6bed0f">
    <img src="https://img.shields.io/badge/%E2%96%B6%20TRY%20LIVE%20DEMO-NO%20WALLET%20REQUIRED-50D2C1?style=for-the-badge&labelColor=0B1215" alt="Try Live Demo — No Wallet Required" />
  </a>
  &nbsp;
  <a href="https://app.hypurrfolio.xyz/">
    <img src="https://img.shields.io/badge/LAUNCH%20APP-app.hypurrfolio.xyz-1F2937?style=for-the-badge&labelColor=0B1215" alt="Launch App" />
  </a>
</p>

> [!TIP]
> **Try Live Mainnet Demos (Read-Only · Zero Wallet Required)**
> - **[Unified Account Sample ↗](https://app.hypurrfolio.xyz/?address=0x24fb6523036ebcb3cc51deff138066dccf6bed0f)** — Live mainnet wallet under Unified Margin mode (`Spot`, `Perps`, `Earn`, `Staking`)
> - **[Standard Account Sample ↗](https://app.hypurrfolio.xyz/?address=0x677d831aef5328190852e24f13c46cac05f984e7)** — Official Hyperliquid documentation reference address (`Spot`, `Vaults`, `Rewards`)
> - **Inspect any address:** Open `https://app.hypurrfolio.xyz/?address=<0xYourAddress>&tab=perps` or paste any Hyperliquid Explorer URL directly on the start screen.

> **Disambiguation:** Hypurrfolio (`hypurrfolio.xyz`) is an independent, zero-backend Hyperliquid portfolio and asset dashboard—unaffiliated with **Hyperliquid Labs**, and distinct from both **Hyperfolio (Hyperbeat / `hyperfolio.xyz`)** and **Hyperfolio (`hyperfolio.fun`)**.

## Watch-Only Mode & Shareable Deep-Links

- **Zero-Wallet Lookup:** Paste any Hyperliquid `0x` address or Explorer URL (`https://app.hyperliquid.xyz/explorer/address/0x...`) to view live balances, positions, open orders, vaults, staking, and rewards immediately.
- **Capital Allocation & Liquidity Breakdown:** Visual donut chart and reconciled 6-layer ledger separating withdrawable cash, active margin collateral, Spot assets, locked Vaults/Earn capital (net of debt), HYPE staking/cooldown queues, and claimable rewards.
- **HIP-3 Multi-DEX Perps (Read-Only):** Inspect positions and collateral across the main DEX and active HIP-3 DEXs with DEX filtering, Standard Idle DEX Collateral tracking, and Unified Margin zero double-counting.
- **Sub-Account Inspection (Read-Only):** Switch between **Master**, **Combined**, and individual **Sub-account** scopes across Perps and Spot with independent per-sub-account Standard/Unified mode detection (Vaults, Earn, Staking, Rewards, and L1 write actions remain Master-only).
- **Shareable Deep-Links:** Share specific portfolio views via `https://app.hypurrfolio.xyz/?address=<0x>&tab=<layer>` (`spot`, `perps`, `earn`, `vaults`, `staking`, `rewards`). Wallet SDKs stay unloaded until you choose to connect and sign.

## Supported Coverage (6 Asset Layers · 13 Direct L1 Actions)

| Asset Layer | Read Visibility | Direct Wallet-Signed Actions |
| :--- | :--- | :--- |
| **Spot** | Balances, open orders, fills, deposits & withdrawals | Market sell, cancel order, Spot ↔ Perps USDC transfer, withdraw USDC |
| **Perps** | Main & HIP-3 multi-DEX positions (read-only), DEX filter, Idle DEX Collateral, margin, entry/mark price, unrealized PnL | Market close position, cancel open Perps order (Master default DEX) |
| **Earn** | Supply & borrow positions, collateral, debt, history | Deposit, withdraw, repay |
| **Vaults** | HLP & vault equity, lock/unlock status, history | Redeem / withdraw vault equity |
| **Staking** | Validator delegations, 7-day unbonding queue | Undelegate HYPE, withdraw unlocked stake |
| **Rewards** | Claimable referral rebates, cumulative volume | Claim referral rewards |

## Zero-Backend Security & Repository Scope

- **Direct L1 Queries:** The browser reads public state directly from `https://api.hyperliquid.xyz/info` and `https://rpc.hyperliquid.xyz/evm` with zero backend server and zero key custody.
- **Repository Scope:** This public repository hosts the product website (`hypurrfolio.xyz`), technical guides, browser self-verification documentation ([SECURITY.md](SECURITY.md)), and open-source read-only L1 CLI utilities. The production web client served at `app.hypurrfolio.xyz` is currently closed source; verify its live network traffic anytime via [SECURITY.md](SECURITY.md).

## Technical Guides

- [All Technical Guides](https://hypurrfolio.xyz/guides/)
- [How Hyperliquid Unified Margin Accounting Works](https://hypurrfolio.xyz/guides/unified-margin-accounting/)
- [Manage All 6 Hyperliquid Asset Layers in One Dashboard](https://hypurrfolio.xyz/guides/hyperliquid-portfolio-management/)
- [Non-Custodial Security & Browser Verification](https://hypurrfolio.xyz/guides/non-custodial-security/)

## Read-Only L1 Snapshot & Reconciliation CLI (`v1.1.0`)

Zero-dependency Node.js (`>=20`) CLI that queries official Hyperliquid `/info` endpoints directly, reconciles all 6 native L1 layers (plus HIP-3 multi-DEX Perps and optional Sub-Accounts), and audits Unified Margin USDC double-counting (`Naive Sum` vs `Reconciled Net Equity` vs `Double-Count Delta`):

```bash
# Full 6-layer reconciliation & Unified Margin double-count audit (includes active HIP-3 DEXs)
node scripts/l1-snapshot.mjs 0x24fb6523036ebcb3cc51deff138066dccf6bed0f --reconcile

# Include Sub-Accounts (Perps & Spot only) and emit machine-readable JSON
node scripts/l1-snapshot.mjs 0x677d831aef5328190852e24f13c46cac05f984e7 --reconcile --subs --json

# Paste a full Hyperliquid Explorer URL directly (or add --testnet for Testnet)
node scripts/l1-snapshot.mjs https://app.hyperliquid.xyz/explorer/address/0x24fb6523036ebcb3cc51deff138066dccf6bed0f --reconcile

# Run offline reconciliation unit tests (Node.js built-in test runner)
npm --prefix scripts test
```
