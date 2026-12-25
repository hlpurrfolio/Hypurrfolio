#!/usr/bin/env node
/**
 * Hypurrfolio — Open-Source Read-Only Hyperliquid L1 Snapshot & Reconciliation CLI
 *
 * Queries official Hyperliquid /info endpoints directly with zero backend and zero dependencies.
 * Reconciles all 6 native L1 layers (Spot, Perps incl. HIP-3, Earn, Vaults/HLP, HYPE Staking,
 * Referral Rewards) plus optional Sub-Accounts, and audits Unified Margin USDC double-counting.
 *
 * Repository: https://github.com/hlpurrfolio/Hypurrfolio
 * Website:    https://hypurrfolio.xyz/
 * Dashboard:  https://app.hypurrfolio.xyz/
 * License:    MIT
 */

import { pathToFileURL } from 'node:url';

export const CLI_VERSION = '1.1.0';
export const APP_ORIGIN = 'https://app.hypurrfolio.xyz';
export const MAINNET_INFO_URL = 'https://api.hyperliquid.xyz/info';
export const TESTNET_INFO_URL = 'https://api.hyperliquid-testnet.xyz/info';
export const DUST_EPSILON = 1e-6;
export const DUST_USD = 0.005;

const STANDARD_MODES = new Set(['default', 'disabled']);
const KNOWN_PROTOCOL_MODES = new Set([
  'default',
  'disabled',
  'unifiedAccount',
  'portfolioMargin',
  'dexAbstraction',
]);

export const USAGE = `Hypurrfolio Read-Only Hyperliquid L1 Snapshot & Reconciliation CLI (v${CLI_VERSION})

Usage:
  node scripts/l1-snapshot.mjs <0xAddress | ExplorerURL> [options]

Options:
  --reconcile    Full 6-layer reconciliation & Unified Margin double-count audit (enables --hip3)
  --hip3         Discover and query active HIP-3 multi-DEX Perps states & idle collateral
  --no-hip3      Skip HIP-3 multi-DEX queries (Main Perps DEX only)
  --subs         Inspect sub-accounts via subAccounts2 (Perps & Spot only) and combined equity
  --testnet      Query Hyperliquid Testnet instead of Mainnet
  --json         Output structured machine-readable JSON
  --raw          Include raw /info responses in --json output
  -h, --help     Show this help message

Examples:
  # Audit Unified Margin double-counting on a live Mainnet sample:
  node scripts/l1-snapshot.mjs 0x24fb6523036ebcb3cc51deff138066dccf6bed0f --reconcile

  # Audit a Standard Account sample with HIP-3 & sub-accounts in JSON:
  node scripts/l1-snapshot.mjs 0x677d831aef5328190852e24f13c46cac05f984e7 --reconcile --subs --json

  # Paste a full Hyperliquid Explorer URL directly:
  node scripts/l1-snapshot.mjs https://app.hyperliquid.xyz/explorer/address/0x24fb6523036ebcb3cc51deff138066dccf6bed0f --reconcile`;

// ---------------------------------------------------------------------------
// Parsing & Primitive Helpers
// ---------------------------------------------------------------------------

export function buildWatchOnlyUrl(address, network = 'mainnet') {
  const url = new URL('/', APP_ORIGIN);
  url.searchParams.set('address', address);
  if (network === 'testnet') {
    url.searchParams.set('network', 'testnet');
  }
  return url.toString();
}

export function parseAddressInput(rawInput) {
  if (typeof rawInput !== 'string') return null;
  const trimmed = rawInput.trim();
  if (/^0x[a-fA-F0-9]{40}$/.test(trimmed)) {
    return trimmed.toLowerCase();
  }
  const match = trimmed.match(/(?:explorer\/address\/|[?&]address=)(0x[a-fA-F0-9]{40})/i);
  if (match) {
    return match[1].toLowerCase();
  }
  return null;
}

export function parseCliArgs(argv) {
  const opts = {
    addressRaw: null,
    address: null,
    reconcile: false,
    hip3: false,
    noHip3: false,
    subs: false,
    testnet: false,
    json: false,
    raw: false,
    help: false,
    unknownFlags: [],
  };

  for (const arg of argv) {
    if (arg === '-h' || arg === '--help') opts.help = true;
    else if (arg === '--reconcile') opts.reconcile = true;
    else if (arg === '--hip3') opts.hip3 = true;
    else if (arg === '--no-hip3') opts.noHip3 = true;
    else if (arg === '--subs') opts.subs = true;
    else if (arg === '--testnet') opts.testnet = true;
    else if (arg === '--json') opts.json = true;
    else if (arg === '--raw') opts.raw = true;
    else if (arg.startsWith('-')) opts.unknownFlags.push(arg);
    else if (!opts.addressRaw) opts.addressRaw = arg;
  }

  if (opts.reconcile && !opts.noHip3) {
    opts.hip3 = true;
  }
  if (opts.noHip3) {
    opts.hip3 = false;
  }
  if (opts.addressRaw) {
    opts.address = parseAddressInput(opts.addressRaw);
  }
  return opts;
}

function asObj(v) {
  return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
}

function asArr(v) {
  return Array.isArray(v) ? v : [];
}

