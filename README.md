<div align="center">
  <img src="./assets/hypurrfolio-horizontal-dark-1040x256.png" alt="Hypurrfolio — Hyperliquid L1 Portfolio Tracker & Execution Terminal" width="520" />
  <h1>Hypurrfolio — Hyperliquid L1 Portfolio Tracker &amp; Execution Terminal</h1>
  <p><strong>Track Spot, Perps, Earn, Vaults (HLP), HYPE Staking, and Rewards — and execute 11 direct on-chain actions in one non-custodial Hyperliquid portfolio terminal.</strong></p>

  <p>
    <a href="https://app.hypurrfolio.xyz"><strong>Launch App ↗</strong></a>
    &nbsp;·&nbsp;
    <a href="https://hypurrfolio.xyz"><strong>Portal ↗</strong></a>
    &nbsp;·&nbsp;
    <a href="https://hypurrfolio.xyz/#capabilities">Capabilities</a>
    &nbsp;·&nbsp;
    <a href="https://hypurrfolio.xyz/#architecture">Architecture</a>
  </p>

  <p>
    <img src="https://img.shields.io/badge/Network-Hyperliquid%20L1-50d2c1?style=flat-square&labelColor=0b1215" alt="Hyperliquid L1" />
    <img src="https://img.shields.io/badge/Custody-Non--Custodial-50d2c1?style=flat-square&labelColor=0b1215" alt="Non-Custodial" />
    <img src="https://img.shields.io/badge/Post--Action%20Sync-~0.4s-50d2c1?style=flat-square&labelColor=0b1215" alt="0.4s Sync" />
    <img src="https://img.shields.io/badge/Account%20Mode-Standard%20%26%20Unified%20Margin-849aa4?style=flat-square&labelColor=0b1215" alt="Standard and Unified Margin Supported" />
  </p>
</div>

---

## Terminal Preview

<div align="center">
  <img src="./assets/terminal-preview.png" alt="Hypurrfolio Hyperliquid portfolio dashboard showing Spot, Perps, Earn, Vaults, Staking, and Rewards" width="100%" />
</div>

---

## Why Hyperliquid Traders Use Hypurrfolio

Managing active positions across **Hyperliquid L1** often requires switching between separate pages for spot balances, perpetual positions, HLP vault equity, validator delegations, and referral rewards. **Hypurrfolio** brings your full Hyperliquid account into one non-custodial execution terminal:

- **All 6 Hyperliquid Asset Classes in One Screen**: Track real-time balances, positions, and history across **Spot, Perps, Earn, Vaults, Staking, and Rewards**.
- **11 Direct On-Chain Actions**: Act directly from your portfolio table — market sell Spot tokens, market close Perps positions, cancel open orders, transfer between Spot & Perps, withdraw USDC, deposit/withdraw/repay Earn balances, redeem Vault equity, undelegate/withdraw HYPE stake, and claim referral Rewards.
- **Incremental Post-Action Sync (`~0.4s`)**: After closing a position, transferring margin, or claiming rewards, affected balances and withdrawable amounts refresh in ~0.4 seconds without a full-page reload.
- **Standard & Unified Margin Native**: Automatically detects account mode and reconciles shared USDC collateral across Spot and Perps without double-counting equity.

---

## Supported Hyperliquid Modules & Direct On-Chain Actions

| Asset Class | Portfolio Data & Views | Direct On-Chain Actions |
| :--- | :--- | :--- |
| **Spot** | Token balances, available liquidity, open orders, order & trade history, deposits & withdrawals | Market sell, cancel open orders, Spot ↔ Perps transfer, withdraw USDC |
| **Perps** | Active positions, size, entry/mark price, unrealized PnL, margin, orders & fills | Market close position, cancel open orders |
| **Earn** | Supply & borrow positions, cost basis, locked collateral, debt, history | Deposit, withdraw, repay |
| **Vaults** | Vault equity (including Hyperliquid Provider / HLP), unlock status, history | Redeem / withdraw vault equity |
| **Staking** | Total delegated HYPE, withdrawable stake, unbonding cooldown queue, validator list | Undelegate, withdraw unlocked HYPE |
| **Rewards** | Claimable USDC referral rebates, cumulative referral volume, claim history | Claim rewards |

---

## Architecture & Non-Custodial Security

Hypurrfolio runs as a client-side web terminal communicating directly with **Hyperliquid L1** endpoints:

1. **Direct L1 Queries**: Portfolio balances, positions, vaults, and staking states are fetched directly from Hyperliquid L1 endpoints with no backend database storing your holdings.
2. **Wallet-Signed Execution**: Every trade, transfer, deposit, or withdrawal is constructed locally in your browser and signed directly by your connected wallet.
3. **Zero Custody**: Your keys stay in your wallet and your funds remain on Hyperliquid L1 at all times.

---

## Frequently Asked Questions (FAQ)

### How do I track Hyperliquid Spot, Perps, Vaults (HLP), and Staking in one place?
Open [app.hypurrfolio.xyz](https://app.hypurrfolio.xyz) and connect your wallet to view your aggregated Hyperliquid portfolio value alongside dedicated tabs for Spot, Perps, Earn, Vaults, Staking, and Rewards.

### Does Hypurrfolio support Hyperliquid Unified Account margin?
Yes. Hypurrfolio supports both **Standard** and **Unified Margin** accounts, accurately tracking shared USDC collateral and withdrawable balances across Spot and Perps without double-counting.

### What on-chain actions can I execute directly in Hypurrfolio?
Hypurrfolio supports 11 direct Hyperliquid L1 actions: market sell Spot, market close Perps, cancel open orders, Spot ↔ Perps transfer, withdraw USDC, Earn deposit/withdraw/repay, redeem Vaults, undelegate and withdraw HYPE stake, and claim referral rewards.

### Is Hypurrfolio non-custodial and open source?
Yes. Hypurrfolio never holds user funds or private keys. All queries hit Hyperliquid L1 directly, every transaction is signed by your connected wallet, and the source code is public on GitHub.

---

<div align="center">
  <a href="https://app.hypurrfolio.xyz"><strong>Open Hypurrfolio App ↗</strong></a>
  &nbsp;·&nbsp;
  <a href="https://hypurrfolio.xyz"><strong>Visit Portal ↗</strong></a>
</div>
