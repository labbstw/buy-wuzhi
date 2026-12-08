export interface AiCatalogItem {
  id: string;
  categoryId: string;
  categoryName: string;
  brand: string;
  model: string;
  name: string;
  msrp_twd: number | null;
  tagline: string;
  specs: Record<string, string | number | boolean | string[]>;
}

export interface AiAppliedFilters {
  priceMax?: number;
  priceMin?: number;
  noiseMax?: number;
  pingMin?: number;
  energyGradeMax?: number;
  booleans?: Record<string, boolean>;
  keyword?: string;
}

export interface AiRecommendationItem {
  category: string;
  id: string;
  reason: string;
  product?: AiCatalogItem;
}

export interface AiRecommendResponse {
  summary: string;
  budgetTwd?: number | null;
  totalPriceTwd?: number;
  appliedFilters?: AiAppliedFilters;
  recommendations: AiRecommendationItem[];
  source: "gemini" | "rule_fallback" | "preset_cache";
}

export interface AiPresetScenario {
  id: string;
  label: string;
  query: string;
}

export const HOME_AI_PRESETS: AiPresetScenario[] = [
  {
    id: "yearend-20k-6",
    label: "尾牙 2 萬 6 獎項組合",
    query: "尾牙預算 2 萬，想要購買 6 個品項，推薦適合的組合",
  },
  {
    id: "renter-15k",
    label: "租屋族 1.5 萬必買 3C",
    query: "租屋族預算 1.5 萬，推薦 3 個高實用性必買家電與 3C 組合",
  },
  {
    id: "wfh-desk-20k",
    label: "遠端辦公桌面升級 2 萬",
    query: "遠端辦公桌面升級預算 2 萬，推薦 3 個品項（鍵盤、滑鼠、螢幕或充電器）",
  },
  {
    id: "allergy-bedroom",
    label: "過敏族臥室靜音家電",
    query: "過敏族臥室預算 2.5 萬，推薦 2 個靜音除濕與空氣清淨家電組合",
  },
];

export function getCategoryAiPresets(categoryId: string): AiPresetScenario[] {
  switch (categoryId) {
    case "dehumidifiers":
      return [
        {
          id: "dehum-quiet-10k",
          label: "萬元內臥室極靜音",
          query: "臥室 8 坪要安靜省電、預算一萬內",
        },
        {
          id: "dehum-clothes-tank",
          label: "梅雨季烘衣大水箱",
          query: "梅雨季要乾衣模式、大水箱、預算 1.5 萬內",
        },
        {
          id: "dehum-large-grade1",
          label: "大坪數客廳一級能效",
          query: "大坪數 16 坪以上客廳用、一級能效變頻省電",
        },
      ];
    case "monitors":
      return [
        {
          id: "mon-4k-office-20k",
          label: "2 萬內護眼辦公 4K",
          query: "2 萬內辦公文書 4K 螢幕、支援 USB-C 充電",
        },
        {
          id: "mon-oled-gaming",
          label: "高刷電競 OLED 螢幕",
          query: "電競遊戲高更新率 OLED 螢幕、預算 3 萬內",
        },
        {
          id: "mon-kvm-dual",
          label: "KVM 雙機工作遊戲",
          query: "需要 KVM 切換器兼顧筆電工作與桌機遊戲",
        },
      ];
    case "ssds":
      return [
        {
          id: "ssd-2tb-5k",
          label: "5 千內高速 2TB 系統碟",
          query: "預算 5000 內、2TB 高速 PCIe 4.0 系統碟",
        },
        {
          id: "ssd-ps5-cp",
          label: "PS5 擴充高 CP 值首選",
          query: "PS5 擴充用、預算 6500 內高速 2TB 獨立快取",
        },
        {
          id: "ssd-4tb-tbw",
          label: "創作者 4TB 高壽命 TBW",
          query: "剪輯備份用 4TB 大容量高寫入壽命",
        },
      ];
    default:
      return [
        {
          id: "gen-budget",
          label: "高 CP 值入門首選",
          query: "預算親民、高 CP 值入門推薦",
        },
        {
          id: "gen-mainstream",
          label: "主流規格均衡推薦",
          query: "主流價位規格均衡耐用推薦",
        },
        {
          id: "gen-flagship",
          label: "頂規旗艦一次到位",
          query: "不限預算、規格最完整的旗艦款推薦",
        },
      ];
  }
}

