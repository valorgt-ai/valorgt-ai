import assert from "node:assert/strict";
import { consolidateSamples } from "./consolidate.ts";

const NOW = Date.UTC(2026, 11, 23, 19, 0, 0);
const XAUT_OPTS = { minSources: 2, maxSpreadRatio: 0.02, minValue: 500, maxValue: 50000, maxAgeMs: 15 * 60 * 1000, nowMs: NOW };
const FX_OPTS = { minSources: 2, maxSpreadRatio: 0.02, minValue: 5.0, maxValue: 15.0, maxAgeMs: 36 * 60 * 60 * 1000, nowMs: NOW };

const results = [];
function test(name, fn) {
  fn();
  results.push({ name, pass: true });
}

// 1. XAUt: una sola fuente valida -> DEBE RECHAZAR (quorum < 2)
test("xaut_single_source_rejected", () => {
  const res = consolidateSamples(
    [{ source: "coingecko", providerGroup: "coingecko", value: 3590.0, observedAtMs: NOW - 30_000 }],
    XAUT_OPTS,
  );
  assert.equal(res.ok, false);
  assert.equal(res.code, "INSUFFICIENT_SOURCES");
  assert.equal(res.sourceCount, 1);
});

// 2. FX GTQ/USD: una sola fuente valida -> DEBE RECHAZAR (quorum < 2)
test("fx_single_source_rejected", () => {
  const res = consolidateSamples(
    [{ source: "fxratesapi", providerGroup: "fxratesapi", value: 7.66, observedAtMs: NOW - 60_000 }],
    FX_OPTS,
  );
  assert.equal(res.ok, false);
  assert.equal(res.code, "INSUFFICIENT_SOURCES");
  assert.equal(res.sourceCount, 1);
});

// 3. Dos muestras del MISMO proveedor (no independientes) -> DEBE RECHAZAR
test("fx_duplicate_provider_group_rejected", () => {
  const res = consolidateSamples(
    [
      { source: "open_er_api", providerGroup: "exchangerate_api_group", value: 7.66, observedAtMs: NOW - 60_000 },
      { source: "exchangerate_api_v4", providerGroup: "exchangerate_api_group", value: 7.66, observedAtMs: NOW - 60_000 },
    ],
    FX_OPTS,
  );
  assert.equal(res.ok, false);
  assert.equal(res.code, "INSUFFICIENT_SOURCES");
  assert.equal(res.sourceCount, 1);
});

// 4. Dos fuentes independientes pero UNA vencida (no reciente) -> DEBE RECHAZAR
test("xaut_one_stale_leaves_single_source_rejected", () => {
  const res = consolidateSamples(
    [
      { source: "coingecko", providerGroup: "coingecko", value: 3590.0, observedAtMs: NOW - 30_000 },
      { source: "bitfinex", providerGroup: "bitfinex", value: 3592.0, observedAtMs: NOW - 25 * 60 * 1000 },
    ],
    XAUT_OPTS,
  );
  assert.equal(res.ok, false);
  assert.equal(res.code, "INSUFFICIENT_SOURCES");
  assert.equal(res.sourceCount, 1);
  assert.ok(res.rejected.some((r) => r.startsWith("bitfinex:stale")));
});

// 5. XAUt: dos fuentes independientes recientes pero DISCORDANTES (>2%) -> DEBE RECHAZAR
test("xaut_discordant_quotes_rejected", () => {
  const res = consolidateSamples(
    [
      { source: "coingecko", providerGroup: "coingecko", value: 3500.0, observedAtMs: NOW - 20_000 },
      { source: "okx", providerGroup: "okx", value: 3750.0, observedAtMs: NOW - 15_000 },
    ],
    XAUT_OPTS,
  );
  assert.equal(res.ok, false);
  assert.equal(res.code, "DISCORDANT_QUOTES");
});

// 6. FX GTQ/USD: dos fuentes independientes recientes pero DISCORDANTES (>2%) -> DEBE RECHAZAR
test("fx_discordant_quotes_rejected", () => {
  const res = consolidateSamples(
    [
      { source: "fxratesapi", providerGroup: "fxratesapi", value: 7.65, observedAtMs: NOW - 20_000 },
      { source: "floatrates", providerGroup: "floatrates", value: 8.10, observedAtMs: NOW - 60_000 },
    ],
    FX_OPTS,
  );
  assert.equal(res.ok, false);
  assert.equal(res.code, "DISCORDANT_QUOTES");
});

// 7. XAUt: tres fuentes independientes, validas, recientes y concordantes -> ACEPTA mediana
test("xaut_concordant_quorum_accepted", () => {
  const res = consolidateSamples(
    [
      { source: "coingecko", providerGroup: "coingecko", value: 3590.9, observedAtMs: NOW - 30_000 },
      { source: "okx", providerGroup: "okx", value: 3594.7, observedAtMs: NOW - 10_000 },
      { source: "kucoin", providerGroup: "kucoin", value: 3596.41, observedAtMs: NOW - 45_000 },
    ],
    XAUT_OPTS,
  );
  assert.equal(res.ok, true);
  assert.equal(res.code, "OK");
  assert.equal(res.sourceCount, 3);
  assert.equal(res.value, 3594.7);
  assert.equal(res.sources, "coingecko+okx+kucoin");
});

// 8. FX GTQ/USD: tres fuentes independientes, validas, recientes y concordantes -> ACEPTA mediana
test("fx_concordant_quorum_accepted", () => {
  const res = consolidateSamples(
    [
      { source: "fxratesapi", providerGroup: "fxratesapi", value: 7.658, observedAtMs: NOW - 60_000 },
      { source: "floatrates", providerGroup: "floatrates", value: 7.6555, observedAtMs: NOW - 2 * 3600 * 1000 },
      { source: "open_er_api", providerGroup: "exchangerate_api_group", value: 7.66, observedAtMs: NOW - 12 * 3600 * 1000 },
    ],
    FX_OPTS,
  );
  assert.equal(res.ok, true);
  assert.equal(res.code, "OK");
  assert.equal(res.sourceCount, 3);
  assert.equal(res.value, 7.658);
  assert.equal(res.sources, "floatrates+fxratesapi+open_er_api");
});

console.log(JSON.stringify({ allPass: true, total: results.length, results }, null, 2));
