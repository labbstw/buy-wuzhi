import {
  parseBudgetTwd,
  parseItemCount,
  runRuleBasedRecommend,
  type AiAppliedFilters,
  type AiCatalogItem,
  type AiRecommendationItem,
  type AiRecommendResponse,
} from "../../src/lib/ai-recommender";

interface KvNamespaceLike {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
}

interface PagesEnv {
  GEMINI_API_KEY?: string;
  GEMINI_API_KEY_BACKUP?: string;
  GEMINI_MODEL?: string;
  GEMINI_FALLBACK_MODELS?: string;
  TURNSTILE_SECRET_KEY?: string;
  AI_RATE_LIMIT_KV?: KvNamespaceLike;
  ASSETS: { fetch(input: RequestInfo | URL): Promise<Response> };
}

interface PagesContext {
  request: Request;
  env: PagesEnv;
}

const MAX_BODY_BYTES = 4096;
const MAX_QUERY_LEN = 150;
const BURST_WINDOW_MS = 1500; // 同 IP 1.5 秒防腳本連發
const PER_MINUTE_LIMIT = 30;
const PER_DAY_LIMIT = 100;
const STRIKE_BAN_THRESHOLD = 5; // 10 分鐘內超限 5 次即鎖定 30 分鐘
const BAN_DURATION_MS = 30 * 60 * 1000;
const MODEL_404_COOLDOWN_MS = 6 * 60 * 60 * 1000; // 停用模型跳過 6 小時
const MODEL_429_COOLDOWN_MS = 10 * 60 * 1000; // 額度滿模型冷卻 10 分鐘
const QUERY_CACHE_TTL_MS = 5 * 60 * 1000; // 相同查詢快取 5 分鐘省額度
const GEMINI_TIMEOUT_MS = 12000;

const DEFAULT_MODEL_CHAIN = [
  "gemini-3.5-flash-lite",
  "gemini-3.5-flash",
  "gemini-2.5-flash",
  "gemini-2.5-flash-lite",
];

// 執行個體記憶體狀態（若有綁定 KV 會同步強化限流）
const memoryBurstMap = new Map<string, number>();
const memoryMinuteMap = new Map<string, { count: number; resetAt: number }>();
const memoryDayMap = new Map<string, { count: number; dayKey: string }>();
const memoryStrikeMap = new Map<string, { strikes: number; resetAt: number; bannedUntil: number }>();
const modelCooldownMap = new Map<string, number>(); // key -> cooldownUntil timestamp
const responseCacheMap = new Map<string, { expiresAt: number; data: AiRecommendResponse }>();

function jsonResponse(body: unknown, status = 200, extraHeaders?: Record<string, string>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...(extraHeaders || {}),
    },
  });
}

function isAllowedOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true; // 允許同源非 CORS 或工具健康檢查（仍受嚴格 IP 限流保護）
  try {
    const u = new URL(origin);
    const host = u.hostname.toLowerCase();
    return (
      host === "buywho.pages.dev" ||
      host.endsWith(".buywho.pages.dev") ||
      host === "buy-wuzhi.pages.dev" ||
      host.endsWith(".buy-wuzhi.pages.dev") ||
      host === "localhost" ||
      host === "127.0.0.1"
    );
  } catch {
    return false;
  }
}

function recordStrike(ip: string, now: number): boolean {
  const rec = memoryStrikeMap.get(ip);
  if (!rec || rec.resetAt < now) {
    memoryStrikeMap.set(ip, { strikes: 1, resetAt: now + 10 * 60 * 1000, bannedUntil: 0 });
    return false;
  }
  rec.strikes += 1;
  if (rec.strikes >= STRIKE_BAN_THRESHOLD) {
    rec.bannedUntil = now + BAN_DURATION_MS;
    return true;
  }
  return false;
}

