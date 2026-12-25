import test from 'node:test';
import assert from 'node:assert/strict';
import {
  APP_ORIGIN,
  buildWatchOnlyUrl,
  parseAddressInput,
  parseCliArgs,
  discoverActiveHip3Dexes,
  buildTokenPricer,
  reconcileAccount,
  formatReportText,
} from './l1-snapshot.mjs';

const SAMPLE_SPOT_META = {
  tokens: [
    { index: 0, name: 'USDC' },
    { index: 150, name: 'HYPE' },
    { index: 200, name: 'USDH' },
    { index: 250, name: 'PURR' },
  ],
  universe: [
    { name: '@107', tokens: [150, 0] },
    { name: 'PURR/USDC', tokens: [250, 0] },
    { name: '@200', tokens: [200, 0] },
  ],
};

const SAMPLE_MIDS = {
  '@107': '25.0',
  'PURR/USDC': '0.5',
  '@200': '1.0',
};

test('parseAddressInput accepts bare 0x address, Explorer URLs, and watch-only deep-links', () => {
  const addr = '0x24FB6523036EBCB3CC51DEFF138066DCCF6BED0F';
  assert.equal(parseAddressInput(addr), addr.toLowerCase());

  const explorerUrl = ['https://app.hyperliquid.xyz', 'explorer', 'address', addr].join('/');
  assert.equal(parseAddressInput(explorerUrl), addr.toLowerCase());

  const appUrl = new URL('/', APP_ORIGIN);
  appUrl.searchParams.set('address', addr);
  appUrl.searchParams.set('tab', 'perps');
  assert.equal(parseAddressInput(appUrl.toString()), addr.toLowerCase());

  const reorderedUrl = new URL('/', APP_ORIGIN);
  reorderedUrl.searchParams.set('tab', 'perps');
  reorderedUrl.searchParams.set('address', addr);
  assert.equal(parseAddressInput(reorderedUrl.toString()), addr.toLowerCase());

  assert.equal(parseAddressInput('0x1234'), null);
});

test('buildWatchOnlyUrl formats mainnet and testnet watch-only URLs safely', () => {
  const addr = '0x24fb6523036ebcb3cc51deff138066dccf6bed0f';
  const mainnet = new URL(buildWatchOnlyUrl(addr, 'mainnet'));
  assert.equal(mainnet.origin, APP_ORIGIN);
  assert.equal(mainnet.searchParams.get('address'), addr);
  assert.equal(mainnet.searchParams.get('network'), null);

  const testnet = new URL(buildWatchOnlyUrl(addr, 'testnet'));
  assert.equal(testnet.searchParams.get('address'), addr);
  assert.equal(testnet.searchParams.get('network'), 'testnet');
});

test('parseCliArgs enables --hip3 automatically under --reconcile unless --no-hip3 is passed', () => {
  const a = parseCliArgs(['0x24fb6523036ebcb3cc51deff138066dccf6bed0f', '--reconcile']);
  assert.equal(a.reconcile, true);
  assert.equal(a.hip3, true);

  const b = parseCliArgs(['0x24fb6523036ebcb3cc51deff138066dccf6bed0f', '--reconcile', '--no-hip3']);
  assert.equal(b.reconcile, true);
  assert.equal(b.hip3, false);
});

test('discoverActiveHip3Dexes filters delisted-only zombie DEXs and maps collateralToken', () => {
  const perpDexs = [null, { name: 'xyz' }, { name: 'deadDex' }, { name: 'usdhDex' }];
  const allPerpMetas = [
    { collateralToken: 0, universe: [{ name: 'BTC' }] },
    { collateralToken: 0, universe: [{ name: 'xyz:SPX', isDelisted: false }] },
    { collateralToken: 0, universe: [{ name: 'dead:OLD', isDelisted: true }] },
    { collateralToken: 200, universe: [{ name: 'usdh:ETH' }] },
  ];

  const discovery = discoverActiveHip3Dexes(perpDexs, allPerpMetas);
  assert.deepEqual(discovery.activeHip3Dexes, ['xyz', 'usdhDex']);
  assert.deepEqual(discovery.delistedDexes, ['deadDex']);
  assert.deepEqual(discovery.dexCollateralTokens, { '': 0, xyz: 0, usdhDex: 200 });
  assert.equal(discovery.complete, true);
});

