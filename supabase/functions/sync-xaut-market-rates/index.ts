import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
  "Content-Type": "application/json",
};

interface QuoteSample {
  source: string;
  value: number;
}

async function fetchJsonWithTimeout(url: string, timeoutMs = 6000): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: "GET",
      headers: {
        "Accept": "application/json",
        "User-Agent": "ValorGT-Verified-Rate-Oracle/1.0",
      },
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

async function fetchXautUsdQuotes(): Promise<{ samples: QuoteSample[]; errors: string[] }> {
  const errors: string[] = [];
  const tasks: Array<Promise<QuoteSample | null>> = [
    (async () => {
      try {
        const data = (await fetchJsonWithTimeout(
          "https://api.coingecko.com/api/v3/simple/price?ids=tether-gold&vs_currencies=usd",
        )) as Record<string, { usd?: number }>;
        const val = Number(data?.["tether-gold"]?.usd);
        if (Number.isFinite(val) && val >= 500 && val <= 50000) {
          return { source: "coingecko", value: val };
        }
        errors.push(`coingecko:out_of_range(${val})`);
      } catch (err) {
        errors.push(`coingecko:${err instanceof Error ? err.message : String(err)}`);
      }
      return null;
    })(),
    (async () => {
      try {
        const data = (await fetchJsonWithTimeout(
          "https://www.okx.com/api/v5/market/ticker?instId=XAUT-USDT",
        )) as { data?: Array<{ last?: string }> };
        const val = Number(data?.data?.[0]?.last);
        if (Number.isFinite(val) && val >= 500 && val <= 50000) {
          return { source: "okx", value: val };
        }
        errors.push(`okx:out_of_range(${val})`);
      } catch (err) {
        errors.push(`okx:${err instanceof Error ? err.message : String(err)}`);
      }
      return null;
    })(),
    (async () => {
      try {
        const data = (await fetchJsonWithTimeout(
          "https://api-pub.bitfinex.com/v2/ticker/tXAUT:USD",
        )) as number[];
        const val = Array.isArray(data) ? Number(data[6]) : NaN;
        if (Number.isFinite(val) && val >= 500 && val <= 50000) {
          return { source: "bitfinex", value: val };
        }
        errors.push(`bitfinex:out_of_range(${val})`);
      } catch (err) {
        errors.push(`bitfinex:${err instanceof Error ? err.message : String(err)}`);
      }
      return null;
    })(),
  ];

  const settled = await Promise.all(tasks);
  return {
    samples: settled.filter((s): s is QuoteSample => s !== null),
    errors,
  };
}

async function fetchUsdGtqQuotes(): Promise<{ samples: QuoteSample[]; errors: string[] }> {
  const errors: string[] = [];
  const tasks: Array<Promise<QuoteSample | null>> = [
    (async () => {
      try {
        const data = (await fetchJsonWithTimeout(
          "https://open.er-api.com/v6/latest/USD",
        )) as { result?: string; rates?: Record<string, number> };
        const val = Number(data?.rates?.GTQ);
        if (Number.isFinite(val) && val >= 5.0 && val <= 15.0) {
          return { source: "open_er_api", value: val };
        }
        errors.push(`open_er_api:out_of_range(${val})`);
      } catch (err) {
        errors.push(`open_er_api:${err instanceof Error ? err.message : String(err)}`);
      }
      return null;
    })(),
    (async () => {
      try {
        const data = (await fetchJsonWithTimeout(
          "https://api.exchangerate-api.com/v4/latest/USD",
        )) as { rates?: Record<string, number> };
        const val = Number(data?.rates?.GTQ);
        if (Number.isFinite(val) && val >= 5.0 && val <= 15.0) {
          return { source: "exchangerate_api", value: val };
        }
        errors.push(`exchangerate_api:out_of_range(${val})`);
      } catch (err) {
        errors.push(`exchangerate_api:${err instanceof Error ? err.message : String(err)}`);
      }
      return null;
    })(),
    (async () => {
      try {
        const data = (await fetchJsonWithTimeout(
          "https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json",
        )) as { usd?: Record<string, number> };
        const val = Number(data?.usd?.gtq);
        if (Number.isFinite(val) && val >= 5.0 && val <= 15.0) {
          return { source: "fawaz_currency_api", value: val };
        }
        errors.push(`fawaz_currency_api:out_of_range(${val})`);
      } catch (err) {
        errors.push(`fawaz_currency_api:${err instanceof Error ? err.message : String(err)}`);
      }
      return null;
    })(),
  ];

  const settled = await Promise.all(tasks);
  return {
    samples: settled.filter((s): s is QuoteSample => s !== null),
    errors,
  };
}

