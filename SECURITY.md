# Security and browser self-verification

Hypurrfolio is a zero-backend, non-custodial Hyperliquid portfolio and asset dashboard. To verify the deployed client:

1. Open https://app.hypurrfolio.xyz/ and press F12.
2. Open **Network** and reload the page.
3. Confirm requests use only the official Info API (`api.hyperliquid.xyz`) or HyperEVM RPC (`rpc.hyperliquid.xyz/evm`).
4. Confirm there are no requests to a Hypurrfolio backend, analytics collector, or unrelated proxy.
5. Confirm wallet signing happens in the wallet prompt and no private key or seed phrase is requested or uploaded.
6. Inspect payloads and responses before approving actions.

Report issues through [GitHub Issues](https://github.com/hlpurrfolio/Hypurrfolio/issues) or GitHub Security Advisories. Never post private keys or seed phrases publicly.