async function checkRateLimit(
  ip: string,
  kv?: KvNamespaceLike
): Promise<{ allowed: boolean; retryAfterSec?: number; message?: string }> {
  const now = Date.now();
  const minuteBucket = Math.floor(now / 60000);
  const dayKey = new Date(now + 8 * 3600 * 1000).toISOString().slice(0, 10);

  // 0. 檢查是否在惡意超限封鎖期（30 分鐘冷卻）
  const strikeRec = memoryStrikeMap.get(ip);
  if (strikeRec && strikeRec.bannedUntil > now) {
    const waitMin = Math.ceil((strikeRec.bannedUntil - now) / 60000);
    return {
      allowed: false,
      retryAfterSec: Math.ceil((strikeRec.bannedUntil - now) / 1000),
      message: `偵測到短時間大量異常請求，已暫時冷卻約 ${waitMin} 分鐘。請改用免費「熱門情境膠囊」或篩選器。`,
    };
  }

  if (kv) {
    const banKey = `rl:ban:${ip}`;
    const banned = await kv.get(banKey);
    if (banned) {
      return {
        allowed: false,
        retryAfterSec: 1800,
        message: "偵測到短時間大量異常請求，已暫時冷卻 30 分鐘。請先使用免費「熱門情境膠囊」或篩選器。",
      };
    }
  }

  // 1. 短時防連發（5 秒內最多 1 次）
  const lastHit = memoryBurstMap.get(ip) || 0;
  if (now - lastHit < BURST_WINDOW_MS) {
    const bannedNow = recordStrike(ip, now);
    if (bannedNow && kv) {
      await kv.put(`rl:ban:${ip}`, "1", { expirationTtl: 1800 });
    }
    return {
      allowed: false,
      retryAfterSec: 2,
      message: "查詢速度過快，請稍候 2 秒後再送出，或直接點擊上方熱門情境膠囊！",
    };
  }
  memoryBurstMap.set(ip, now);

  // 2. 分鐘與每日額度檢查（KV 優先，無 KV 則記憶體防護）
  if (kv) {
    const minKey = `rl:min:${ip}:${minuteBucket}`;
    const dKey = `rl:day:${ip}:${dayKey}`;
    const [minRaw, dayRaw] = await Promise.all([kv.get(minKey), kv.get(dKey)]);
    const minCount = Number(minRaw || "0");
    const dayCount = Number(dayRaw || "0");

    if (minCount >= PER_MINUTE_LIMIT) {
      const bannedNow = recordStrike(ip, now);
      if (bannedNow) await kv.put(`rl:ban:${ip}`, "1", { expirationTtl: 1800 });
      return {
        allowed: false,
        retryAfterSec: 60,
        message: "操作過於頻繁（每分鐘上限 30 次），請稍候片刻再試，或直接點擊上方熱門情境膠囊！",
      };
    }
    if (dayCount >= PER_DAY_LIMIT) {
      return {
        allowed: false,
        retryAfterSec: 3600,
        message: "今日免費體驗次數已達上限（每日 100 次），請先使用上方熱門情境膠囊或篩選器，明天再來體驗！",
      };
    }

    await Promise.all([
      kv.put(minKey, String(minCount + 1), { expirationTtl: 120 }),
      kv.put(dKey, String(dayCount + 1), { expirationTtl: 90000 }),
    ]);
    return { allowed: true };
  }

  const mRec = memoryMinuteMap.get(ip);
  if (mRec && mRec.resetAt > now) {
    if (mRec.count >= PER_MINUTE_LIMIT) {
      recordStrike(ip, now);
      return {
        allowed: false,
        retryAfterSec: Math.ceil((mRec.resetAt - now) / 1000),
        message: "操作過於頻繁（每分鐘上限 30 次），請稍候片刻再試，或直接點擊上方熱門情境膠囊！",
      };
    }
    mRec.count += 1;
  } else {
    memoryMinuteMap.set(ip, { count: 1, resetAt: now + 60000 });
  }

  const dRec = memoryDayMap.get(ip);
  if (dRec && dRec.dayKey === dayKey) {
    if (dRec.count >= PER_DAY_LIMIT) {
      return {
        allowed: false,
        retryAfterSec: 3600,
        message: "今日免費體驗次數已達上限（每日 100 次），請先使用上方熱門情境膠囊或篩選器，明天再來體驗！",
      };
    }
    dRec.count += 1;
  } else {
    memoryDayMap.set(ip, { count: 1, dayKey });
  }

  return { allowed: true };
}

async function verifyTurnstile(
  token: string | undefined,
  secret: string,
  ip: string
): Promise<boolean> {
  if (!token) return false;
  try {
    const form = new URLSearchParams();
    form.set("secret", secret);
    form.set("response", token);
    form.set("remoteip", ip);
    const res = await fetch(
      "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      { method: "POST", body: form }
    );
    const data = (await res.json()) as { success?: boolean };
    return Boolean(data.success);
  } catch {
    return false;
  }
}

