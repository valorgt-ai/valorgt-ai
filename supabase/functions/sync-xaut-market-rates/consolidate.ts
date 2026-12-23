export interface QuoteSample {
  source: string;
  providerGroup?: string;
  value: number;
  observedAtMs: number;
}

export interface ConsolidateOptions {
  minSources?: number;
  maxSpreadRatio?: number;
  minValue: number;
  maxValue: number;
  maxAgeMs: number;
  maxFutureSkewMs?: number;
  nowMs?: number;
}

export interface ConsolidateResult {
  ok: boolean;
  code: "OK" | "INSUFFICIENT_SOURCES" | "DISCORDANT_QUOTES";
  value?: number;
  sources?: string;
  sourceCount: number;
  spread?: number;
  rejected: string[];
  reason?: string;
}

/**
 * Consolida cotizaciones exigiendo al menos 2 fuentes independientes,
 * validas (dentro de rango), recientes (dentro de maxAgeMs) y concordantes
 * (dispersion relativa <= maxSpreadRatio).
 * Si responde 0 o 1 fuente, o si las cotizaciones no concuerdan, falla cerrado (ok: false).
 */
export function consolidateSamples(
  samples: QuoteSample[],
  options: ConsolidateOptions,
): ConsolidateResult {
  const minSources = Math.max(2, Math.floor(options.minSources ?? 2));
  const maxSpreadRatio = options.maxSpreadRatio ?? 0.02;
  const maxFutureSkewMs = options.maxFutureSkewMs ?? 300_000;
  const nowMs = options.nowMs ?? Date.now();

  const rejected: string[] = [];
  const seenProviders = new Set<string>();
  const valid: QuoteSample[] = [];

  for (const sample of samples || []) {
    const src = String(sample?.source ?? "").trim().toLowerCase();
    const providerKey = String(sample?.providerGroup ?? src).trim().toLowerCase();

    if (!src || !providerKey) {
      rejected.push("empty_source");
      continue;
    }

    const val = Number(sample?.value);
    if (!Number.isFinite(val) || val < options.minValue || val > options.maxValue) {
      rejected.push(`${src}:out_of_range(${sample?.value})`);
      continue;
    }

    const obsMs = Number(sample?.observedAtMs);
    if (!Number.isFinite(obsMs) || obsMs <= 0) {
      rejected.push(`${src}:missing_timestamp`);
      continue;
    }

    const ageMs = nowMs - obsMs;
    if (ageMs > options.maxAgeMs) {
      rejected.push(`${src}:stale(${Math.round(ageMs / 1000)}s)`);
      continue;
    }

    if (obsMs > nowMs + maxFutureSkewMs) {
      rejected.push(`${src}:future_timestamp`);
      continue;
    }

    if (seenProviders.has(providerKey)) {
      rejected.push(`${src}:duplicate_provider(${providerKey})`);
      continue;
    }

    seenProviders.add(providerKey);
    valid.push({
      source: src,
      providerGroup: providerKey,
      value: val,
      observedAtMs: obsMs,
    });
  }

  if (valid.length < minSources) {
    return {
      ok: false,
      code: "INSUFFICIENT_SOURCES",
      sourceCount: valid.length,
      rejected,
      reason: `Quorum insuficiente (${valid.length}/${minSources} fuentes independientes, validas y recientes).`,
    };
  }

  const sorted = [...valid].sort((a, b) => a.value - b.value);
  const mid = Math.floor(sorted.length / 2);
  const median =
    sorted.length % 2 === 1
      ? sorted[mid].value
      : (sorted[mid - 1].value + sorted[mid].value) / 2;

  const spread = (sorted[sorted.length - 1].value - sorted[0].value) / median;
  if (spread > maxSpreadRatio) {
    return {
      ok: false,
      code: "DISCORDANT_QUOTES",
      sourceCount: valid.length,
      spread,
      rejected,
      reason: `Cotizaciones discordantes (${(spread * 100).toFixed(2)}% > ${(maxSpreadRatio * 100).toFixed(2)}%): ${sorted.map((s) => `${s.source}=${s.value}`).join(", ")}`,
    };
  }

  return {
    ok: true,
    code: "OK",
    value: median,
    sources: sorted.map((s) => s.source).join("+"),
    sourceCount: valid.length,
    spread,
    rejected,
  };
}