export function parseBudgetTwd(query: string): number | null {
  const normalized = query.replace(/,/g, "");
  // 匹配「1.5萬」「2 萬」「1.5w」
  const wanMatch = normalized.match(/(\d+(?:\.\d+)?)\s*(?:萬|w|W)/);
  if (wanMatch) {
    return Math.round(parseFloat(wanMatch[1]) * 10000);
  }
  // 中文數字常見口語
  if (/兩萬五|二萬五/.test(normalized)) return 25000;
  if (/一萬五/.test(normalized)) return 15000;
  if (/三萬/.test(normalized)) return 30000;
  if (/兩萬|二萬/.test(normalized)) return 20000;
  if (/一萬|萬元/.test(normalized)) return 10000;
  if (/五千/.test(normalized)) return 5000;
  if (/三千/.test(normalized)) return 3000;

  // 匹配純數字預算（例如「預算 8000」「15000 內」「NT$ 12000」）
  const numMatch = normalized.match(
    /(?:預算|內|以下|NT\$?\s*)(\d{3,6})|(\d{4,6})\s*(?:元|塊|以內|內|以下)/
  );
  if (numMatch) {
    const val = Number(numMatch[1] || numMatch[2]);
    if (val >= 500 && val <= 500000) return val;
  }
  return null;
}

export function parseItemCount(query: string): number | null {
  const m = query.match(/(\d+)\s*(?:個|件|項|款|樣|台|支|顆|組|獎)/);
  if (m) {
    const n = Number(m[1]);
    if (n >= 2 && n <= 10) return n;
  }
  if (/六個|六件|六項/.test(query)) return 6;
  if (/五個|五件|五項/.test(query)) return 5;
  if (/四個|四件|四項/.test(query)) return 4;
  if (/三個|三件|三項/.test(query)) return 3;
  if (/兩個|二個|兩件|兩項/.test(query)) return 2;
  return null;
}

function buildShortReason(item: AiCatalogItem, query: string): string {
  const parts: string[] = [];
  if (typeof item.msrp_twd === "number") {
    parts.push(`參考定價 NT$ ${item.msrp_twd.toLocaleString("zh-TW")}`);
  }
  const s = item.specs || {};
  if (typeof s.daily_capacity_l === "number") parts.push(`日除濕 ${s.daily_capacity_l}L`);
  if (typeof s.noise_db_min === "number") parts.push(`最低 ${s.noise_db_min}dB`);
  if (typeof s.energy_efficiency_grade === "number" && s.energy_efficiency_grade === 1) {
    parts.push("一級能效");
  }
  if (typeof s.read_speed_mbps === "number") parts.push(`讀取 ${s.read_speed_mbps}MB/s`);
  if (typeof s.writeSpeedMBs === "number") parts.push(`寫入 ${s.writeSpeedMBs}MB/s`);
  if (typeof s.screen_size_inch === "number") parts.push(`${s.screen_size_inch} 吋`);
  if (typeof s.refresh_rate_hz === "number") parts.push(`${s.refresh_rate_hz}Hz`);
  if (s.kvm_switch === true) parts.push("支援 KVM");
  if (s.clothes_drying_mode === true && /乾衣|烘衣|梅雨/.test(query)) parts.push("支援乾衣");

  const core = parts.slice(0, 3).join("、");
  return core ? `${core}，${item.tagline.slice(0, 26)}` : item.tagline.slice(0, 46);
}

/**
 * 100% 綁定站內真實目錄的本地規則推薦引擎（零幻覺、零 API 成本）
 */