function getModelFailoverChain(env: PagesEnv): string[] {
  const custom = [
    env.GEMINI_MODEL?.trim(),
    ...(env.GEMINI_FALLBACK_MODELS || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean),
    ...DEFAULT_MODEL_CHAIN,
  ].filter((x): x is string => Boolean(x));

  return Array.from(new Set(custom));
}

function getApiKeys(env: PagesEnv): string[] {
  return [env.GEMINI_API_KEY?.trim(), env.GEMINI_API_KEY_BACKUP?.trim()].filter(
    (k): k is string => Boolean(k)
  );
}

function selectCandidatePool(
  catalog: AiCatalogItem[],
  mode: "home" | "category",
  categoryId: string | undefined,
  query: string,
  excludeSet: Set<string>
): AiCatalogItem[] {
  const filteredCatalog = excludeSet.size
    ? catalog.filter((c) => !excludeSet.has(c.id))
    : catalog;

  if (mode === "category" && categoryId) {
    const list = filteredCatalog.filter((c) => c.categoryId === categoryId);
    const budget = parseBudgetTwd(query);
    if (list.length <= 60) return list;
    const sorted = [...list].sort(
      (a, b) => (a.msrp_twd ?? 999999) - (b.msrp_twd ?? 999999)
    );
    if (budget) {
      const under = sorted.filter((p) => (p.msrp_twd ?? 999999) <= budget * 1.2);
      if (under.length >= 20) return under.slice(0, 60);
    }
    return sorted.slice(0, 60);
  }

  const budget = parseBudgetTwd(query);
  const qLower = query.toLowerCase();
  const byCat = new Map<string, AiCatalogItem[]>();
  for (const item of filteredCatalog) {
    if (typeof item.msrp_twd !== "number" || item.msrp_twd <= 0) continue;
    if (budget && item.msrp_twd > budget) continue;
    if (!byCat.has(item.categoryId)) byCat.set(item.categoryId, []);
    byCat.get(item.categoryId)!.push(item);
  }

  // 優先把與使用者輸入關鍵字相關的品類排在最前面，確保 75 款候選池涵蓋使用者提到的品項
  const sortedEntries = Array.from(byCat.entries()).sort((a, b) => {
    const aName = (a[1][0]?.categoryName || a[0]).toLowerCase();
    const bName = (b[1][0]?.categoryName || b[0]).toLowerCase();
    const aHit = qLower.includes(aName) || qLower.includes(a[0].toLowerCase()) ? 1 : 0;
    const bHit = qLower.includes(bName) || qLower.includes(b[0].toLowerCase()) ? 1 : 0;
    return bHit - aHit;
  });

  const picked: AiCatalogItem[] = [];
  for (const [, list] of sortedEntries) {
    list.sort((a, b) => (a.msrp_twd ?? 0) - (b.msrp_twd ?? 0));
    picked.push(list[0]);
    if (list.length >= 3) picked.push(list[Math.floor(list.length / 2)]);
    if (list.length >= 2 && picked.length < 75) picked.push(list[list.length - 1]);
    if (picked.length >= 75) break;
  }
  return picked;
}

async function callGeminiWithTimeout(
  apiKey: string,
  modelName: string,
  promptText: string
): Promise<{ ok: boolean; status: number; rawText?: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), GEMINI_TIMEOUT_MS);
  try {
    const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      modelName
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const res = await fetch(apiUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: promptText }] }],
        generationConfig: {
          temperature: 0.65,
          maxOutputTokens: 2048,
          responseMimeType: "application/json",
        },
      }),
    });

    if (!res.ok) {
      return { ok: false, status: res.status };
    }

    const data = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text || "";
    return { ok: Boolean(rawText), status: res.status, rawText };
  } catch {
    return { ok: false, status: 504 };
  } finally {
    clearTimeout(timer);
  }
}

