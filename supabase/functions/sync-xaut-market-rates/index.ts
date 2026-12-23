import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { consolidateSamples, type QuoteSample } from "./consolidate.ts";

const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
  "Content-Type": "application/json",
};

const XAUT_MAX_AGE_MS = 15 * 60 * 1000; // 15 min para cotizacion spot XAUt/USD
const FX_MAX_AGE_MS = 36 * 60 * 60 * 1000; // 36 h para feeds FX diarios/intradia USD/GTQ
const MAX_SPREAD_RATIO = 0.02; // 2% de tolerancia maxima entre fuentes independientes

async function fetchJsonWithTimeout(url: string, timeoutMs = 6000): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: "GET",
      headers: {
        "Accept": "application/json",
        "User-Agent": "ValorGT-Verified-Rate-Oracle/2.0",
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
          "https://api.coingecko.com/api/v3/simple/price?ids=tether-gold&vs_currencies=usd&include_last_updated_at=true",
        )) as Record<string, { usd?: number; last_updated_at?: number }>;
        const val = Number(data?.["tether-gold"]?.usd);
        const obsMs = Number(data?.["tether-gold"]?.last_updated_at) * 1000;
        if (Number.isFinite(val) && Number.isFinite(obsMs) && obsMs > 0) {
          return { source: "coingecko", providerGroup: "coingecko", value: val, observedAtMs: obsMs };
        }
        errors.push(`coingecko:invalid(${val},${obsMs})`);
      } catch (err) {
        errors.push(`coingecko:${err instanceof Error ? err.message : String(err)}`);
      }
      return null;
    })(),
    (async () => {
      try {
        const data = (await fetchJsonWithTimeout(
          "https://www.okx.com/api/v5/market/ticker?instId=XAUT-USDT",
        )) as { data?: Array<{ last?: string; ts?: string }> };
        const val = Number(data?.data?.[0]?.last);
        const obsMs = Number(data?.data?.[0]?.ts);
        if (Number.isFinite(val) && Number.isFinite(obsMs) && obsMs > 0) {
          return { source: "okx", providerGroup: "okx", value: val, observedAtMs: obsMs };
        }
        errors.push(`okx:invalid(${val},${obsMs})`);
      } catch (err) {
        errors.push(`okx:${err instanceof Error ? err.message : String(err)}`);
      }
      return null;
    })(),
    (async () => {
      try {
        const data = (await fetchJsonWithTimeout(
          "https://api.kucoin.com/api/v1/market/orderbook/level1?symbol=XAUT-USDT",
        )) as { data?: { price?: string; time?: number } };
        const val = Number(data?.data?.price);
        const obsMs = Number(data?.data?.time);
        if (Number.isFinite(val) && Number.isFinite(obsMs) && obsMs > 0) {
          return { source: "kucoin", providerGroup: "kucoin", value: val, observedAtMs: obsMs };
        }
        errors.push(`kucoin:invalid(${val},${obsMs})`);
      } catch (err) {
        errors.push(`kucoin:${err instanceof Error ? err.message : String(err)}`);
      }
      return null;
    })(),
    (async () => {
      try {
        const data = (await fetchJsonWithTimeout(
          "https://api-pub.bitfinex.com/v2/trades/tXAUT:USD/hist?limit=1",
        )) as Array<[number, number, number, number]>;
        const trade = Array.isArray(data) ? data[0] : null;
        const obsMs = Array.isArray(trade) ? Number(trade[1]) : NaN;
        const val = Array.isArray(trade) ? Number(trade[3]) : NaN;
        if (Number.isFinite(val) && Number.isFinite(obsMs) && obsMs > 0) {
          return { source: "bitfinex", providerGroup: "bitfinex", value: val, observedAtMs: obsMs };
        }
        errors.push(`bitfinex:invalid(${val},${obsMs})`);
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
          "https://api.fxratesapi.com/latest?base=USD&currencies=GTQ",
        )) as { timestamp?: number; date?: string; rates?: Record<string, number> };
        const val = Number(data?.rates?.GTQ);
        const obsMs = Number.isFinite(Number(data?.timestamp))
          ? Number(data.timestamp) * 1000
          : Date.parse(String(data?.date ?? ""));
        if (Number.isFinite(val) && Number.isFinite(obsMs) && obsMs > 0) {
          return { source: "fxratesapi", providerGroup: "fxratesapi", value: val, observedAtMs: obsMs };
        }
        errors.push(`fxratesapi:invalid(${val},${obsMs})`);
      } catch (err) {
        errors.push(`fxratesapi:${err instanceof Error ? err.message : String(err)}`);
      }
      return null;
    })(),
    (async () => {
      try {
        const data = (await fetchJsonWithTimeout(
          "https://www.floatrates.com/daily/usd.json",
        )) as { gtq?: { rate?: number; date?: string } };
        const val = Number(data?.gtq?.rate);
        const obsMs = Date.parse(String(data?.gtq?.date ?? ""));
        if (Number.isFinite(val) && Number.isFinite(obsMs) && obsMs > 0) {
          return { source: "floatrates", providerGroup: "floatrates", value: val, observedAtMs: obsMs };
        }
        errors.push(`floatrates:invalid(${val},${obsMs})`);
      } catch (err) {
        errors.push(`floatrates:${err instanceof Error ? err.message : String(err)}`);
      }
      return null;
    })(),
    (async () => {
      try {
        const data = (await fetchJsonWithTimeout(
          "https://open.er-api.com/v6/latest/USD",
        )) as { time_last_update_unix?: number; rates?: Record<string, number> };
        const val = Number(data?.rates?.GTQ);
        const obsMs = Number(data?.time_last_update_unix) * 1000;
        if (Number.isFinite(val) && Number.isFinite(obsMs) && obsMs > 0) {
          return { source: "open_er_api", providerGroup: "exchangerate_api_group", value: val, observedAtMs: obsMs };
        }
        errors.push(`open_er_api:invalid(${val},${obsMs})`);
      } catch (err) {
        errors.push(`open_er_api:${err instanceof Error ? err.message : String(err)}`);
      }
      return null;
    })(),
    (async () => {
      try {
        const data = (await fetchJsonWithTimeout(
          "https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json",
        )) as { date?: string; usd?: Record<string, number> };
        const val = Number(data?.usd?.gtq);
        const dateStr = String(data?.date ?? "").trim();
        const obsMs = /^\d{4}-\d{2}-\d{2}$/.test(dateStr)
          ? Date.parse(`${dateStr}T12:00:00Z`)
          : Date.parse(dateStr);
        if (Number.isFinite(val) && Number.isFinite(obsMs) && obsMs > 0) {
          return { source: "fawaz_currency_api", providerGroup: "fawaz_currency_api", value: val, observedAtMs: obsMs };
        }
        errors.push(`fawaz_currency_api:invalid(${val},${obsMs})`);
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

    const nowMs = Date.now();
    const [xautResult, fxResult] = await Promise.all([
      fetchXautUsdQuotes(),
      fetchUsdGtqQuotes(),
    ]);

    const xautConsolidated = consolidateSamples(xautResult.samples, {
      minSources: 2,
      maxSpreadRatio: MAX_SPREAD_RATIO,
      minValue: 500,
      maxValue: 50000,
      maxAgeMs: XAUT_MAX_AGE_MS,
      nowMs,
    });

    const fxConsolidated = consolidateSamples(fxResult.samples, {
      minSources: 2,
      maxSpreadRatio: MAX_SPREAD_RATIO,
      minValue: 5.0,
      maxValue: 15.0,
      maxAgeMs: FX_MAX_AGE_MS,
      nowMs,
    });

    if (!xautConsolidated.ok || !fxConsolidated.ok) {
      const errMsg = [
        !xautConsolidated.ok
          ? `XAUt/USD (${xautConsolidated.code}): ${xautConsolidated.reason} [err: ${xautResult.errors.join("; ")}; rej: ${xautConsolidated.rejected.join("; ")}]`
          : null,
        !fxConsolidated.ok
          ? `USD/GTQ (${fxConsolidated.code}): ${fxConsolidated.reason} [err: ${fxResult.errors.join("; ")}; rej: ${fxConsolidated.rejected.join("; ")}]`
          : null,
      ]
        .filter(Boolean)
        .join(" | ");

      // Falla cerrada inmediata: revoca is_live_verified = false y bloquea retiros
      await callServiceRpc(supabaseUrl, serviceKey, "record_xaut_market_rate_sync_error", {
        p_error: errMsg,
      }).catch(() => {});

      return new Response(
        JSON.stringify({
          ok: false,
          verified: false,
          withdrawals_blocked: true,
          error: errMsg,
          xaut: xautConsolidated,
          fx: fxConsolidated,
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
        xaut: xautConsolidated,
        fx: fxConsolidated,
      }),
      { status: 200, headers: CORS_HEADERS },
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    await callServiceRpc(supabaseUrl, serviceKey, "record_xaut_market_rate_sync_error", {
      p_error: msg,
    }).catch(() => {});
    return new Response(
      JSON.stringify({ ok: false, verified: false, withdrawals_blocked: true, error: msg }),
      { status: 500, headers: CORS_HEADERS },
    );
  }
});
