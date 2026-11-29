<div align="center">
  <img src="./assets/hypurrfolio-horizontal-dark-1040x256.png" alt="Hypurrfolio — Hyperliquid L1 Portfolio & Execution Terminal" width="520" />
  <h1>Hypurrfolio — Hyperliquid L1 Portfolio Tracker &amp; Execution Terminal</h1>
  <p><strong>Track Spot, Perps, Earn, Vaults, Staking, and Rewards — and execute direct on-chain actions in one fast, non-custodial Hyperliquid terminal.</strong></p>

  <p>
    <a href="https://app.hypurrfolio.xyz"><strong>Launch Terminal ↗</strong></a>
    &nbsp;·&nbsp;
    <a href="https://hypurrfolio.xyz/#features">Features</a>
    &nbsp;·&nbsp;
    <a href="https://hypurrfolio.xyz/#faq">Security &amp; FAQ</a>
  </p>

  <p>
    <img src="https://img.shields.io/badge/Network-Hyperliquid%20L1-50d2c1?style=flat-square&labelColor=0b1215" alt="Hyperliquid L1" />
    <img src="https://img.shields.io/badge/Custody-100%25%20Non--Custodial-50d2c1?style=flat-square&labelColor=0b1215" alt="Non-Custodial" />
    <img src="https://img.shields.io/badge/Post--Trade%20Sync-~0.4s-50d2c1?style=flat-square&labelColor=0b1215" alt="0.4s Sync" />
    <img src="https://img.shields.io/badge/Account%20Mode-Standard%20%26%20Unified-849aa4?style=flat-square&labelColor=0b1215" alt="Unified Margin Supported" />
  </p>
</div>

---

## Terminal Preview

<div align="center">
  <img src="./assets/terminal-preview.png" alt="Hypurrfolio dark mode portfolio dashboard showing Hyperliquid Spot, Perps, Staking, and Vaults" width="100%" />
</div>

---

## Why Hyperliquid Traders Use Hypurrfolio

Managing active positions across **Hyperliquid L1** usually means jumping between separate tabs for spot balances, perpetual positions, vault shares, validator delegations, and referral rewards. **Hypurrfolio** consolidates your entire portfolio into a single, low-latency execution workspace:

- **Complete 6-Module Portfolio Visibility**: Inspect real-time valuations and granular breakdowns across **Spot, Perps, Earn, Vaults, Staking, and Rewards** in one unified view.
- **11 Direct L1 Execution Actions**: Act directly from your portfolio table without context-switching—market sell spot tokens, market close perps positions, cancel open orders, transfer between Spot & Perps, withdraw USDC, redeem Vault equity, withdraw/repay Earn balances, undelegate/withdraw Staking, and claim Rewards.
- **Sub-Second Post-Action Sync (`~0.4s`)**: After closing a position, transferring margin, or unstaking, available balances and withdrawable amounts refresh automatically in **~0.4 seconds**—no manual page reloads required.
- **Native Unified Margin & Instant Address Switching**: Accurately resolves shared USDC collateral across Spot and Perps without double-counting, while local caching makes switching between tracked wallet addresses feel instantaneous.

---

## Supported Modules & On-Chain Actions

| Module | Real-Time Portfolio Data | Direct Terminal Actions |
| :--- | :--- | :--- |
| **Spot** | Token balances, available liquidity, open orders, trade & transfer history | Market sell, cancel orders, Spot ↔ Perps transfer, withdraw |
| **Perps** | Active positions, position size, entry/mark price, unrealized PnL, margin, funding | Market close positions, cancel orders, Spot ↔ Perps transfer |
| **Earn** | Supplied positions, borrowed amounts, basis, and live accrued value | Withdraw, repay |
| **Vaults** | Vault equity, lock status, and share breakdown | Withdraw / redeem vault equity |
| **Staking** | Total delegated HYPE, withdrawable stake, cooldown queue, validator list | Undelegate, withdraw available HYPE |
| **Rewards** | Claimable USDC rewards, cumulative referral volume, settled history | Claim rewards |

---

## Architecture & Non-Custodial Security

Hypurrfolio is built as a pure client-side interface that communicates directly with **Hyperliquid L1** endpoints:

1. **Direct L1 Queries**: Portfolio balances, positions, and staking states are fetched directly from public Hyperliquid L1 Info APIs with zero backend database tracking your holdings.
2. **Wallet-Signed Execution**: Every trade, transfer, or withdrawal is constructed locally in your browser and requires explicit confirmation inside your connected Web3 wallet.
3. **Zero Custody**: Your funds remain on Hyperliquid L1 at all times.

---

## Frequently Asked Questions (FAQ)

### How do I track all my Hyperliquid Staking, Vaults, and Perps in one place?
Open [Hypurrfolio](https://app.hypurrfolio.xyz) and connect your wallet (or paste any public Hyperliquid address for read-only inspection) to view aggregated net worth alongside dedicated tabs for Spot, Perps, Earn, Vaults, Staking, and Rewards.

### Does Hypurrfolio support Hyperliquid Unified Account margin?
Yes. Hypurrfolio automatically detects **Unified Margin** accounts and displays accurate shared USDC collateral and withdrawable balances across Spot and Perps.

### Is Hypurrfolio safe and non-custodial?
Yes. Hypurrfolio never holds user funds and never routes transactions through a centralized custodian. All state queries hit Hyperliquid L1 directly, and every on-chain action is signed directly by your connected wallet.

---

<div align="center">
  <a href="https://app.hypurrfolio.xyz"><strong>Open Hypurrfolio Terminal ↗</strong></a>
</div>