test('Unified Account reconciles shared USDC without double-counting and computes accurate Double-Count Delta', () => {
  const report = reconcileAccount({
    address: '0x24fb6523036ebcb3cc51deff138066dccf6bed0f',
    nowMs: 1_760_000_000_000,
    userAbstraction: 'unifiedAccount',
    spotState: {
      balances: [
        { coin: 'USDC', token: 0, total: '10000', hold: '1000', spotHold: '500' },
        { coin: 'HYPE', token: 150, total: '100', hold: '0' },
      ],
      tokenToAvailableAfterMaintenance: [[0, '7200']],
    },
    perpsByDex: {
      '': {
        marginSummary: { accountValue: '10000', totalMarginUsed: '2500' },
        withdrawable: '7200',
        assetPositions: [{ position: { coin: 'BTC', szi: '0.5', entryPx: '90000', unrealizedPnl: '400' } }],
      },
      xyz: {
        marginSummary: { accountValue: '0', totalMarginUsed: '300' },
        withdrawable: '0',
        assetPositions: [{ position: { coin: 'xyz:NVDA', szi: '10', entryPx: '140', unrealizedPnl: '-50' } }],
      },
    },
    dexCollateralTokens: { '': 0, xyz: 0 },
    vaultEquities: [
      { vaultAddress: '0xhlp', equity: '5000', lockedUntilTimestamp: 1_760_100_000_000 },
    ],
    earnState: {
      tokenToState: [
        [0, { supply: { value: '2000' }, borrow: { value: '500' } }],
      ],
    },
    stakingSummary: {
      delegated: '40',
      undelegated: '10',
      totalPendingWithdrawal: '50',
      nPendingWithdrawals: 1,
    },
    referralState: { unclaimedRewards: '125', claimedRewards: '300' },
    spotMeta: SAMPLE_SPOT_META,
    allMids: SAMPLE_MIDS,
  });

  // Shared USDC (10,000) counted ONCE: liquid 7,200 + collateral 2,800
  // Non-USDC Spot: 100 HYPE * $25 = 2,500
  // Vaults: 5,000 (locked)
  // Earn supply: 2,000, Earn debt: -500
  // Staking: (40 + 10 + 50) HYPE * $25 = 2,500
  // Rewards: 125
  // Gross = 22,125, Net = 21,625
  assert.equal(report.accountMode.kind, 'unified');
  assert.equal(report.reconciliation.liquidCashUsd, 7200);
  assert.equal(report.reconciliation.activeCollateralUsd, 2800);
  assert.equal(report.reconciliation.reconciledNetEquityUsd, 21625);
  assert.equal(report.reconciliation.naiveSumUsd, 31625);
  assert.equal(report.reconciliation.doubleCountDeltaUsd, 10000);
  assert.equal(report.reconciliation.doubleCountDetected, true);
  assert.equal(report.layers.vaults.lockedEquityUsd, 5000);
  assert.equal(report.layers.staking.totalHype, 100);
  assert.equal(report.layers.staking.totalUsd, 2500);
  assert.equal(report.partial, false);

  const text = formatReportText(report, { reconcile: true });
  assert.match(text, /OVERSTATED BY \+46\.24%/);
  assert.match(text, /Double-Count Check/);
});

