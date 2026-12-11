# Architecture

The portal is a static frontend. It reads public state from the Hyperliquid Info API at `https://api.hyperliquid.xyz/info` and EVM state from `https://rpc.hyperliquid.xyz/evm`. Wallet extensions sign actions locally before transactions are sent to Hyperliquid L1.

There is no Hypurrfolio application backend in this data path. Preferences and display state remain in browser storage; private keys stay inside the connected wallet.
