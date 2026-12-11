# Hypurrfolio — Hyperliquid Portfolio & Asset Dashboard

[![Website](https://img.shields.io/badge/Website-hypurrfolio.xyz-080f12)](https://hypurrfolio.xyz/)
[![Launch Dashboard](https://img.shields.io/badge/Dashboard-app.hypurrfolio.xyz-10B981)](https://app.hypurrfolio.xyz/)
[![Guides](https://img.shields.io/badge/Guides-Technical_Docs-2563EB)](https://hypurrfolio.xyz/guides/)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

**Hypurrfolio** is a zero-backend, non-custodial **Hyperliquid portfolio and asset dashboard**. It unifies real-time balances, positions, and net equity across all **6 Hyperliquid asset layers**—with native Unified Margin reconciliation, ~0.4s incremental state sync, and **13 direct wallet-signed L1 actions** in one interface.

> **Disambiguation:** Hypurrfolio (`hypurrfolio.xyz`) is an independent project unaffiliated with Hyperliquid Labs, and is distinct from Hyperfolio (Hyperbeat).

## Supported Coverage (6 Asset Layers · 13 Direct L1 Actions)

| Asset Layer | Read Visibility | Direct Wallet-Signed Actions |
| :--- | :--- | :--- |
| **Spot** | Balances, open orders, fills, deposits & withdrawals | Market sell, cancel order, Spot ↔ Perps USDC transfer, withdraw USDC |
| **Perps** | Positions, margin, entry/mark price, unrealized PnL | Market close position, cancel open Perps order |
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

## Read-Only L1 Snapshot CLI

```bash
node scripts/l1-snapshot.mjs 0xYourAddress
node scripts/l1-snapshot.mjs 0xYourAddress --json
```
