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
  GEMINI_MODEL?: string;
  TURNSTILE_SECRET_KEY?: string;
  AI_RATE_LIMIT_KV?: KvNamespaceLike;
  ASSETS: { fetch(input: RequestInfo | URL): Promise<Response> };
}

interface PagesContext {
  request: Request;
  env: PagesEnv;
}

const MAX_QUERY_LEN = 150;
const PER_MINUTE_LIMIT = 3;
const PER_DAY_LIMIT = 10;

// 記憶體簡易限流器（未綁定 KV 時的單執行個體防護）
const memoryMinuteMap = new Map<string, { count: number; resetAt: number }>();
const memoryDayMap = new Map<string, { count: number; dayKey: string }>();

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

async function checkRateLimit(
  ip: string,
  kv?: KvNamespaceLike
): Promise<{ allowed: boolean; message?: string }> {
  const now = Date.now();
  const minuteBucket = Math.floor(now / 60000);
  const dayKey = new Date(now + 8 * 3600 * 1000).toISOString().slice(0, 10);

  if (kv) {
    const minKey = `rl:min:${ip}:${minuteBucket}`;
    const dKey = `rl:day:${ip}:${dayKey}`;
    const [minRaw, dayRaw] = await Promise.all([kv.get(minKey), kv.get(dKey)]);
    const minCount = Number(minRaw || "0");
    const dayCount = Number(dayRaw || "0");

    if (minCount >= PER_MINUTE_LIMIT) {
      return {
        allowed: false,
        message: "操作過於頻繁（每分鐘上限 3 次），請稍候片刻再試，或直接點擊上方熱門情境膠囊！",
      };
    }
    if (dayCount >= PER_DAY_LIMIT) {
      return {
        allowed: false,
        message: "今日免費體驗次數已達上限（每日 10 次），請先使用上方熱門情境膠囊或篩選器，明天再來體驗！",
      };
    }

    await Promise.all([
      kv.put(minKey, String(minCount + 1), { expirationTtl: 120 }),
      kv.put(dKey, String(dayCount + 1), { expirationTtl: 90000 }),
    ]);
    return { allowed: true };
  }

  // Fallback in-memory rate limiter
  const mRec = memoryMinuteMap.get(ip);
  if (mRec && mRec.resetAt > now) {
    if (mRec.count >= PER_MINUTE_LIMIT) {
      return {
        allowed: false,
        message: "操作過於頻繁（每分鐘上限 3 次），請稍候片刻再試，或直接點擊上方熱門情境膠囊！",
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
        message: "今日免費體驗次數已達上限（每日 10 次），請先使用上方熱門情境膠囊或篩選器，明天再來體驗！",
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

function selectCandidatePool(
  catalog: AiCatalogItem[],
  mode: "home" | "category",
  categoryId: string | undefined,
  query: string
): AiCatalogItem[] {
  if (mode === "category" && categoryId) {
    const list = catalog.filter((c) => c.categoryId === categoryId);
    const budget = parseBudgetTwd(query);
    if (list.length <= 60) return list;
    // 優先保留符合預算與價格分布均勻的代表款，控制輸入 Token 成本
    const sorted = [...list].sort((a, b) => (a.msrp_twd ?? 999999) - (b.msrp_twd ?? 999999));
    if (budget) {
      const under = sorted.filter((p) => (p.msrp_twd ?? 999999) <= budget * 1.2);
      if (under.length >= 20) return under.slice(0, 60);
    }
    return sorted.slice(0, 60);
  }

  // 首頁跨品類模式：每品類挑 2~3 款價位分散的商品，壓在 75 款內維持極低 Token 成本
  const budget = parseBudgetTwd(query);
  const byCat = new Map<string, AiCatalogItem[]>();
  for (const item of catalog) {
    if (typeof item.msrp_twd !== "number" || item.msrp_twd <= 0) continue;
    if (budget && item.msrp_twd > budget) continue;
    if (!byCat.has(item.categoryId)) byCat.set(item.categoryId, []);
    byCat.get(item.categoryId)!.push(item);
  }

  const picked: AiCatalogItem[] = [];
  for (const [, list] of byCat.entries()) {
    list.sort((a, b) => (a.msrp_twd ?? 0) - (b.msrp_twd ?? 0));
    picked.push(list[0]);
    if (list.length >= 3) picked.push(list[Math.floor(list.length / 2)]);
    if (list.length >= 2 && picked.length < 75) picked.push(list[list.length - 1]);
    if (picked.length >= 75) break;
  }
  return picked;
}

export async function onRequestPost(context: PagesContext): Promise<Response> {
  const { request, env } = context;
  const ip = request.headers.get("cf-connecting-ip") || "unknown";

  let payload: {
    query?: string;
    mode?: "home" | "category";
    categoryId?: string;
    turnstileToken?: string;
  };
  try {
    payload = await request.json();
  } catch {
    return jsonResponse({ error: "無效的請求格式" }, 400);
  }

  const query = String(payload.query || "").trim();
  const mode = payload.mode === "category" ? "category" : "home";
  const categoryId = payload.categoryId ? String(payload.categoryId).trim() : undefined;

  if (!query || query.length > MAX_QUERY_LEN) {
    return jsonResponse(
      { error: `請輸入 1～${MAX_QUERY_LEN} 字的選購需求描述` },
      400
    );
  }

  // 1. Cloudflare Turnstile 人機驗證（僅在環境變數有設定時啟用）
  if (env.TURNSTILE_SECRET_KEY) {
    const ok = await verifyTurnstile(payload.turnstileToken, env.TURNSTILE_SECRET_KEY, ip);
    if (!ok) {
      return jsonResponse({ error: "人機驗證未通過，請重新完成驗證後再送出。" }, 403);
    }
  }

  // 2. IP Rate Limit（每分鐘 3 次、每日 10 次）
  const rl = await checkRateLimit(ip, env.AI_RATE_LIMIT_KV);
  if (!rl.allowed) {
    return jsonResponse({ error: rl.message }, 429);
  }

  // 3. 讀取站內真實精簡目錄（透過 Cloudflare Pages ASSETS 零外部網路延遲讀取）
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

  // 4. 若未設定 GEMINI_API_KEY，自動啟用本地規則引擎降級模式（永遠不報錯當機）
  if (!env.GEMINI_API_KEY) {
    const fallback = runRuleBasedRecommend(catalog, {
      query,
      mode,
      categoryId,
      source: "rule_fallback",
    });
    return jsonResponse(fallback, 200);
  }

  // 5. 呼叫 Gemini API（Structured JSON Output + 嚴格 ID 白名單防幻覺）
  try {
    const candidates = selectCandidatePool(catalog, mode, categoryId, query);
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
    const modelName = env.GEMINI_MODEL || "gemini-3.5-flash-lite";

    const systemPrompt = `你是台灣 3C 與家電導購網站「BUY物誌」的專業選購顧問。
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
- 若為單一品類需求，推薦 2~4 款最符合條件的機型，並在 appliedFilters 填入可對應的篩選條件。`;

    const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      modelName
    )}:generateContent?key=${encodeURIComponent(env.GEMINI_API_KEY)}`;

    const geminiRes = await fetch(apiUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [
          {
            role: "user",
            parts: [
              {
                text: `${systemPrompt}\n\n使用者需求（模式：${mode}${
                  categoryId ? `，限定品類：${categoryId}` : ""
                }）：\n${query}\n\n站內真實商品清單：\n${JSON.stringify(compactList)}`,
              },
            ],
          },
        ],
        generationConfig: {
          temperature: 0.2,
          maxOutputTokens: 700,
          responseMimeType: "application/json",
        },
      }),
    });

    if (!geminiRes.ok) {
      throw new Error(`Gemini HTTP ${geminiRes.status}`);
    }

    const geminiData = (await geminiRes.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const rawText = geminiData.candidates?.[0]?.content?.parts?.[0]?.text || "";
    const parsed = JSON.parse(rawText) as {
      summary?: string;
      appliedFilters?: AiAppliedFilters;
      recommendations?: Array<{ category?: string; id?: string; reason?: string }>;
    };

    // 強制 ID 白名單核對（剔除任何不存在於站內的幻覺 ID）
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

    if (verified.length === 0) {
      throw new Error("No valid whitelisted IDs returned by Gemini");
    }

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

    return jsonResponse(responseBody, 200);
  } catch {
    // 任何外部 API 異常皆優雅降級至本地規則引擎，確保 100% 可用
    const fallback = runRuleBasedRecommend(catalog, {
      query,
      mode,
      categoryId,
      source: "rule_fallback",
    });
    return jsonResponse(fallback, 200);
  }
}