export async function onRequestPost(context: PagesContext): Promise<Response> {
  const { request, env } = context;

  // 0. 防跨站盜用 API 額度
  if (!isAllowedOrigin(request)) {
    return jsonResponse({ error: "不允許的來源網域" }, 403);
  }

  // 1. 限制請求體積，防惡意超大封包耗流
  const contentLen = Number(request.headers.get("content-length") || "0");
  if (contentLen > MAX_BODY_BYTES) {
    return jsonResponse({ error: "請求內容過大" }, 413);
  }

  const ip = request.headers.get("cf-connecting-ip") || "unknown";

  let payload: {
    query?: string;
    mode?: "home" | "category";
    categoryId?: string;
    turnstileToken?: string;
    excludeIds?: string[];
  };
  try {
    const rawBody = await request.text();
    if (rawBody.length > MAX_BODY_BYTES) {
      return jsonResponse({ error: "請求內容過大" }, 413);
    }
    payload = JSON.parse(rawBody);
  } catch {
    return jsonResponse({ error: "無效的請求格式" }, 400);
  }

  const query = String(payload.query || "").trim();
  const mode = payload.mode === "category" ? "category" : "home";
  const categoryId = payload.categoryId ? String(payload.categoryId).trim() : undefined;
  const excludeIds = Array.isArray(payload.excludeIds)
    ? payload.excludeIds.map((x) => String(x)).slice(0, 12)
    : [];
  const excludeSet = new Set(excludeIds);

  if (!query || query.length > MAX_QUERY_LEN) {
    return jsonResponse(
      { error: `請輸入 1～${MAX_QUERY_LEN} 字的選購需求描述` },
      400
    );
  }

  // 2. Cloudflare Turnstile 人機驗證（設定 TURNSTILE_SECRET_KEY 時啟用）
  if (env.TURNSTILE_SECRET_KEY) {
    const ok = await verifyTurnstile(payload.turnstileToken, env.TURNSTILE_SECRET_KEY, ip);
    if (!ok) {
      return jsonResponse({ error: "人機驗證未通過，請重新完成驗證後再送出。" }, 403);
    }
  }

  // 3. 若未帶 excludeIds 才使用 5 分鐘快取；有帶 excludeIds 代表使用者重複點擊「智慧推薦」想看新組合
  const cacheKey = `${mode}::${categoryId || ""}::${query.toLowerCase()}`;
  if (excludeIds.length === 0) {
    const cached = responseCacheMap.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return jsonResponse(cached.data, 200, { "X-AI-Cache": "HIT" });
    }
  }

  // 4. 多層同 IP 防惡意耗流限流（5 秒防連發 / 分鐘 3 次 / 每日 10 次 / 違規 3 次封鎖 30 分鐘）
  const rl = await checkRateLimit(ip, env.AI_RATE_LIMIT_KV);
  if (!rl.allowed) {
    return jsonResponse(
      { error: rl.message },
      429,
      rl.retryAfterSec ? { "Retry-After": String(rl.retryAfterSec) } : undefined
    );
  }

  // 5. 讀取站內真實精簡目錄
  let catalog: AiCatalogItem[] = [];
  try {
    const assetRes = await env.ASSETS.fetch(new URL("/ai-catalog.json", request.url));
    if (assetRes.ok) {
      catalog = (await assetRes.json()) as AiCatalogItem[];
    }
  } catch {
    return jsonResponse({ error: "暫時無法讀取商品目錄，請稍後再試" }, 500);
  }

  if (catalog.length === 0) {
    return jsonResponse({ error: "商品目錄尚未就緒" }, 500);
  }

  // 6. 準備 API 金鑰與多模型備援鏈
  const apiKeys = getApiKeys(env);
  if (apiKeys.length === 0) {
    const fallback = runRuleBasedRecommend(catalog, {
      query,
      mode,
      categoryId,
      source: "rule_fallback",
    });
    return jsonResponse(fallback, 200);
  }

  const candidates = selectCandidatePool(catalog, mode, categoryId, query, excludeSet);
  const catalogMap = new Map(catalog.map((c) => [`${c.categoryId}::${c.id}`, c]));
  const compactList = candidates.map((c) => ({
    category: c.categoryId,
    id: c.id,
    brand: c.brand,
    model: c.model,
    price: c.msrp_twd,
    specs: c.specs,
  }));

  const budget = parseBudgetTwd(query);
  const reqCount = parseItemCount(query);

  const promptText = `你是台灣 3C 與家電導購網站「BUY物誌」的專業選購顧問。
你只能從下方提供的「站內真實商品清單」挑選商品，絕對不可編造清單以外的 id、品牌或價格。
請嚴格輸出 JSON 格式（不要加 markdown 圍欄），結構如下：
{
  "summary": "一句話總結推薦策略與總預算分配（繁體中文台灣用語，80字內）",
  "appliedFilters": { "priceMax": 10000, "noiseMax": 36, "pingMin": 8, "booleans": {} },
  "recommendations": [
    { "category": "品類ID", "id": "商品ID", "reason": "為什麼適合這個需求（50字內）" }
  ]
}
規則：
- 若為首頁跨品類需求且指定預算與品項數（例如預算 ${budget ?? "不限"}、${reqCount ?? "2~4"} 個品項），請確保所有推薦商品總價 <= 預算且盡量挑選不同品類。
- 若為單一品類需求，推薦 2~4 款最符合條件的機型，並在 appliedFilters 填入可對應的篩選條件。

使用者需求（模式：${mode}${categoryId ? `，限定品類：${categoryId}` : ""}）：
${query}

站內真實商品清單：
${JSON.stringify(compactList)}`;

  const modelChain = getModelFailoverChain(env);
  const now = Date.now();

  // 7. 依序嘗試「主／備援金鑰 × 多模型備援鏈」，遇 404/429/503 自動熔斷並秒切下一模型
  for (let kIdx = 0; kIdx < apiKeys.length; kIdx++) {
    const apiKey = apiKeys[kIdx];
    for (const modelName of modelChain) {
      const circuitKey = `k${kIdx}:${modelName}`;
      const cooldownUntil = modelCooldownMap.get(circuitKey) || 0;
      if (cooldownUntil > now) continue;

      const attempt = await callGeminiWithTimeout(apiKey, modelName, promptText);
      if (!attempt.ok) {
        if (attempt.status === 404) {
          // 模型停用／下線：自動熔斷 6 小時，直接跳過
          modelCooldownMap.set(circuitKey, now + MODEL_404_COOLDOWN_MS);
        } else if (attempt.status === 429 || attempt.status === 503) {
          // 額度滿或暫時過載：冷卻 10 分鐘，立即嘗試下一備援模型
          modelCooldownMap.set(circuitKey, now + MODEL_429_COOLDOWN_MS);
        }
        continue;
      }

      try {
        const cleanedText = (attempt.rawText || "")
          .replace(/^```json\s*/i, "")
          .replace(/^```\s*/i, "")
          .replace(/```\s*$/i, "")
          .trim();
        const parsed = JSON.parse(cleanedText) as {
          summary?: string;
          appliedFilters?: AiAppliedFilters;
          recommendations?: Array<{ category?: string; id?: string; reason?: string }>;
        };

        // 強制 ID 白名單核對（防 AI 幻覺）
        const verified: AiRecommendationItem[] = [];
        const seen = new Set<string>();
        for (const rec of parsed.recommendations || []) {
          const key = `${rec.category}::${rec.id}`;
          const real = catalogMap.get(key);
          if (!real || seen.has(key)) continue;
          if (mode === "category" && categoryId && real.categoryId !== categoryId) continue;
          seen.add(key);
          verified.push({
            category: real.categoryId,
            id: real.id,
            reason: String(rec.reason || real.tagline).slice(0, 60),
            product: real,
          });
        }

        if (verified.length === 0) continue;

        const totalPrice = verified.reduce(
          (sum, item) => sum + (item.product?.msrp_twd ?? 0),
          0
        );

        const responseBody: AiRecommendResponse = {
          summary: String(parsed.summary || "已為您從站內真實規格庫篩選最佳推薦組合。"),
          budgetTwd: budget,
          totalPriceTwd: totalPrice,
          appliedFilters: parsed.appliedFilters,
          recommendations: verified,
          source: "gemini",
        };

        // 若本次未帶排除清單才寫入快取（避免覆蓋首次基準結果）
        if (excludeIds.length === 0) {
          if (responseCacheMap.size > 100) {
            const oldestKey = responseCacheMap.keys().next().value;
            if (oldestKey) responseCacheMap.delete(oldestKey);
          }
          responseCacheMap.set(cacheKey, {
            expiresAt: Date.now() + QUERY_CACHE_TTL_MS,
            data: responseBody,
          });
        }

        return jsonResponse(responseBody, 200, { "X-AI-Model": modelName });
      } catch {
        continue;
      }
    }
  }

  // 8. 終極保底備援：當所有雲端模型停用或額度皆滿時，無縫降級至本地規則引擎（同樣尊重 excludeIds 確保每次換新組合）
  const fallbackPool =
    excludeSet.size > 0
      ? catalog.filter((c) => !excludeSet.has(c.id))
      : catalog;
  const fallback = runRuleBasedRecommend(
    fallbackPool.length >= 6 ? fallbackPool : catalog,
    {
      query,
      mode,
      categoryId,
      source: "rule_fallback",
    }
  );
  return jsonResponse(fallback, 200, { "X-AI-Fallback": "rule-engine" });
}
