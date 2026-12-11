#!/usr/bin/env node
const endpoint = 'https://api.hyperliquid.xyz/info';
const usage = 'Usage: node scripts/l1-snapshot.mjs <0xAddress> [--json] [--help]';
const args = process.argv.slice(2);
if (args.includes('--help')) { console.log(usage); process.exit(0); }
const address = args.find((arg) => !arg.startsWith('--'));
if (!address || !/^0x[a-fA-F0-9]{40}$/.test(address)) { console.error(`Invalid address. ${usage}`); process.exit(1); }
async function info(type) {
  const response = await fetch(endpoint, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ type, user: address }) });
  if (!response.ok) throw new Error(`${type} request failed: HTTP ${response.status}`);
  return response.json();
}
try {
  const [perp, spot] = await Promise.all([info('clearinghouseState'), info('spotClearinghouseState')]);
  if (args.includes('--json')) console.log(JSON.stringify({ address, perp, spot }, null, 2));
  else {
    console.log(`L1 snapshot for ${address}`);
    console.log(`Account value: ${perp?.marginSummary?.accountValue ?? 'n/a'}`);
    console.log(`Total margin used: ${perp?.marginSummary?.totalMarginUsed ?? 'n/a'}`);
    console.log(`Withdrawable: ${perp?.withdrawable ?? 'n/a'}`);
    console.log('\nPerpetual positions:');
    for (const p of perp?.assetPositions ?? []) console.log(`- ${p.position?.coin ?? 'unknown'}: size ${p.position?.szi ?? '0'}, entry ${p.position?.entryPx ?? 'n/a'}, unrealized PnL ${p.position?.unrealizedPnl ?? 'n/a'}`);
    console.log('\nSpot balances:');
    for (const b of spot?.balances ?? []) console.log(`- ${b.coin}: ${b.total}`);
  }
} catch (error) { console.error(`Network or API error: ${error.message}`); process.exit(1); }