test('Standard Account sums Main and HIP-3 Idle DEX Collateral independently with zero double-count delta', () => {
  const report = reconcileAccount({
    address: '0x677d831aef5328190852e24f13c46cac05f984e7',
    userAbstraction: 'default',
    spotState: {
      balances: [{ coin: 'USDC', token: 0, total: '1000', hold: '200' }],
    },
    perpsByDex: {
      '': {
        marginSummary: { accountValue: '3000', totalMarginUsed: '1000' },
        withdrawable: '2000',
        assetPositions: [{ position: { coin: 'ETH', szi: '1', entryPx: '3000', unrealizedPnl: '100' } }],
      },
      xyz: {
        marginSummary: { accountValue: '750', totalMarginUsed: '0' },
        withdrawable: '750',
        assetPositions: [],
      },
    },
    dexCollateralTokens: { '': 0, xyz: 0 },
    spotMeta: SAMPLE_SPOT_META,
    allMids: SAMPLE_MIDS,
  });

  // Spot USDC (1,000: 800 free + 200 hold) + Perps Main (3,000: 2,000 wd + 1,000 occupied) + HIP-3 xyz idle (750 wd) = 4,750
  assert.equal(report.accountMode.kind, 'standard');
  assert.equal(report.reconciliation.reconciledNetEquityUsd, 4750);
  assert.equal(report.reconciliation.liquidCashUsd, 3550);
  assert.equal(report.reconciliation.activeCollateralUsd, 1200);
  assert.equal(report.reconciliation.hip3IdleDexCollateralUsd, 750);
  assert.equal(report.reconciliation.doubleCountDeltaUsd, 0);
  assert.equal(report.reconciliation.doubleCountDetected, false);
  assert.equal(report.layers.perps.dexes.find((d) => d.dex === 'xyz')?.isIdleCollateral, true);
});

test('Unsupported account mode (portfolioMargin) fails closed without summing Perps equity', () => {
  const report = reconcileAccount({
    address: '0x1111111111111111111111111111111111111111',
    userAbstraction: 'portfolioMargin',
    spotState: {
      balances: [{ coin: 'USDC', token: 0, total: '4000', hold: '0' }],
    },
    perpsByDex: {
      '': {
        marginSummary: { accountValue: '4000', totalMarginUsed: '500' },
        withdrawable: '3500',
        assetPositions: [],
      },
    },
    spotMeta: SAMPLE_SPOT_META,
    allMids: SAMPLE_MIDS,
  });

  assert.equal(report.accountMode.kind, 'unsupported');
  assert.equal(report.partial, true);
  assert.equal(report.reconciliation.reconciledNetEquityUsd, 4000);
  assert.ok(report.warnings.some((w) => /portfolioMargin/i.test(w)));
});

test('Sub-accounts reconcile independently per abstraction mode and aggregate into Combined Net Equity', () => {
  const report = reconcileAccount({
    address: '0x24fb6523036ebcb3cc51deff138066dccf6bed0f',
    userAbstraction: 'unifiedAccount',
    spotState: {
      balances: [{ coin: 'USDC', token: 0, total: '10000', hold: '0' }],
      tokenToAvailableAfterMaintenance: [[0, '10000']],
    },
    perpsByDex: {
      '': { marginSummary: { accountValue: '10000', totalMarginUsed: '0' }, withdrawable: '10000', assetPositions: [] },
    },
    subAccountsRaw: [
      {
        name: 'Basis Desk',
        subAccountUser: '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
        abstraction: 'unifiedAccount',
        spotState: {
          balances: [{ coin: 'USDC', token: 0, total: '2000', hold: '0' }],
          tokenToAvailableAfterMaintenance: [[0, '1500']],
        },
        dexToClearinghouseState: [
          ['', { marginSummary: { accountValue: '2000', totalMarginUsed: '500' }, withdrawable: '1500', assetPositions: [] }],
        ],
      },
      {
        name: 'Legacy Sub',
        subAccountUser: '0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
        // omitted abstraction => "default" (Standard)
        spotState: {
          balances: [{ coin: 'USDC', token: 0, total: '500', hold: '0' }],
        },
        dexToClearinghouseState: [
          ['', { marginSummary: { accountValue: '1000', totalMarginUsed: '0' }, withdrawable: '1000', assetPositions: [] }],
        ],
      },
    ],
    spotMeta: SAMPLE_SPOT_META,
    allMids: SAMPLE_MIDS,
  });

  assert.equal(report.subAccounts.count, 2);
  assert.equal(report.subAccounts.includedCount, 2);
  // Basis Desk (Unified) = 2,000 + Legacy Sub (Standard) = 500 + 1,000 = 1,500 => Sub total = 3,500
  assert.equal(report.subAccounts.totalUsd, 3500);
  // Combined = Master (10,000) + Subs (3,500) = 13,500
  assert.equal(report.combinedNetEquityUsd, 13500);
});