function parseNum(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (typeof v === 'string') {
    const trimmed = v.trim();
    if (!trimmed) return null;
    const n = Number(trimmed);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

function parseNonNeg(v) {
  const n = parseNum(v);
  return n !== null && n > 0 ? n : 0;
}

function roundUsd(v) {
  if (!Number.isFinite(v)) return 0;
  return Math.round(v * 100) / 100;
}

function roundQty(v) {
  if (!Number.isFinite(v)) return 0;
  return Math.round(v * 1e6) / 1e6;
}

// ---------------------------------------------------------------------------
// Account Mode, HIP-3 Discovery & Spot Pricing
// ---------------------------------------------------------------------------

export function classifyAccountMode(rawMode, status = 'ok') {
  if (status !== 'ok') {
    return { kind: 'unknown', raw: rawMode ?? null, label: 'Unknown (query failed)' };
  }
  if (typeof rawMode !== 'string' || !rawMode.trim()) {
    return { kind: 'unknown', raw: rawMode ?? null, label: 'Unknown' };
  }
  const mode = rawMode.trim();
  if (mode === 'unifiedAccount') {
    return { kind: 'unified', raw: mode, label: 'Unified Account (unifiedAccount)' };
  }
  if (STANDARD_MODES.has(mode)) {
    return { kind: 'standard', raw: mode, label: `Standard Account (${mode})` };
  }
  if (KNOWN_PROTOCOL_MODES.has(mode)) {
    return { kind: 'unsupported', raw: mode, label: `Unsupported (${mode})` };
  }
  return { kind: 'unknown', raw: mode, label: `Unknown (${mode})` };
}

/**
 * Filter out delisted-only zombie HIP-3 DEXs using `perpDexs` + `allPerpMetas`.
 * Collateral token indices are sourced strictly from `allPerpMetas[i].collateralToken`.
 */
export function discoverActiveHip3Dexes(perpDexsRaw, allPerpMetasRaw) {
  const dexCollateralTokens = { '': 0 };
  if (!Array.isArray(perpDexsRaw) || !Array.isArray(allPerpMetasRaw)) {
    return { activeHip3Dexes: [], delistedDexes: [], dexCollateralTokens, complete: false };
  }

  const defaultMeta = asObj(allPerpMetasRaw[0]);
  if (Number.isSafeInteger(defaultMeta.collateralToken) && defaultMeta.collateralToken >= 0) {
    dexCollateralTokens[''] = defaultMeta.collateralToken;
  }

  const activeHip3Dexes = [];
  const delistedDexes = [];
  let complete = true;

  for (let i = 1; i < perpDexsRaw.length; i++) {
    const dexObj = perpDexsRaw[i];
    if (!dexObj || typeof dexObj !== 'object') continue;
    const name = typeof dexObj.name === 'string' ? dexObj.name.trim() : '';
    if (!name) continue;

    const metaRaw = allPerpMetasRaw[i];
    if (!metaRaw || typeof metaRaw !== 'object') {
      complete = false;
      continue;
    }

    const meta = asObj(metaRaw);
    const universe = asArr(meta.universe);
    const hasActiveMarket = universe.some((u) => {
      const m = asObj(u);
      return typeof m.name === 'string' && m.name.trim().length > 0 && m.isDelisted !== true;
    });

    if (!hasActiveMarket) {
      delistedDexes.push(name);
      continue;
    }

    activeHip3Dexes.push(name);
    if (Number.isSafeInteger(meta.collateralToken) && meta.collateralToken >= 0) {
      dexCollateralTokens[name] = meta.collateralToken;
    }
  }

  return { activeHip3Dexes, delistedDexes, dexCollateralTokens, complete };
}

export function buildTokenPricer(spotMetaRaw, allMidsRaw) {
  const spotMeta = asObj(spotMetaRaw);
  const mids = asObj(allMidsRaw);
  const tokens = asArr(spotMeta.tokens);
  const universe = asArr(spotMeta.universe);

  const tokenNames = new Map();
  let usdcTokenId = 0;

  for (const rawTok of tokens) {
    const t = asObj(rawTok);
    const idx = t.index;
    const name = typeof t.name === 'string' ? t.name.trim() : '';
    if (Number.isSafeInteger(idx) && name) {
      tokenNames.set(idx, name);
      if (name.toUpperCase() === 'USDC') usdcTokenId = idx;
    }
  }

  // Map base tokenId -> spot market name paired with USDC (e.g. "@107", "PURR/USDC")
  const spotUsdcPairByBase = new Map();
  for (const rawPair of universe) {
    const pair = asObj(rawPair);
    const pairTokens = asArr(pair.tokens);
    const pairName = typeof pair.name === 'string' ? pair.name.trim() : '';
    if (pairTokens.length === 2 && pairName && pairTokens[1] === usdcTokenId) {
      const baseId = pairTokens[0];
      if (Number.isSafeInteger(baseId) && !spotUsdcPairByBase.has(baseId)) {
        spotUsdcPairByBase.set(baseId, pairName);
      }
    }
  }

  const tokenUsdPrice = (tokenId, coinHint) => {
    const cleanHint = typeof coinHint === 'string' ? coinHint.trim().toUpperCase() : '';
    if (tokenId === usdcTokenId || cleanHint === 'USDC') return 1;

    if (Number.isSafeInteger(tokenId)) {
      const pairName = spotUsdcPairByBase.get(tokenId);
      if (pairName) {
        const pairMid = parseNum(mids[pairName]);
        if (pairMid !== null && pairMid > 0) return pairMid;
      }
      const metaName = tokenNames.get(tokenId);
      if (metaName) {
        const directMid = parseNum(mids[metaName]);
        if (directMid !== null && directMid > 0) return directMid;
      }
    }

    if (typeof coinHint === 'string' && coinHint.trim()) {
      const hintMid = parseNum(mids[coinHint.trim()]);
      if (hintMid !== null && hintMid > 0) return hintMid;
      const upperMid = parseNum(mids[cleanHint]);
      if (upperMid !== null && upperMid > 0) return upperMid;
    }

    return null;
  };

  const hypeUsdPrice = () => {
    for (const [idx, name] of tokenNames.entries()) {
      if (name.toUpperCase() === 'HYPE') {
        const px = tokenUsdPrice(idx, 'HYPE');
        if (px !== null) return px;
      }
    }
    return tokenUsdPrice(null, 'HYPE');
  };

  const tokenSymbol = (tokenId, fallback) => {
    if (Number.isSafeInteger(tokenId) && tokenNames.has(tokenId)) {
      return tokenNames.get(tokenId);
    }
    if (fallback) return fallback;
    if (Number.isSafeInteger(tokenId)) return `Token#${tokenId}`;
    return 'Unknown';
  };

  return { usdcTokenId, tokenNames, tokenUsdPrice, hypeUsdPrice, tokenSymbol };
}

function spotRowAvailable(row, total, maintMap) {
  const tokenId = Number.isSafeInteger(row.token) ? row.token : null;
  const maintRaw =
    tokenId !== null && maintMap.has(tokenId)
      ? maintMap.get(tokenId)
      : row.tokenToAvailableAfterMaintenance;
  const maint = parseNum(maintRaw);
  if (maint !== null && maint >= 0) {
    return { available: Math.min(total, maint), source: 'tokenToAvailableAfterMaintenance' };
  }
  const hasSpotHold = row.spotHold !== undefined && row.spotHold !== null;
  const occupied = parseNonNeg(hasSpotHold ? row.spotHold : row.hold);
  return {
    available: Math.max(0, total - occupied),
    source: hasSpotHold ? 'spotHold' : 'hold',
  };
}

function summarizePerpsDexMap(perpsByDex, dexCollateralTokens, pricer, accountKind) {
  const dexSummaries = [];
  let perpsAccountValueUsd = 0;
  let perpsWithdrawableUsd = 0;
  let perpsMarginUsedUsd = 0;
  let perpsUpnlUsd = 0;
  let openPositionsCount = 0;
  let idleDexCollateralUsd = 0;
  let hasUnconfirmedNonUsdcUnifiedDex = false;
  const unpricedItems = [];

  const sortedDexNames = Object.keys(asObj(perpsByDex)).sort((a, b) => {
    if (a === '' && b === '') return 0;
    if (a === '') return -1;
    if (b === '') return 1;
    return a.localeCompare(b);
  });

  for (const dexName of sortedDexNames) {
    const state = asObj(perpsByDex[dexName]);
    const ms = asObj(state.marginSummary);
    const avRaw = parseNum(ms.accountValue);
    const wdRaw = parseNonNeg(state.withdrawable);
    const muRaw = parseNonNeg(ms.totalMarginUsed);

    const positions = [];
    let dexUpnlRaw = 0;
    for (const rawEntry of asArr(state.assetPositions)) {
      const pos = asObj(asObj(rawEntry).position ?? rawEntry);
      const szi = parseNum(pos.szi);
      if (szi === null || szi === 0) continue;
      const upnl = parseNum(pos.unrealizedPnl) ?? 0;
      dexUpnlRaw += upnl;
      positions.push({
        coin: String(pos.coin ?? 'unknown'),
        size: szi,
        entryPx: parseNum(pos.entryPx),
        unrealizedPnl: upnl,
      });
    }

    openPositionsCount += positions.length;

    const avNum = avRaw ?? 0;
    const hasExposure =
      positions.length > 0 ||
      Math.abs(avNum) > DUST_EPSILON ||
      Math.abs(wdRaw) > DUST_EPSILON ||
      Math.abs(muRaw) > DUST_EPSILON;

    const mappedTokenId = dexCollateralTokens?.[dexName];
    const tokenId =
      mappedTokenId !== undefined ? mappedTokenId : dexName === '' ? pricer.usdcTokenId : undefined;
    const isUsdc = tokenId === pricer.usdcTokenId;
    const collateralSymbol =
      tokenId === undefined
        ? 'Unknown'
        : isUsdc
          ? 'USDC'
          : pricer.tokenSymbol(tokenId);
    const collateralPx =
      tokenId === undefined
        ? null
        : isUsdc
          ? 1
          : pricer.tokenUsdPrice(tokenId, collateralSymbol);

    const isIdleCollateral =
      dexName !== '' &&
      positions.length === 0 &&
      avNum > DUST_EPSILON &&
      accountKind === 'standard';

    let includedInTotals = false;
    let exclusionReason = null;

    if (hasExposure) {
      if (collateralPx === null) {
        unpricedItems.push(`Perps DEX "${dexName || 'Main'}" collateral (${collateralSymbol})`);
        exclusionReason = 'unpriced_collateral';
      } else if (accountKind === 'unified' && !isUsdc) {
        hasUnconfirmedNonUsdcUnifiedDex = true;
        perpsUpnlUsd += dexUpnlRaw * collateralPx;
        exclusionReason = 'unconfirmed_non_usdc_unified_dex';
      } else {
        includedInTotals = true;
        perpsAccountValueUsd += avNum * collateralPx;
        perpsWithdrawableUsd += wdRaw * collateralPx;
        perpsMarginUsedUsd += muRaw * collateralPx;
        perpsUpnlUsd += dexUpnlRaw * collateralPx;
        if (isIdleCollateral) {
          idleDexCollateralUsd += avNum * collateralPx;
        }
      }
    }

    if (dexName === '' || hasExposure) {
      dexSummaries.push({
        dex: dexName,
        label: dexName || 'Main',
        collateralTokenId: tokenId ?? null,
        collateralSymbol,
        isUsdc,
        collateralUsdPx: collateralPx,
        accountValueRaw: avRaw,
        accountValueUsd: collateralPx !== null && avRaw !== null ? roundUsd(avRaw * collateralPx) : null,
        withdrawableUsd: collateralPx !== null ? roundUsd(wdRaw * collateralPx) : null,
        marginUsedUsd: collateralPx !== null ? roundUsd(muRaw * collateralPx) : null,
        unrealizedPnlUsd: collateralPx !== null ? roundUsd(dexUpnlRaw * collateralPx) : null,
        openPositionsCount: positions.length,
        positions,
        isIdleCollateral,
        includedInTotals,
        exclusionReason,
      });
    }
  }

  return {
    dexSummaries,
    perpsAccountValueUsd,
    perpsWithdrawableUsd,
    perpsMarginUsedUsd,
    perpsUpnlUsd,
    openPositionsCount,
    idleDexCollateralUsd,
    hasUnconfirmedNonUsdcUnifiedDex,
    unpricedItems,
  };
}

function summarizeSpot(spotRaw, pricer) {
  const root = asObj(spotRaw);
  const maintMap = new Map();
  for (const entry of asArr(root.tokenToAvailableAfterMaintenance)) {
    if (Array.isArray(entry) && Number.isSafeInteger(entry[0])) {
      maintMap.set(entry[0], entry[1]);
    }
  }

  let spotUsdcTotal = 0;
  let spotUsdcAvail = 0;
  let spotUsdcHold = 0;
  let spotUsdcAvailSource = 'none';
  let spotNonUsdcUsd = 0;
  const balances = [];
  const unpricedItems = [];

  for (const rawRow of asArr(root.balances)) {
    const row = asObj(rawRow);
    const total = parseNum(row.total);
    if (total === null || total === 0) continue;

    const tokenId = Number.isSafeInteger(row.token) ? row.token : null;
    const coin = typeof row.coin === 'string' && row.coin.trim()
      ? row.coin.trim()
      : pricer.tokenSymbol(tokenId);
    const isUsdc = tokenId === pricer.usdcTokenId || coin.toUpperCase() === 'USDC';

    if (isUsdc) {
      spotUsdcTotal += total;
      const posTotal = Math.max(0, total);
      const availInfo = posTotal > 0 ? spotRowAvailable(row, posTotal, maintMap) : { available: 0, source: 'zero' };
      spotUsdcAvail += availInfo.available;
      spotUsdcHold += Math.max(0, posTotal - availInfo.available);
      spotUsdcAvailSource = availInfo.source;
      balances.push({
        coin,
        tokenId,
        total: roundQty(total),
        available: roundQty(availInfo.available),
        availableSource: availInfo.source,
        usdPx: 1,
        usdValue: roundUsd(total),
      });
    } else if (total > 0) {
      const availInfo = spotRowAvailable(row, total, maintMap);
      const px = pricer.tokenUsdPrice(tokenId, coin);
      const usdVal = px !== null ? total * px : null;
      if (usdVal !== null) {
        spotNonUsdcUsd += usdVal;
      } else {
        unpricedItems.push(`Spot ${coin} (tokenId=${tokenId ?? 'n/a'})`);
      }
      balances.push({
        coin,
        tokenId,
        total: roundQty(total),
        available: roundQty(availInfo.available),
        availableSource: availInfo.source,
        usdPx: px,
        usdValue: usdVal !== null ? roundUsd(usdVal) : null,
      });
    }
  }

  balances.sort((a, b) => (b.usdValue ?? 0) - (a.usdValue ?? 0));

  return {
    spotUsdcTotal,
    spotUsdcAvail,
    spotUsdcHold,
    spotUsdcAvailSource,
    spotNonUsdcUsd,
    balances,
    unpricedItems,
  };
}

export function extractOfficialPortfolioRef(portfolioRaw) {
  if (!Array.isArray(portfolioRaw)) return null;
  const dayEntry = portfolioRaw.find((item) => Array.isArray(item) && item[0] === 'day');
  if (!dayEntry) return null;
  const history = asArr(asObj(dayEntry[1]).accountValueHistory);
  let latestTs = -1;
  let latestVal = null;
  for (const point of history) {
    if (!Array.isArray(point) || point.length < 2) continue;
    const ts = parseNum(point[0]);
    const val = parseNum(point[1]);
    if (ts !== null && val !== null && ts >= latestTs) {
      latestTs = ts;
      latestVal = val;
    }
  }
  if (latestVal === null) return null;
  return {
    period: 'day',
    timestampMs: latestTs,
    timestampIso: new Date(latestTs).toISOString(),
    accountValueUsd: roundUsd(latestVal),
  };
}

// ---------------------------------------------------------------------------
// Core Reconciliation Engine (Pure & Unit-Testable)
// ---------------------------------------------------------------------------

export function reconcileSubAccount(subRaw, { dexCollateralTokens, pricer }) {
  const item = asObj(subRaw);
  const name = typeof item.name === 'string' && item.name.trim() ? item.name.trim() : 'Unnamed';
  const subAccountUser =
    typeof item.subAccountUser === 'string' ? item.subAccountUser.trim().toLowerCase() : '';
  // Per Hyperliquid subAccounts2 contract: omitted abstraction means "default".
  const rawAbstraction =
    typeof item.abstraction === 'string' && item.abstraction.trim()
      ? item.abstraction.trim()
      : 'default';
  const mode = classifyAccountMode(rawAbstraction, 'ok');

  const perpsByDex = {};
  for (const entry of asArr(item.dexToClearinghouseState)) {
    if (Array.isArray(entry) && typeof entry[0] === 'string') {
      perpsByDex[entry[0]] = entry[1];
    }
  }

  const spot = summarizeSpot(item.spotState, pricer);
  const perps = summarizePerpsDexMap(perpsByDex, dexCollateralTokens, pricer, mode.kind);

  let liquidCashUsd = 0;
  let activeCollateralUsd = 0;
  let negativeEquityDeficitUsd = 0;
  let isPartial = mode.kind !== 'unified' && mode.kind !== 'standard';

  if (mode.kind === 'unified') {
    negativeEquityDeficitUsd = Math.max(0, -spot.spotUsdcTotal);
    const posPool = Math.max(0, spot.spotUsdcTotal);
    liquidCashUsd = Math.min(posPool, Math.max(0, spot.spotUsdcAvail));
    activeCollateralUsd = Math.max(0, posPool - liquidCashUsd);
  } else if (mode.kind === 'standard') {
    negativeEquityDeficitUsd =
      Math.max(0, -perps.perpsAccountValueUsd) + Math.max(0, -spot.spotUsdcTotal);
    const posPerps = Math.max(0, perps.perpsAccountValueUsd);
    const clampedWd = Math.min(posPerps, perps.perpsWithdrawableUsd);
    const perpsOccupied = Math.max(0, posPerps - clampedWd);
    liquidCashUsd = spot.spotUsdcAvail + clampedWd;
    activeCollateralUsd = spot.spotUsdcHold + perpsOccupied;
  } else {
    negativeEquityDeficitUsd = Math.max(0, -spot.spotUsdcTotal);
    const posSpot = Math.max(0, spot.spotUsdcTotal);
    liquidCashUsd = Math.min(posSpot, Math.max(0, spot.spotUsdcAvail));
    activeCollateralUsd = Math.max(0, posSpot - liquidCashUsd);
  }

  const unpricedItems = [...spot.unpricedItems, ...perps.unpricedItems];
  if (unpricedItems.length > 0 || perps.hasUnconfirmedNonUsdcUnifiedDex) {
    isPartial = true;
  }

  const grossAssetsUsd = liquidCashUsd + activeCollateralUsd + spot.spotNonUsdcUsd;
  const netEquityUsd = grossAssetsUsd - negativeEquityDeficitUsd;

  return {
    name,
    subAccountUser,
    accountMode: mode.kind,
    rawAbstraction: mode.raw,
    isPartial,
    includedInCombined: mode.kind === 'unified' || mode.kind === 'standard',
    liquidCashUsd: roundUsd(liquidCashUsd),
    activeCollateralUsd: roundUsd(activeCollateralUsd),
    spotNonUsdcUsd: roundUsd(spot.spotNonUsdcUsd),
    perpsUpnlUsd: roundUsd(perps.perpsUpnlUsd),
    negativeEquityDeficitUsd: roundUsd(negativeEquityDeficitUsd),
    netEquityUsd: roundUsd(netEquityUsd),
    openPositionsCount: perps.openPositionsCount,
    unpricedItems,
    hasUnconfirmedNonUsdcUnifiedDex: perps.hasUnconfirmedNonUsdcUnifiedDex,
  };
}

export function reconcileAccount({
  address,
  network = 'mainnet',
  nowMs = Date.now(),
  abstractionStatus = 'ok',
  userAbstraction = null,
  spotState = null,
  perpsByDex = {},
  dexCollateralTokens = { '': 0 },
  earnState = null,
  vaultEquities = null,
  stakingSummary = null,
  referralState = null,
  portfolioRaw = null,
  subAccountsRaw = null,
  spotMeta = null,
  allMids = null,
  fetchWarnings = [],
}) {
  const warnings = [...fetchWarnings];
  const pricer = buildTokenPricer(spotMeta, allMids);
  const mode = classifyAccountMode(userAbstraction, abstractionStatus);

  // 1. Spot
  const spot = summarizeSpot(spotState, pricer);

  // 2. Perps (Main + HIP-3)
  const perps = summarizePerpsDexMap(perpsByDex, dexCollateralTokens, pricer, mode.kind);

  // 3. Reconcile Liquid Cash vs Active Collateral (Zero Double-Counting)
  let liquidCashUsd = 0;
  let activeCollateralUsd = 0;
  let negativeEquityDeficitUsd = 0;
  let partial = fetchWarnings.length > 0;

  if (mode.kind === 'unified') {
    // Under Unified Account, spotUsdcTotal already reflects live Perps uPnL across shared USDC DEXs.
    // Never add perpsAccountValue or perpsUpnlUsd on top of spotUsdcTotal.
    negativeEquityDeficitUsd = Math.max(0, -spot.spotUsdcTotal);
    const posPool = Math.max(0, spot.spotUsdcTotal);
    liquidCashUsd = Math.min(posPool, Math.max(0, spot.spotUsdcAvail));
    activeCollateralUsd = Math.max(0, posPool - liquidCashUsd);
  } else if (mode.kind === 'standard') {
    negativeEquityDeficitUsd =
      Math.max(0, -perps.perpsAccountValueUsd) + Math.max(0, -spot.spotUsdcTotal);
    const posPerps = Math.max(0, perps.perpsAccountValueUsd);
    const clampedWd = Math.min(posPerps, perps.perpsWithdrawableUsd);
    const perpsOccupied = Math.max(0, posPerps - clampedWd);
    liquidCashUsd = spot.spotUsdcAvail + clampedWd;
    activeCollateralUsd = spot.spotUsdcHold + perpsOccupied;
  } else {
    // Fail-closed: unsupported (e.g. portfolioMargin) or unknown mode excludes Perps equity
    // rather than guessing Standard and risking 2x USDC double-counting.
    partial = true;
    negativeEquityDeficitUsd = Math.max(0, -spot.spotUsdcTotal);
    const posSpot = Math.max(0, spot.spotUsdcTotal);
    liquidCashUsd = Math.min(posSpot, Math.max(0, spot.spotUsdcAvail));
    activeCollateralUsd = Math.max(0, posSpot - liquidCashUsd);
    warnings.push(
      mode.kind === 'unsupported'
        ? `Account mode "${mode.raw}" is outside Standard/Unified aggregation scope; Perps equity excluded (fail-closed).`
        : 'Account abstraction mode could not be confirmed; Perps equity excluded (fail-closed).'
    );
  }

  // 4. Vaults (incl. HLP)
  let vaultTotalUsd = 0;
  let vaultLockedUsd = 0;
  const vaults = [];
  for (const rawVault of asArr(vaultEquities)) {
    const v = asObj(rawVault);
    const eq = parseNonNeg(v.equity);
    if (eq <= 0) continue;
    const lockTs = parseNum(v.lockedUntilTimestamp ?? v.lockupUntil);
    const isLocked = lockTs !== null && lockTs > nowMs;
    vaultTotalUsd += eq;
    if (isLocked) vaultLockedUsd += eq;
    vaults.push({
      vaultAddress: String(v.vaultAddress ?? v.vault ?? 'unknown'),
      equityUsd: roundUsd(eq),
      locked: isLocked,
      lockedUntilIso: lockTs !== null && lockTs > 0 ? new Date(lockTs).toISOString() : null,
    });
  }

  // 5. Earn (Borrow / Lend)
  let earnSupplyUsd = 0;
  let earnDebtUsd = 0;
  const earnPositions = [];
  const earnUnpriced = [];
  const earnRoot = asObj(earnState);
  for (const entry of asArr(earnRoot.tokenToState)) {
    if (!Array.isArray(entry) || entry.length < 2) continue;
    const tokenId = Number.isSafeInteger(entry[0]) ? entry[0] : null;
    const st = asObj(entry[1]);
    const supplyQty = parseNonNeg(asObj(st.supply).value);
    const borrowQty = parseNonNeg(asObj(st.borrow).value);
    if (supplyQty <= 0 && borrowQty <= 0) continue;

    const sym = pricer.tokenSymbol(tokenId);
    const px = pricer.tokenUsdPrice(tokenId, sym);
    if (px !== null) {
      earnSupplyUsd += supplyQty * px;
      earnDebtUsd += borrowQty * px;
    } else {
      earnUnpriced.push(`Earn ${sym} (tokenId=${tokenId ?? 'n/a'})`);
    }
    earnPositions.push({
      tokenId,
      symbol: sym,
      supplyQty: roundQty(supplyQty),
      borrowQty: roundQty(borrowQty),
      supplyUsd: px !== null ? roundUsd(supplyQty * px) : null,
      borrowUsd: px !== null ? roundUsd(borrowQty * px) : null,
    });
  }

  // 6. HYPE Staking & 7-day Unbonding Queue
  const stRoot = asObj(stakingSummary);
  const delegatedHype = parseNonNeg(stRoot.delegated);
  const undelegatedHype = parseNonNeg(stRoot.undelegated);
  const pendingHype = parseNonNeg(stRoot.totalPendingWithdrawal);
  const pendingCount = Number.isSafeInteger(stRoot.nPendingWithdrawals)
    ? stRoot.nPendingWithdrawals
    : 0;
  const totalHypeStaked = delegatedHype + undelegatedHype + pendingHype;
  const hypeUsdPx = pricer.hypeUsdPrice();
  let stakingUsd = 0;
  const stakingUnpriced = [];
  if (totalHypeStaked > 0) {
    if (hypeUsdPx !== null) {
      stakingUsd = totalHypeStaked * hypeUsdPx;
    } else {
      stakingUnpriced.push('HYPE staking balance');
    }
  }

  // 7. Claimable Referral Rewards
  const refRoot = asObj(referralState);
  const rewardsUsd = parseNonNeg(refRoot.unclaimedRewards ?? refRoot.unclaimed);

  // Aggregate Totals & Conservation
  const vaultsAndEarnUsd = vaultTotalUsd + earnSupplyUsd;
  const grossAssetsUsd =
    liquidCashUsd +
    activeCollateralUsd +
    spot.spotNonUsdcUsd +
    vaultsAndEarnUsd +
    stakingUsd +
    rewardsUsd;
  const reconciledNetEquityUsd = grossAssetsUsd - earnDebtUsd - negativeEquityDeficitUsd;
  const liquidRatio = grossAssetsUsd > 0 ? liquidCashUsd / grossAssetsUsd : 0;

  // Naive tracker comparison:
  // Classic bug: blindly sums Spot USDC + Perps accountValue regardless of Unified Margin mode.
  const naiveSpotPerpsUsd = spot.spotUsdcTotal + perps.perpsAccountValueUsd;
  const naiveSumUsd =
    naiveSpotPerpsUsd +
    spot.spotNonUsdcUsd +
    vaultsAndEarnUsd +
    stakingUsd +
    rewardsUsd -
    earnDebtUsd;

  const doubleCountDeltaUsd =
    mode.kind === 'unified' ? naiveSumUsd - reconciledNetEquityUsd : 0;
  const doubleCountPct =
    mode.kind === 'unified' && reconciledNetEquityUsd > DUST_USD
      ? (doubleCountDeltaUsd / reconciledNetEquityUsd) * 100
      : 0;

  const unpricedItems = [
    ...spot.unpricedItems,
    ...perps.unpricedItems,
    ...earnUnpriced,
    ...stakingUnpriced,
  ];
  if (unpricedItems.length > 0) {
    partial = true;
    warnings.push(`Excluded ${unpricedItems.length} unpriced item(s): ${unpricedItems.join(', ')}.`);
  }
  if (perps.hasUnconfirmedNonUsdcUnifiedDex) {
    partial = true;
    warnings.push(
      'Active non-USDC collateral HIP-3 DEX detected under Unified Account; excluded from net equity pending protocol verification.'
    );
  }

  // Optional Sub-Accounts
  let subAccounts = null;
  let combinedNetEquityUsd = null;
  if (Array.isArray(subAccountsRaw)) {
    const items = subAccountsRaw.map((sub) =>
      reconcileSubAccount(sub, { dexCollateralTokens, pricer })
    );
    const included = items.filter((s) => s.includedInCombined);
    const subTotalUsd = included.reduce((sum, s) => sum + s.netEquityUsd, 0);
    const subPartial =
      items.some((s) => s.isPartial) || included.length !== items.length;
    if (subPartial) partial = true;
    subAccounts = {
      count: items.length,
      includedCount: included.length,
      totalUsd: roundUsd(subTotalUsd),
      isPartial: subPartial,
      scopeBoundaryNote:
        'Sub-accounts include Perps & Spot only. Vaults, Earn, Staking & Rewards remain Master-only.',
      items,
    };
    combinedNetEquityUsd = roundUsd(reconciledNetEquityUsd + subTotalUsd);
  }

  const officialPortfolioRef = extractOfficialPortfolioRef(portfolioRaw);

  const buckets = [
    { id: 'liquid', label: 'Liquid Cash (Withdrawable)', usd: roundUsd(liquidCashUsd) },
    { id: 'collateral', label: 'Active Collateral / Holds', usd: roundUsd(activeCollateralUsd) },
    { id: 'spot', label: 'Spot Assets (Non-USDC)', usd: roundUsd(spot.spotNonUsdcUsd) },
    { id: 'vaults_earn', label: 'Vaults & Earn Supply', usd: roundUsd(vaultsAndEarnUsd) },
    { id: 'staking', label: 'HYPE Staking (incl. 7d queue)', usd: roundUsd(stakingUsd) },
    { id: 'rewards', label: 'Claimable Referral Rewards', usd: roundUsd(rewardsUsd) },
  ].map((b) => ({
    ...b,
    ratioPct: grossAssetsUsd > 0 ? Math.round((b.usd / grossAssetsUsd) * 1000) / 10 : 0,
  }));

  return {
    version: CLI_VERSION,
    address,
    network,
    fetchedAt: new Date(nowMs).toISOString(),
    accountMode: mode,
    partial,
    reconciliation: {
      reconciledNetEquityUsd: roundUsd(reconciledNetEquityUsd),
      grossAssetsUsd: roundUsd(grossAssetsUsd),
      earnDebtUsd: roundUsd(earnDebtUsd),
      negativeEquityDeficitUsd: roundUsd(negativeEquityDeficitUsd),
      liquidCashUsd: roundUsd(liquidCashUsd),
      activeCollateralUsd: roundUsd(activeCollateralUsd),
      liquidRatioPct: Math.round(liquidRatio * 1000) / 10,
      naiveSumUsd: roundUsd(naiveSumUsd),
      doubleCountDeltaUsd: roundUsd(doubleCountDeltaUsd),
      doubleCountPct: Math.round(doubleCountPct * 100) / 100,
      doubleCountDetected: mode.kind === 'unified' && Math.abs(doubleCountDeltaUsd) > DUST_USD,
      spotUsdcTotalUsd: roundUsd(spot.spotUsdcTotal),
      spotUsdcAvailableUsd: roundUsd(spot.spotUsdcAvail),
      spotUsdcAvailableSource: spot.spotUsdcAvailSource,
      perpsAccountValueUsd: roundUsd(perps.perpsAccountValueUsd),
      perpsMarginUsedUsd: roundUsd(perps.perpsMarginUsedUsd),
      perpsUnrealizedPnlUsd: roundUsd(perps.perpsUpnlUsd),
      hip3IdleDexCollateralUsd: roundUsd(perps.idleDexCollateralUsd),
      officialPortfolioRef,
    },
    buckets,
    layers: {
      spot: {
        usdcTotal: roundQty(spot.spotUsdcTotal),
        usdcAvailable: roundQty(spot.spotUsdcAvail),
        usdcAvailableSource: spot.spotUsdcAvailSource,
        nonUsdcUsd: roundUsd(spot.spotNonUsdcUsd),
        balances: spot.balances,
      },
      perps: {
        openPositionsCount: perps.openPositionsCount,
        totalAccountValueUsd: roundUsd(perps.perpsAccountValueUsd),
        totalMarginUsedUsd: roundUsd(perps.perpsMarginUsedUsd),
        totalUnrealizedPnlUsd: roundUsd(perps.perpsUpnlUsd),
        idleDexCollateralUsd: roundUsd(perps.idleDexCollateralUsd),
        dexes: perps.dexSummaries,
      },
      vaults: {
        count: vaults.length,
        totalEquityUsd: roundUsd(vaultTotalUsd),
        lockedEquityUsd: roundUsd(vaultLockedUsd),
        items: vaults,
      },
      earn: {
        supplyUsd: roundUsd(earnSupplyUsd),
        debtUsd: roundUsd(earnDebtUsd),
        healthFactor: parseNum(earnRoot.healthFactor),
        positions: earnPositions,
      },
      staking: {
        totalHype: roundQty(totalHypeStaked),
        delegatedHype: roundQty(delegatedHype),
        undelegatedHype: roundQty(undelegatedHype),
        pendingUnbondingHype: roundQty(pendingHype),
        pendingUnbondingCount: pendingCount,
        hypeUsdPx,
        totalUsd: roundUsd(stakingUsd),
      },
      rewards: {
        unclaimedUsd: roundUsd(rewardsUsd),
        claimedUsd: roundUsd(parseNonNeg(refRoot.claimedRewards ?? refRoot.claimed)),
        cumVlmUsd: roundUsd(parseNonNeg(refRoot.cumVlm)),
      },
    },
    ...(subAccounts ? { subAccounts, combinedNetEquityUsd } : {}),
    warnings,
    watchOnlyUrl: buildWatchOnlyUrl(address, network),
  };
}

// ---------------------------------------------------------------------------
// Direct Hyperliquid /info Network Layer (Zero Backend)
// ---------------------------------------------------------------------------

async function postInfo(endpoint, payload, timeoutMs = 15000) {
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'user-agent': `Hypurrfolio-L1-Snapshot/${CLI_VERSION}`,
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status} on ${payload.type}`);
  }
  return response.json();
}

export async function fetchL1Snapshot(options) {
  const endpoint = options.testnet ? TESTNET_INFO_URL : MAINNET_INFO_URL;
  const user = options.address;
  const fetchWarnings = [];

  const safeCall = async (label, payload) => {
    try {
      const data = await postInfo(endpoint, payload);
      return { ok: true, data };
    } catch (err) {
      fetchWarnings.push(`${label} query failed: ${err.message}`);
      return { ok: false, data: null, error: err.message };
    }
  };

  const baseCalls = [
    safeCall('userAbstraction', { type: 'userAbstraction', user }),
    safeCall('spotClearinghouseState', { type: 'spotClearinghouseState', user }),
    safeCall('clearinghouseState(Main)', { type: 'clearinghouseState', user }),
    safeCall('borrowLendUserState', { type: 'borrowLendUserState', user }),
    safeCall('userVaultEquities', { type: 'userVaultEquities', user }),
    safeCall('delegatorSummary', { type: 'delegatorSummary', user }),
    safeCall('referral', { type: 'referral', user }),
    safeCall('spotMeta', { type: 'spotMeta' }),
    safeCall('allMids', { type: 'allMids' }),
  ];

  const extraCalls = [];
  if (options.reconcile) {
    extraCalls.push(safeCall('portfolio', { type: 'portfolio', user }));
  } else {
    extraCalls.push(Promise.resolve({ ok: true, data: null }));
  }
  if (options.hip3) {
    extraCalls.push(safeCall('perpDexs', { type: 'perpDexs' }));
    extraCalls.push(safeCall('allPerpMetas', { type: 'allPerpMetas' }));
  } else {
    extraCalls.push(Promise.resolve({ ok: true, data: null }));
    extraCalls.push(Promise.resolve({ ok: true, data: null }));
  }
  if (options.subs) {
    extraCalls.push(safeCall('subAccounts2', { type: 'subAccounts2', user }));
  } else {
    extraCalls.push(Promise.resolve({ ok: true, data: null }));
  }

  const [
    abstractionRes,
    spotRes,
    mainPerpRes,
    earnRes,
    vaultsRes,
    stakingRes,
    referralRes,
    spotMetaRes,
    allMidsRes,
  ] = await Promise.all(baseCalls);

  const [portfolioRes, perpDexsRes, allPerpMetasRes, subAccountsRes] =
    await Promise.all(extraCalls);

  const perpsByDex = {};
  if (mainPerpRes.ok && mainPerpRes.data) {
    perpsByDex[''] = mainPerpRes.data;
  }

  let dexCollateralTokens = { '': 0 };
  if (options.hip3 && perpDexsRes.ok && allPerpMetasRes.ok) {
    const discovery = discoverActiveHip3Dexes(perpDexsRes.data, allPerpMetasRes.data);
    dexCollateralTokens = discovery.dexCollateralTokens;
    if (!discovery.complete) {
      fetchWarnings.push('HIP-3 DEX metadata list was incomplete; some DEX collateral mappings may be missing.');
    }
    if (discovery.activeHip3Dexes.length > 0) {
      const hip3Results = await Promise.all(
        discovery.activeHip3Dexes.map(async (dexName) => {
          const res = await safeCall(`clearinghouseState(${dexName})`, {
            type: 'clearinghouseState',
            user,
            dex: dexName,
          });
          return [dexName, res];
        })
      );
      for (const [dexName, res] of hip3Results) {
        if (res.ok && res.data) {
          perpsByDex[dexName] = res.data;
        }
      }
    }
  }

  const report = reconcileAccount({
    address: user,
    network: options.testnet ? 'testnet' : 'mainnet',
    abstractionStatus: abstractionRes.ok ? 'ok' : 'error',
    userAbstraction: abstractionRes.data,
    spotState: spotRes.data,
    perpsByDex,
    dexCollateralTokens,
    earnState: earnRes.data,
    vaultEquities: vaultsRes.data,
    stakingSummary: stakingRes.data,
    referralState: referralRes.data,
    portfolioRaw: portfolioRes.data,
    subAccountsRaw: subAccountsRes.ok && Array.isArray(subAccountsRes.data) ? subAccountsRes.data : null,
    spotMeta: spotMetaRes.data,
    allMids: allMidsRes.data,
    fetchWarnings,
  });

  if (options.raw) {
    report.raw = {
      userAbstraction: abstractionRes.data,
      spotClearinghouseState: spotRes.data,
      perpsByDex,
      borrowLendUserState: earnRes.data,
      userVaultEquities: vaultsRes.data,
      delegatorSummary: stakingRes.data,
      referral: referralRes.data,
      portfolio: portfolioRes.data,
      subAccounts2: subAccountsRes.data,
    };
  }

  return report;
}

// ---------------------------------------------------------------------------
// Human-Readable Formatter
// ---------------------------------------------------------------------------

function fmtUsd(n) {
  if (n === null || n === undefined || !Number.isFinite(n)) return 'n/a';
  const sign = n < 0 ? '-' : '';
  return `${sign}$${Math.abs(n).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function fmtSignedUsd(n) {
  if (n === null || n === undefined || !Number.isFinite(n)) return 'n/a';
  const sign = n > 0 ? '+' : n < 0 ? '-' : '';
  return `${sign}$${Math.abs(n).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function padRight(str, len) {
  const s = String(str);
  return s.length >= len ? s : s + ' '.repeat(len - s.length);
}

function padLeft(str, len) {
  const s = String(str);
  return s.length >= len ? s : ' '.repeat(len - s.length) + s;
}

export function formatReportText(report, { reconcile = false } = {}) {
  const r = report.reconciliation;
  const lines = [];

  lines.push('========================================================================');
  lines.push(`Hypurrfolio L1 Snapshot & Reconciliation (v${report.version}) · ${report.network.toUpperCase()}`);
  lines.push('========================================================================');
  lines.push(`Address:       ${report.address}`);
  lines.push(`Account Mode:  ${report.accountMode.label}`);
  lines.push(`Fetched At:    ${report.fetchedAt}${report.partial ? '  [PARTIAL - see warnings]' : ''}`);
  lines.push('');

  lines.push(reconcile ? '[Reconciliation Audit]' : '[Portfolio Summary]');
  lines.push(`  Reconciled Net Equity:   ${padLeft(fmtUsd(r.reconciledNetEquityUsd), 16)}   (6-layer zero-double-count total)`);
  lines.push(`  Liquid / Withdrawable:   ${padLeft(fmtUsd(r.liquidCashUsd), 16)}   (${r.liquidRatioPct.toFixed(1)}% of gross assets)`);
  lines.push(`  Active Collateral/Holds: ${padLeft(fmtUsd(r.activeCollateralUsd), 16)}   (Perps margin + Spot holds)`);
  if (r.earnDebtUsd > DUST_USD) {
    lines.push(`  Earn Borrow Debt:        ${padLeft(fmtUsd(-r.earnDebtUsd), 16)}   (deducted from net equity)`);
  }
  if (r.negativeEquityDeficitUsd > DUST_USD) {
    lines.push(`  Negative Equity Deficit: ${padLeft(fmtUsd(-r.negativeEquityDeficitUsd), 16)}   (deducted from net equity)`);
  }

  if (reconcile) {
    lines.push('');
    lines.push('  --- Double-Count Check (Unified Margin Audit) ---');
    lines.push(`  Naive Sum (Spot+Perps):  ${padLeft(fmtUsd(r.naiveSumUsd), 16)}`);
    if (r.doubleCountDetected) {
      const pctSign = r.doubleCountPct >= 0 ? '+' : '-';
      const pctLabel = r.doubleCountDeltaUsd >= 0 ? 'OVERSTATED' : 'UNDERSTATED';
      lines.push(
        `  Double-Count Delta:      ${padLeft(fmtSignedUsd(r.doubleCountDeltaUsd), 16)}   [${pctLabel} BY ${pctSign}${Math.abs(r.doubleCountPct).toFixed(2)}% in naive trackers]`
      );
      lines.push(
        `  Why: Unified Account shares Spot USDC (${fmtUsd(r.spotUsdcTotalUsd)}) as Perps collateral (uPnL already reflected).`
      );
    } else if (report.accountMode.kind === 'unified') {
      lines.push(
        `  Double-Count Delta:      ${padLeft('$0.00', 16)}   (Unified mode: no active Perps AV overlap at snapshot time)`
      );
    } else if (report.accountMode.kind === 'standard') {
      lines.push(`  Double-Count Delta:      ${padLeft('$0.00', 16)}   (Standard mode: Spot & Perps pools are separate)`);
    } else {
      lines.push(`  Double-Count Delta:      ${padLeft('n/a', 16)}   (Fail-closed: mode is ${report.accountMode.kind})`);
    }
    if (r.officialPortfolioRef) {
      lines.push(
        `  Official portfolio(day): ${padLeft(fmtUsd(r.officialPortfolioRef.accountValueUsd), 16)}   (at ${r.officialPortfolioRef.timestampIso}; already includes Vaults)`
      );
    }
  }

  lines.push('');
  lines.push('[6-Layer Capital Breakdown]');
  for (const b of report.buckets) {
    lines.push(
      `  ${padRight(b.label, 30)} ${padLeft(fmtUsd(b.usd), 15)}   (${padLeft(b.ratioPct.toFixed(1) + '%', 6)})`
    );
  }

  lines.push('');
  lines.push('[Perps & HIP-3 Multi-DEX]');
  for (const d of report.layers.perps.dexes) {
    const idleTag = d.isIdleCollateral ? ' [IDLE DEX COLLATERAL]' : '';
    const exclTag = d.exclusionReason ? ` [EXCLUDED: ${d.exclusionReason}]` : '';
    lines.push(
      `  DEX ${padRight(d.label, 10)} (${padRight(d.collateralSymbol, 5)}) | AV: ${padLeft(fmtUsd(d.accountValueUsd), 13)} | Margin: ${padLeft(fmtUsd(d.marginUsedUsd), 12)} | uPnL: ${padLeft(fmtSignedUsd(d.unrealizedPnlUsd), 12)} | Pos: ${d.openPositionsCount}${idleTag}${exclTag}`
    );
    for (const p of d.positions) {
      lines.push(
        `      - ${padRight(p.coin, 14)} size ${padLeft(p.size, 12)} | entry ${p.entryPx ?? 'n/a'} | uPnL ${fmtSignedUsd(p.unrealizedPnl)}`
      );
    }
  }

  if (report.layers.spot.balances.length > 0) {
    lines.push('');
    lines.push(`[Spot Balances (${report.layers.spot.balances.length})]`);
    for (const b of report.layers.spot.balances.slice(0, 12)) {
      lines.push(
        `  - ${padRight(b.coin, 10)} total ${padLeft(b.total, 14)} | avail ${padLeft(b.available, 14)} (${b.availableSource}) | value ${padLeft(fmtUsd(b.usdValue), 13)}`
      );
    }
    if (report.layers.spot.balances.length > 12) {
      lines.push(`  ... and ${report.layers.spot.balances.length - 12} more token(s) (use --json for full list)`);
    }
  }

  if (report.layers.vaults.count > 0 || report.layers.earn.positions.length > 0) {
    lines.push('');
    lines.push('[Vaults (HLP) & Earn]');
    for (const v of report.layers.vaults.items) {
      const status = v.locked ? `LOCKED until ${v.lockedUntilIso}` : 'UNLOCKED';
      lines.push(`  - Vault ${v.vaultAddress}: ${fmtUsd(v.equityUsd)} (${status})`);
    }
    for (const e of report.layers.earn.positions) {
      lines.push(
        `  - Earn ${e.symbol}: supply ${e.supplyQty} (${fmtUsd(e.supplyUsd)}) | borrow ${e.borrowQty} (${fmtUsd(e.borrowUsd)})`
      );
    }
  }

  if (report.layers.staking.totalHype > 0 || report.layers.rewards.unclaimedUsd > 0) {
    lines.push('');
    lines.push('[HYPE Staking & Referral Rewards]');
    if (report.layers.staking.totalHype > 0) {
      const s = report.layers.staking;
      lines.push(
        `  - HYPE Staking: ${s.totalHype} HYPE (${fmtUsd(s.totalUsd)} @ ${fmtUsd(s.hypeUsdPx)}/HYPE) | delegated ${s.delegatedHype} | 7d unbonding ${s.pendingUnbondingHype} (${s.pendingUnbondingCount}) | ready ${s.undelegatedHype}`
      );
    }
    if (report.layers.rewards.unclaimedUsd > 0 || report.layers.rewards.claimedUsd > 0) {
      const rw = report.layers.rewards;
      lines.push(
        `  - Referral Rewards: unclaimed ${fmtUsd(rw.unclaimedUsd)} | claimed ${fmtUsd(rw.claimedUsd)}`
      );
    }
  }

  if (report.subAccounts) {
    lines.push('');
    lines.push(`[Sub-Accounts (${report.subAccounts.count}) — Perps & Spot Only]`);
    for (const sub of report.subAccounts.items) {
      lines.push(
        `  - ${padRight(sub.name, 16)} ${sub.subAccountUser} | mode: ${padRight(sub.rawAbstraction, 14)} | net: ${padLeft(fmtUsd(sub.netEquityUsd), 13)} | pos: ${sub.openPositionsCount}`
      );
    }
    lines.push(`  Combined Net Equity (Master + ${report.subAccounts.includedCount} sub-accounts): ${fmtUsd(report.combinedNetEquityUsd)}`);
  }

  if (report.warnings.length > 0) {
    lines.push('');
    lines.push('[Warnings]');
    for (const w of report.warnings) {
      lines.push(`  ! ${w}`);
    }
  }

  lines.push('');
  lines.push(`Inspect interactively (read-only, zero wallet): ${report.watchOnlyUrl}`);
  return lines.join('\n');
}

// ---------------------------------------------------------------------------
// CLI Entrypoint
// ---------------------------------------------------------------------------

async function main() {
  const opts = parseCliArgs(process.argv.slice(2));

  if (opts.help) {
    console.log(USAGE);
    process.exit(0);
  }

  if (opts.unknownFlags.length > 0) {
    console.error(`Unknown option(s): ${opts.unknownFlags.join(', ')}\n\n${USAGE}`);
    process.exit(1);
  }

  if (!opts.address) {
    console.error(`Invalid or missing 0x address / Explorer URL.\n\n${USAGE}`);
    process.exit(1);
  }

  try {
    const report = await fetchL1Snapshot(opts);
    if (opts.json) {
      console.log(JSON.stringify(report, null, 2));
    } else {
      console.log(formatReportText(report, { reconcile: opts.reconcile }));
    }
  } catch (error) {
    console.error(`Fatal error: ${error.message}`);
    process.exit(1);
  }
}

const isDirectRun =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isDirectRun) {
  main();
}
