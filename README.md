# Hypurrfolio

Website: https://hypurrfolio.xyz/  
App Terminal: https://app.hypurrfolio.xyz/  
Guides: https://hypurrfolio.xyz/guides/

Zero-backend, non-custodial Hyperliquid portfolio terminal and direct L1 hub. The browser reads public state from `https://api.hyperliquid.xyz/info` and `https://rpc.hyperliquid.xyz/evm`, keeps preferences locally, and sends wallet-signed actions directly to Hyperliquid.

## Repository scope

This public repository contains the website, guides, security self-verification material, and open read-only L1 utilities. The core client served at `app.hypurrfolio.xyz` is currently not open source; use [SECURITY.md](SECURITY.md) to verify its browser network behavior.

## L1 snapshot utility

```bash
node scripts/l1-snapshot.mjs 0xYourAddress
node scripts/l1-snapshot.mjs 0xYourAddress --json
```
