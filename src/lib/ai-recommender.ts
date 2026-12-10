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

export interface CategoryAiMeta {
  subtitle: string;
  placeholder: string;
  presets: AiPresetScenario[];
}

export function getCategoryAiMeta(
  categoryId: string,
  categoryName?: string
): CategoryAiMeta {
  const name = categoryName || "本品類";
  switch (categoryId) {
    case "dehumidifiers":
      return {
        subtitle: "描述房間坪數、靜音需求、乾衣或預算，快速挑出最適合的除濕機並套用篩選。",
        placeholder: "例：臥室 8 坪要安靜省電、預算一萬內...",
        presets: [
          { id: "dehum-quiet-10k", label: "萬元內臥室極靜音", query: "臥室 8 坪要安靜省電、預算一萬內" },
          { id: "dehum-clothes-tank", label: "梅雨季烘衣大水箱", query: "梅雨季要乾衣模式、大水箱、預算 1.5 萬內" },
          { id: "dehum-large-grade1", label: "大坪數客廳一級能效", query: "大坪數 16 坪以上客廳用、一級能效變頻省電" },
        ],
      };
    case "monitors":
      return {
        subtitle: "描述螢幕尺寸、4K／OLED 面板、Type-C 充電或遊戲更新率，秒篩理想螢幕。",
        placeholder: "例：27 吋 4K 辦公螢幕、要支援 MacBook 65W Type-C 充電...",
        presets: [
          { id: "mon-4k-office-20k", label: "2 萬內護眼辦公 4K", query: "2 萬內辦公文書 4K 螢幕、支援 USB-C 充電" },
          { id: "mon-oled-gaming", label: "高刷電競 OLED 螢幕", query: "電競遊戲高更新率 OLED 螢幕、預算 3 萬內" },
          { id: "mon-kvm-dual", label: "KVM 雙機工作遊戲", query: "需要 KVM 切換器兼顧筆電工作與桌機遊戲" },
        ],
      };
    case "ssds":
      return {
        subtitle: "描述儲存容量（1TB/2TB/4TB）、PS5 擴充、讀寫速度或 TBW 壽命需求。",
        placeholder: "例：PS5 擴充 2TB PCIe 4.0、TLC 顆粒＋獨立 DRAM、預算 5500 內...",
        presets: [
          { id: "ssd-2tb-5k", label: "5 千內高速 2TB 系統碟", query: "預算 5000 內、2TB 高速 PCIe 4.0 系統碟" },
          { id: "ssd-ps5-cp", label: "PS5 擴充高 CP 值首選", query: "PS5 擴充用、預算 6500 內高速 2TB 獨立快取" },
          { id: "ssd-4tb-tbw", label: "創作者 4TB 高壽命 TBW", query: "剪輯備份用 4TB 大容量高寫入壽命" },
        ],
      };
    case "power-banks":
      return {
        subtitle: "描述電池容量、快充瓦數、是否要可上飛機、Qi2 磁吸或自帶線。",
        placeholder: "例：出國可上飛機 10000mAh、要 Qi2 磁吸或自帶線、預算 1500 內...",
        presets: [
          { id: "pb-flight-10k", label: "可上飛機 10000mAh 輕巧", query: "出國可上飛機 10000mAh、輕巧好帶、預算 1500 內" },
          { id: "pb-qi2-magsafe", label: "Qi2 磁吸無線快充", query: "支援 Qi2 MagSafe 磁吸無線充電、iPhone 專用" },
          { id: "pb-laptop-100w", label: "筆電用 100W+ 高瓦數", query: "可充筆電 100W 以上高輸出、20000mAh 以上大容量" },
        ],
      };
    case "dishwashers":
      return {
        subtitle: "描述安裝方式（桌上型免改廚櫃／獨立式）、家庭人份與烘乾需求。",
        placeholder: "例：租屋免改廚櫃桌上型、6 人份以上、要有熱風烘乾...",
        presets: [
          { id: "dw-countertop", label: "租屋免安裝桌上型", query: "租屋免改廚櫃桌上型洗碗機、預算 2.5 萬內" },
          { id: "dw-family-12", label: "4 人家庭大容量獨立式", query: "獨立式 12 人份以上、適合小家庭洗鍋具" },
          { id: "dw-dry-zeolith", label: "沸石／自動開門強烘乾", query: "重視烘乾效果、沸石烘乾或自動開門排濕" },
        ],
      };
    case "air-conditioners":
      return {
        subtitle: "描述空間坪數、冷暖變頻、一級能效 CSPF 省電或智慧聯網需求。",
        placeholder: "例：6 坪臥室一級能效冷暖變頻、CSPF 高省電、預算 4 萬內...",
        presets: [
          { id: "ac-bedroom-6p", label: "4～6 坪臥室省電冷暖", query: "5 坪臥室一級能效冷暖變頻、預算 4 萬內" },
          { id: "ac-living-large", label: "客廳大坪數高冷房", query: "10 坪以上客廳用高冷房 kW 變頻冷氣" },
          { id: "ac-wifi-app", label: "支援手機 App 遠端控制", query: "支援 Wi-Fi App 遠端開機、高 CSPF 省電款" },
        ],
      };
    case "air-purifiers":
      return {
        subtitle: "描述適用坪數、CADR 清淨效率、過敏 HEPA 濾網或夜間靜音需求。",
        placeholder: "例：過敏族臥室 8 坪、HEPA 濾網要安靜、預算 1.2 萬內...",
        presets: [
          { id: "ap-allergy-quiet", label: "過敏臥室極靜音 HEPA", query: "過敏臥室用、安靜低噪音 HEPA 清淨機" },
          { id: "ap-pet-odor", label: "養毛孩除臭大坪數", query: "客廳大坪數除臭、高 CADR 清淨機" },
          { id: "ap-budget-10k", label: "萬元內高 CP 值入門", query: "預算一萬內高 CP 值空氣清淨機" },
        ],
      };
    case "tvs":
      return {
        subtitle: "描述電視尺寸（55/65 吋）、Mini-LED／OLED 面板、120Hz 遊戲或預算。",
        placeholder: "例：65 吋 4K Mini-LED、支援 HDMI 2.1 玩 PS5、預算 4 萬內...",
        presets: [
          { id: "tv-ps5-120hz", label: "PS5 4K 120Hz 遊戲電視", query: "65 吋支援 120Hz 與 HDMI 2.1 玩 PS5" },
          { id: "tv-miniled-oled", label: "高對比 Mini-LED／OLED", query: "追劇看電影首選 Mini-LED 或 OLED 高畫質" },
          { id: "tv-budget-30k", label: "3 萬內高 CP 值大螢幕", query: "預算 3 萬內 55～65 吋 Google TV" },
        ],
      };
    case "keyboards":
      return {
        subtitle: "描述配列（75%/100%）、無線三模、靜音軸體、熱插拔或 Mac 相容需求。",
        placeholder: "例：辦公室用無線三模、支援 Mac 配列、安靜好打、預算 4000 內...",
        presets: [
          { id: "kb-office-mac", label: "Mac 無線三模靜音辦公", query: "支援 Mac 配列、無線三模安靜打字辦公" },
          { id: "kb-hotswap-75", label: "75% 精簡熱插拔機械軸", query: "75% 精簡配列、支援熱插拔機械軸鍵盤" },
          { id: "kb-budget-3k", label: "3 千內高 CP 值機械鍵盤", query: "預算 3000 內高 CP 值無線機械鍵盤" },
        ],
      };
    case "smartwatches":
      return {
        subtitle: "描述手機系統（iOS/Android）、運動 GPS 續航天數、重量或健康監測需求。",
        placeholder: "例：跑馬拉松長續航 GPS、重量輕、預算 1.5 萬內...",
        presets: [
          { id: "sw-run-gps", label: "長續航運動 GPS 跑錶", query: "跑步運動用、長續航精準 GPS 智慧手錶" },
          { id: "sw-daily-light", label: "輕量日常通知＋健康監測", query: "日常配戴輕巧、心率睡眠監測與行動支付" },
          { id: "sw-budget-10k", label: "萬元內高 CP 值首選", query: "預算一萬內高 CP 值智慧手錶" },
        ],
      };
    case "nas":
      return {
        subtitle: "描述硬碟槽數（2-Bay/4-Bay）、2.5G 網速、照片備份或影音剪輯需求。",
        placeholder: "例：家庭照片備份 2-Bay、操作簡單、預算 1.5 萬內...",
        presets: [
          { id: "nas-home-2bay", label: "家庭照片備份入門 2-Bay", query: "家庭手機照片備份、2-Bay 入門預算 1.5 萬內" },
          { id: "nas-4bay-25g", label: "進階 4-Bay 高速 2.5G", query: "4-Bay 大容量擴充、支援 2.5GbE 高速傳輸" },
          { id: "nas-flagship", label: "工作室高擴充旗艦 NAS", query: "多人協作剪輯、高效能擴充旗艦 NAS" },
        ],
      };
    case "projectors":
      return {
        subtitle: "描述亮度流明、4K 解析度、自動對焦梯修、內建 Google TV 或露營攜帶需求。",
        placeholder: "例：租屋房間投影、自動對焦＋內建 Google TV、預算 2.5 萬內...",
        presets: [
          { id: "proj-renter-tv", label: "租屋免接盒 Google TV", query: "租屋房間用、自動對焦＋內建 Google TV" },
          { id: "proj-4k-bright", label: "客廳高亮度 4K 劇院", query: "客廳開燈也能看的高流明 4K 投影機" },
          { id: "proj-portable", label: "露營攜帶內建電池", query: "露營戶外用、輕巧內建電池投影機" },
        ],
      };
    default:
      return {
        subtitle: `用白話描述您的預算、使用情境或重視的 ${name} 規格，快速篩出最適合的站內機型。`,
        placeholder: `例：預算內高 CP 值 ${name}、重視耐用與保固...`,
        presets: [
          { id: "gen-budget", label: `高 CP 值入門 ${name}`, query: `預算親民、高 CP 值入門 ${name} 推薦` },
          { id: "gen-mainstream", label: "主流規格均衡推薦", query: `主流價位規格均衡耐用的 ${name} 推薦` },
          { id: "gen-flagship", label: "頂規旗艦一次到位", query: `不限預算、規格最完整的旗艦 ${name} 推薦` },
        ],
      };
  }
}

export function getCategoryAiPresets(categoryId: string): AiPresetScenario[] {
  return getCategoryAiMeta(categoryId).presets;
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