test('Non-USDC collateral HIP-3 DEX in Unified mode fails closed and sets partial=true', () => {
  const report = reconcileAccount({
    address: '0x24fb6523036ebcb3cc51deff138066dccf6bed0f',
    userAbstraction: 'unifiedAccount',
    spotState: {
      balances: [{ coin: 'USDC', token: 0, total: '5000', hold: '0' }],
      tokenToAvailableAfterMaintenance: [[0, '5000']],
    },
    perpsByDex: {
      '': { marginSummary: { accountValue: '5000', totalMarginUsed: '0' }, withdrawable: '5000', assetPositions: [] },
      usdhDex: {
        marginSummary: { accountValue: '1200', totalMarginUsed: '300' },
        withdrawable: '900',
        assetPositions: [{ position: { coin: 'usdh:ETH', szi: '1', entryPx: '3000', unrealizedPnl: '50' } }],
      },
    },
    dexCollateralTokens: { '': 0, usdhDex: 200 },
    spotMeta: SAMPLE_SPOT_META,
    allMids: SAMPLE_MIDS,
  });

  assert.equal(report.partial, true);
  assert.equal(
    report.layers.perps.dexes.find((d) => d.dex === 'usdhDex')?.exclusionReason,
    'unconfirmed_non_usdc_unified_dex'
  );
});

test('buildTokenPricer resolves USDC, paired spot mid, and HYPE price accurately', () => {
  const pricer = buildTokenPricer(SAMPLE_SPOT_META, SAMPLE_MIDS);
  assert.equal(pricer.tokenUsdPrice(0, 'USDC'), 1);
  assert.equal(pricer.tokenUsdPrice(150, 'HYPE'), 25);
  assert.equal(pricer.tokenUsdPrice(250, 'PURR'), 0.5);
  assert.equal(pricer.hypeUsdPrice(), 25);
  assert.equal(pricer.tokenUsdPrice(999, 'NO_MKT'), null);
});

test('Unified Account with zero Perps AV prints clean $0.00 unified message instead of Fail-closed', () => {
  const report = reconcileAccount({
    address: '0x24fb6523036ebcb3cc51deff138066dccf6bed0f',
    userAbstraction: 'unifiedAccount',
    spotState: {
      balances: [{ coin: 'USDC', token: 0, total: '50000', hold: '0' }],
      tokenToAvailableAfterMaintenance: [[0, '50000']],
    },
    perpsByDex: {
      '': { marginSummary: { accountValue: '0', totalMarginUsed: '0' }, withdrawable: '0', assetPositions: [] },
    },
    spotMeta: SAMPLE_SPOT_META,
    allMids: SAMPLE_MIDS,
  });

  assert.equal(report.accountMode.kind, 'unified');
  assert.equal(report.reconciliation.doubleCountDetected, false);
  const text = formatReportText(report, { reconcile: true });
  assert.match(text, /Unified mode: no active Perps AV overlap at snapshot time/);
  assert.doesNotMatch(text, /Fail-closed: mode is unified/);
});

test('Unified Account with negative Perps AV formats UNDERSTATED without +- double sign', () => {
  const report = reconcileAccount({
    address: '0x24fb6523036ebcb3cc51deff138066dccf6bed0f',
    userAbstraction: 'unifiedAccount',
    spotState: {
      balances: [{ coin: 'USDC', token: 0, total: '10000', hold: '0' }],
      tokenToAvailableAfterMaintenance: [[0, '10000']],
    },
    perpsByDex: {
      '': { marginSummary: { accountValue: '-500', totalMarginUsed: '0' }, withdrawable: '0', assetPositions: [] },
    },
    spotMeta: SAMPLE_SPOT_META,
    allMids: SAMPLE_MIDS,
  });

  assert.equal(report.reconciliation.doubleCountDetected, true);
  assert.equal(report.reconciliation.doubleCountDeltaUsd, -500);
  const text = formatReportText(report, { reconcile: true });
  assert.match(text, /UNDERSTATED BY -5\.00%/);
  assert.doesNotMatch(text, /\+-/);
});