export function runRuleBasedRecommend(
  catalog: AiCatalogItem[],
  params: {
    query: string;
    mode: "home" | "category";
    categoryId?: string;
    source?: "rule_fallback" | "preset_cache";
  }
): AiRecommendResponse {
  const { query, mode, categoryId, source = "rule_fallback" } = params;
  const budget = parseBudgetTwd(query);
  const requestedCount = parseItemCount(query);

  if (mode === "category" && categoryId) {
    const pool = catalog.filter((item) => item.categoryId === categoryId);
    const appliedFilters: AiAppliedFilters = { booleans: {} };

    if (budget) appliedFilters.priceMax = budget;
    if (/安靜|靜音|臥室|睡覺/.test(query)) appliedFilters.noiseMax = 38;
    const pingMatch = query.match(/(\d+)\s*坪/);
    if (pingMatch) appliedFilters.pingMin = Number(pingMatch[1]);
    if (/一級|省電|節能/.test(query)) appliedFilters.energyGradeMax = 1;
    if (/乾衣|烘衣|梅雨/.test(query)) {
      appliedFilters.booleans = { ...appliedFilters.booleans, clothes_drying_mode: true };
    }
    if (/過敏|清淨|hepa/i.test(query)) {
      appliedFilters.booleans = { ...appliedFilters.booleans, hepa_purification: true };
    }
    if (/kvm/i.test(query)) {
      appliedFilters.booleans = { ...appliedFilters.booleans, kvm_switch: true };
    }
    if (/變頻/.test(query)) {
      appliedFilters.booleans = { ...appliedFilters.booleans, inverter_compressor: true };
    }

    const wantFlagship = /旗艦|頂規|不限預算|最好/.test(query);
    const wantBudget = /CP|入門|平價|親民|便宜/i.test(query);

    const scored = pool.map((item) => {
      let score = 0;
      const price = item.msrp_twd ?? 999999;
      const s = item.specs || {};

      if (budget) {
        if (price <= budget) score += 40;
        else if (price <= budget * 1.15) score += 10;
        else score -= 35;
      }

      if (appliedFilters.noiseMax && typeof s.noise_db_min === "number") {
        score += s.noise_db_min <= appliedFilters.noiseMax ? 25 : -10;
      }
      if (appliedFilters.pingMin && typeof s.applicable_ping === "number") {
        score += s.applicable_ping >= appliedFilters.pingMin ? 20 : -15;
      }
      if (appliedFilters.energyGradeMax && s.energy_efficiency_grade === 1) {
        score += 15;
      }
      if (appliedFilters.booleans?.clothes_drying_mode && s.clothes_drying_mode === true) {
        score += 20;
      }
      if (appliedFilters.booleans?.hepa_purification && s.hepa_purification === true) {
        score += 20;
      }
      if (appliedFilters.booleans?.kvm_switch && s.kvm_switch === true) {
        score += 30;
      }
      if (appliedFilters.booleans?.inverter_compressor && s.inverter_compressor === true) {
        score += 15;
      }
      if (/4k/i.test(query) && /4k|3840/i.test(String(s.resolution || "") + item.name)) {
        score += 25;
      }
      if (/oled/i.test(query) && /oled/i.test(String(s.panel_type || "") + item.name)) {
        score += 25;
      }
      if (/usb-c|type-c/i.test(query) && /usb-c|type-c|pd/i.test(JSON.stringify(item))) {
        score += 20;
      }
      if (/2tb/i.test(query) && s.capacity_tb === 2) score += 25;
      if (/4tb/i.test(query) && s.capacity_tb === 4) score += 30;
      if (/大水箱/.test(query) && typeof s.tank_capacity_l === "number" && s.tank_capacity_l >= 4.5) {
        score += 20;
      }
      if (/tbw|壽命|耐寫/i.test(query) && typeof s.tbw === "number") {
        score += Math.min(25, Math.round(s.tbw / 100));
      }

      if (wantFlagship && typeof item.msrp_twd === "number") {
        score += Math.min(30, Math.round(item.msrp_twd / 2000));
      } else if (wantBudget && typeof item.msrp_twd === "number") {
        score += Math.max(0, 25 - Math.round(item.msrp_twd / 1000));
      }

      return { item, score };
    });

    scored.sort((a, b) => b.score - a.score || (a.item.msrp_twd ?? 999999) - (b.item.msrp_twd ?? 999999));
    const picks = scored.slice(0, Math.min(4, Math.max(2, scored.length))).map((x) => x.item);

    return {
      summary: budget
        ? `已依據「${query}」從站內真實資料篩選出 ${picks.length} 款符合條件（預算 NT$ ${budget.toLocaleString("zh-TW")} 內優先）的代表型號。`
        : `已依據「${query}」從站內真實規格庫精選出 ${picks.length} 款最貼近需求的代表型號。`,
      budgetTwd: budget,
      appliedFilters,
      recommendations: picks.map((p) => ({
        category: p.categoryId,
        id: p.id,
        reason: buildShortReason(p, query),
        product: p,
      })),
      source,
    };
  }

  // ===== 首頁跨品類組合規劃模式 =====
  const targetCount = requestedCount ?? (/尾牙|抽獎/.test(query) ? 6 : 3);
  const targetBudget = budget ?? 20000;

  // 依情境決定優先品類池
  let preferredCats: string[] = [];
  if (/尾牙|抽獎|送禮|禮品/.test(query)) {
    preferredCats = [
      "power-banks",
      "gan-chargers",
      "earbuds",
      "speakers",
      "mice",
      "keyboards",
      "fans",
      "air-fryers",
      "ssds",
      "smartwatches",
      "e-readers",
      "toaster-ovens",
      "dehumidifiers",
    ];
  } else if (/租屋|搬家|套房/.test(query)) {
    preferredCats = [
      "dehumidifiers",
      "air-fryers",
      "fans",
      "power-banks",
      "gan-chargers",
      "routers",
      "toaster-ovens",
    ];
  } else if (/辦公|桌面|遠端|書桌|工作/.test(query)) {
    preferredCats = [
      "monitors",
      "keyboards",
      "mice",
      "gan-chargers",
      "webcams-mics",
      "ssds",
      "earbuds",
    ];
  } else if (/過敏|臥室|空氣|靜音/.test(query)) {
    preferredCats = ["dehumidifiers", "air-purifiers", "fans", "humidifiers"];
  } else {
    preferredCats = [
      "dehumidifiers",
      "monitors",
      "ssds",
      "power-banks",
      "gan-chargers",
      "keyboards",
      "mice",
      "earbuds",
      "speakers",
      "air-fryers",
    ];
  }

  const validItems = catalog.filter(
    (item) => typeof item.msrp_twd === "number" && item.msrp_twd > 0
  );

  // 挑選不同品類商品，讓總價 <= targetBudget 且盡量貼近預算
  const selected: AiCatalogItem[] = [];
  const usedCats = new Set<string>();
  let remainingBudget = targetBudget;

  const pickBestUnder = (
    candidates: AiCatalogItem[],
    maxAllowed: number,
    idealPrice: number
  ): AiCatalogItem | null => {
    const feasible = candidates.filter(
      (c) => (c.msrp_twd ?? Infinity) <= maxAllowed && !selected.some((s) => s.id === c.id)
    );
    if (feasible.length === 0) return null;
    feasible.sort(
      (a, b) =>
        Math.abs((a.msrp_twd ?? 0) - idealPrice) -
        Math.abs((b.msrp_twd ?? 0) - idealPrice)
    );
    return feasible[0];
  };

  // 先從偏好品類依序挑選，預留後續品項的最低緩衝額度
  const orderedCats = [
    ...preferredCats,
    ...Array.from(new Set(validItems.map((i) => i.categoryId))).filter(
      (c) => !preferredCats.includes(c)
    ),
  ];

  for (let slot = 0; slot < targetCount; slot++) {
    const slotsLeftAfter = targetCount - slot - 1;
    const minReserve = slotsLeftAfter * 690;
    const maxForSlot = Math.max(690, remainingBudget - minReserve);
    const idealForSlot = Math.round(remainingBudget / (slotsLeftAfter + 1));

    let chosen: AiCatalogItem | null = null;
    for (const catId of orderedCats) {
      if (usedCats.has(catId)) continue;
      const catItems = validItems.filter((i) => i.categoryId === catId);
      const candidate = pickBestUnder(catItems, maxForSlot, idealForSlot);
      if (candidate) {
        chosen = candidate;
        break;
      }
    }

    // 若不重複品類已找不到，放寬至所有站內平價商品
    if (!chosen) {
      chosen = pickBestUnder(validItems, maxForSlot, idealForSlot);
    }
    if (!chosen) break;

    selected.push(chosen);
    usedCats.add(chosen.categoryId);
    remainingBudget -= chosen.msrp_twd ?? 0;
  }

  const totalPrice = selected.reduce((sum, i) => sum + (i.msrp_twd ?? 0), 0);
  const leftover = targetBudget - totalPrice;

  return {
    summary: `已從站內真實商品庫規劃 ${selected.length} 款跨品類組合，總參考定價 NT$ ${totalPrice.toLocaleString("zh-TW")}（預算 NT$ ${targetBudget.toLocaleString("zh-TW")}，剩餘 NT$ ${Math.max(0, leftover).toLocaleString("zh-TW")}）。`,
    budgetTwd: targetBudget,
    totalPriceTwd: totalPrice,
    recommendations: selected.map((item) => ({
      category: item.categoryId,
      id: item.id,
      reason: buildShortReason(item, query),
      product: item,
    })),
    source,
  };
}