function consolidateSamples(samples: QuoteSample[], maxSpreadRatio = 0.03): {
  ok: boolean;
  value?: number;
  sources?: string;
  reason?: string;
} {
  if (samples.length === 0) {
    return { ok: false, reason: "Ninguna fuente verificada respondio con un valor valido." };
  }
  const sorted = [...samples].sort((a, b) => a.value - b.value);
  const mid = Math.floor(sorted.length / 2);
  const median =
    sorted.length % 2 === 1
      ? sorted[mid].value
      : (sorted[mid - 1].value + sorted[mid].value) / 2;

  if (sorted.length >= 2) {
    const spread = (sorted[sorted.length - 1].value - sorted[0].value) / median;
    if (spread > maxSpreadRatio) {
      return {
        ok: false,
        reason: `Divergencia anomala (${(spread * 100).toFixed(2)}%) entre fuentes: ${sorted.map((s) => `${s.source}=${s.value}`).join(", ")}`,
      };
    }
  }

  return {
    ok: true,
    value: median,
    sources: samples.map((s) => s.source).join("+"),
  };
}

async function callServiceRpc(
  supabaseUrl: string,
  serviceKey: string,
  rpcName: string,
  payload: Record<string, unknown>,
) {
  const res = await fetch(`${supabaseUrl}/rest/v1/rpc/${rpcName}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "apikey": serviceKey,
      "Authorization": `Bearer ${serviceKey}`,
    },
    body: JSON.stringify(payload),
  });
  const text = await res.text();
  if (!res.ok) {
    throw new Error(`RPC ${rpcName} failed (${res.status}): ${text}`);
  }
  return text ? JSON.parse(text) : null;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: CORS_HEADERS });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

  if (!supabaseUrl || !serviceKey) {
    return new Response(
      JSON.stringify({ ok: false, error: "Configuracion interna de Supabase incompleta." }),
      { status: 500, headers: CORS_HEADERS },
    );
  }

  try {
    // Check current cached row to avoid spamming upstream APIs (< 60s old)
    const currentRes = await fetch(
      `${supabaseUrl}/rest/v1/wallet_market_rates?id=eq.xaut_gtq&select=*`,
      {
        headers: {
          "apikey": serviceKey,
          "Authorization": `Bearer ${serviceKey}`,
        },
      },
    );
    const currentRows = currentRes.ok ? await currentRes.json() : [];
    const currentRow = Array.isArray(currentRows) ? currentRows[0] : null;
    const url = new URL(req.url);
    const force = url.searchParams.get("force") === "1";

    if (
      !force &&
      currentRow &&
      currentRow.is_active === true &&
      currentRow.is_live_verified === true &&
      currentRow.fetched_at &&
      currentRow.expires_at
    ) {
      const ageMs = Date.now() - new Date(currentRow.fetched_at).getTime();
      const expiresMs = new Date(currentRow.expires_at).getTime();
      if (ageMs >= 0 && ageMs < 60_000 && expiresMs > Date.now()) {
        return new Response(
          JSON.stringify({
            ok: true,
            cached: true,
            rate: currentRow,
          }),
          { status: 200, headers: CORS_HEADERS },
        );
      }
    }

    const [xautResult, fxResult] = await Promise.all([
      fetchXautUsdQuotes(),
      fetchUsdGtqQuotes(),
    ]);

    const xautConsolidated = consolidateSamples(xautResult.samples, 0.03);
    const fxConsolidated = consolidateSamples(fxResult.samples, 0.03);

    if (!xautConsolidated.ok || !fxConsolidated.ok) {
      const errMsg = [
        !xautConsolidated.ok ? `XAUt/USD: ${xautConsolidated.reason} [${xautResult.errors.join("; ")}]` : null,
        !fxConsolidated.ok ? `USD/GTQ: ${fxConsolidated.reason} [${fxResult.errors.join("; ")}]` : null,
      ]
        .filter(Boolean)
        .join(" | ");

      await callServiceRpc(supabaseUrl, serviceKey, "record_xaut_market_rate_sync_error", {
        p_error: errMsg,
      }).catch(() => {});

      return new Response(
        JSON.stringify({
          ok: false,
          error: errMsg,
          withdrawals_blocked_on_expiry: true,
        }),
        { status: 503, headers: CORS_HEADERS },
      );
    }

    const updatedRate = await callServiceRpc(
      supabaseUrl,
      serviceKey,
      "record_verified_xaut_market_rates",
      {
        p_xaut_price_usd: Number(xautConsolidated.value!.toFixed(2)),
        p_exchange_rate_gtq: Number(fxConsolidated.value!.toFixed(4)),
        p_xaut_source: xautConsolidated.sources,
        p_fx_source: fxConsolidated.sources,
        p_max_age_seconds: 900,
      },
    );

    return new Response(
      JSON.stringify({
        ok: true,
        cached: false,
        rate: updatedRate,
        samples: {
          xaut: xautResult.samples,
          fx: fxResult.samples,
        },
      }),
      { status: 200, headers: CORS_HEADERS },
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    await callServiceRpc(supabaseUrl, serviceKey, "record_xaut_market_rate_sync_error", {
      p_error: msg,
    }).catch(() => {});
    return new Response(
      JSON.stringify({ ok: false, error: msg }),
      { status: 500, headers: CORS_HEADERS },
    );
  }
});
