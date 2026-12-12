# Hypurrfolio — Hyperliquid Portfolio & Asset Dashboard

[![Website](https://img.shields.io/badge/Website-hypurrfolio.xyz-080f12)](https://hypurrfolio.xyz/)
[![Launch Dashboard](https://img.shields.io/badge/Dashboard-app.hypurrfolio.xyz-10B981)](https://app.hypurrfolio.xyz/)
[![Try Live Demo](https://img.shields.io/badge/Live_Demo-Unified_Account-f0b90b)](https://app.hypurrfolio.xyz/?address=0x24fb6523036ebcb3cc51deff138066dccf6bed0f)
[![Guides](https://img.shields.io/badge/Guides-Technical_Docs-2563EB)](https://hypurrfolio.xyz/guides/)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

**Hypurrfolio** is a zero-backend, non-custodial **Hyperliquid portfolio and asset dashboard**. Inspect any `0x` address, Hyperliquid Explorer link, or Live Mainnet Demo with zero wallet connection—then connect only when executing **13 direct wallet-signed L1 actions** across all **6 Hyperliquid asset layers** with native Unified Margin reconciliation and ~0.4s incremental state sync.

> **Disambiguation:** Hypurrfolio (`hypurrfolio.xyz`) is an independent project unaffiliated with Hyperliquid Labs, and is distinct from Hyperfolio (Hyperbeat).

## Watch-Only Mode, Live Demo & Deep-Links

- **Zero-Wallet Lookup:** Paste any Hyperliquid `0x` address or Explorer URL (`https://app.hyperliquid.xyz/explorer/address/0x...`) to view live balances, positions, open orders, vaults, staking, and rewards immediately.
- **Live Mainnet Samples:** Explore real-time [Unified Account Sample](https://app.hypurrfolio.xyz/?address=0x24fb6523036ebcb3cc51deff138066dccf6bed0f) and Standard Account profiles queried directly from official Hyperliquid endpoints.
- **Shareable Deep-Links:** Share specific portfolio tabs via `https://app.hypurrfolio.xyz/?address=<0x>&tab=<layer>` (e.g., `perps`, `vaults`, `staking`). Wallet SDKs stay unloaded until you choose to connect and sign.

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
