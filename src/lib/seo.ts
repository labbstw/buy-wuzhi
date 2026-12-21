import type { CategorySchema, Product } from "@/types/catalog";
import { formatCurrencyTwd, formatSpecValue } from "./format";

export interface ProductInsight {
  label: string;
  summary: string;
  highlight: string;
}

export interface SeoGuideFaq {
  q: string;
  a: string;
}

export interface SeoGuideConfig {
  slug: string;
  categoryId: string;
  badge: string;
  title: string;
  h1: string;
  description: string;
  intro: string;
  buyingChecklist: string[];
  filterQuery: string;
  matches: (product: Product) => boolean;
  faqs: SeoGuideFaq[];
}

export interface VsPair {
  categoryId: string;
  slug: string;
  a: Product;
  b: Product;
}

/** 計算商品規格完整度（0~1），作為防止稀薄頁被收錄的品質門檻 */
export function getSpecCompleteness(
  product: Product,
  schema: CategorySchema
): number {
  if (schema.fields.length === 0) return 1;
  let filled = 0;
  for (const field of schema.fields) {
    const v = product.specs[field.id];
    if (v !== null && v !== undefined && v !== "") {
      filled++;
    }
  }
  return filled / schema.fields.length;
}

/** 計算單一商品在同品類中的真實排名與百分位，產出獨家數據原創洞察 */
export function computeProductInsights(
  product: Product,
  peers: Product[],
  schema: CategorySchema
): ProductInsight[] {
  const insights: ProductInsight[] = [];
  const total = peers.length;
  if (total < 3) return insights;

  // 1. 價位帶定位
  if (typeof product.msrp_twd === "number") {
    const priced = peers
      .map((p) => p.msrp_twd)
      .filter((v): v is number => typeof v === "number")
      .sort((a, b) => a - b);
    if (priced.length >= 3) {
      const cheaperOrEqual = priced.filter((v) => v <= product.msrp_twd!).length;
      const pct = Math.round((cheaperOrEqual / priced.length) * 100);
      const tier =
        pct <= 30
          ? "平價入門區間"
          : pct <= 70
          ? "主流中階價位"
          : "高階旗艦價位";
      insights.push({
        label: "價位定位",
        highlight: tier,
        summary: `在 BUY物網收錄的 ${priced.length} 款同品類型號中，參考定價 ${formatCurrencyTwd(
          product.msrp_twd
        )} 屬於${tier}（低於 ${Math.max(0, 100 - pct)}% 機型）。`,
      });
    }
  }

  // 2. 依 Schema 挑選具方向性的核心數值指標計算排名（精準區分並列、級距型規格與優於比例）
  const DISCRETE_TIER_FIELDS = new Set([
    "energy_efficiency_grade",
    "capacity_tb",
    "warranty_years",
    "compressor_warranty_years",
    "bays",
    "ports_count",
  ]);

  const rankedFields = schema.fields
    .filter((f) => f.type === "number" && f.betterDirection)
    .slice(0, 5);

  for (const field of rankedFields) {
    const val = product.specs[field.id];
    if (typeof val !== "number" || Number.isNaN(val)) continue;
    if (field.id === "usb_c_pd_watts" && val === 0) continue;

    const validVals = peers
      .map((p) => p.specs[field.id])
      .filter((v): v is number => typeof v === "number" && !Number.isNaN(v));
    if (validVals.length < 4) continue;

    const strictlyBetter =
      field.betterDirection === "higher"
        ? validVals.filter((v) => v > val).length
        : validVals.filter((v) => v < val).length;
    const strictlyWorse =
      field.betterDirection === "higher"
        ? validVals.filter((v) => v < val).length
        : validVals.filter((v) => v > val).length;
    const tiedCount = validVals.filter((v) => v === val).length;
    const rank = strictlyBetter + 1;
    const outperformPct = Math.round((strictlyWorse / validVals.length) * 100);
    const valText = formatSpecValue(val, field);
    const lowCoverageNote =
      validVals.length < peers.length * 0.4
        ? `（全品類 ${peers.length} 款中僅 ${validVals.length} 款有官方標示）`
        : "";

    // 能源效率分級屬於級距指標，不應標示「前 1%」
    if (field.id === "energy_efficiency_grade") {
      if (val === 1) {
        insights.push({
          label: field.label,
          highlight: "1 級最高節能",
          summary: `能源效率分級達 1 級（最高節能等級），在 ${validVals.length} 款有標示該規格的同品類機型中共有 ${tiedCount} 款達同級水準。`,
        });
      }
      if (insights.length >= 4) break;
      continue;
    }

    // 離散級距規格（如 SSD 容量 4TB、保固年限等）並列最高時改用級距描述
    if (DISCRETE_TIER_FIELDS.has(field.id)) {
      if (strictlyBetter === 0) {
        insights.push({
          label: field.label,
          highlight: tiedCount > 1 ? "站內最高級距" : "同品類第 1 名",
          summary:
            tiedCount > 1
              ? `${field.label}達 ${valText}，為站內 ${validVals.length} 款有標示機型中的最高級距（共 ${tiedCount} 款並列，優於 ${outperformPct}% 機型）${lowCoverageNote}。`
              : `${field.label}達 ${valText}，在 ${validVals.length} 款有標示機型中名列第 1 名${lowCoverageNote}。`,
        });
      } else if (outperformPct >= 65) {
        insights.push({
          label: field.label,
          highlight: `優於 ${outperformPct}% 機型`,
          summary: `${field.label}達 ${valText}，在 ${validVals.length} 款有標示機型中並列第 ${rank} 名（共 ${tiedCount} 款同級，優於 ${outperformPct}% 機型）${lowCoverageNote}。`,
        });
      }
      if (insights.length >= 4) break;
      continue;
    }

    // 一般連續數值規格：以「嚴格小於它」計算「優於 X% 機型」，並明示並列台數
    if (strictlyBetter === 0 || outperformPct >= 65) {
      if (tiedCount > 1) {
        insights.push({
          label: field.label,
          highlight:
            strictlyBetter === 0
              ? `並列最高（${tiedCount} 款）`
              : `優於 ${outperformPct}% 機型`,
          summary: `${field.label}達 ${valText}，在 ${validVals.length} 款有標示該規格的同品類機型中並列第 ${rank} 名（共 ${tiedCount} 款並列，優於 ${outperformPct}% 機型）${lowCoverageNote}。`,
        });
      } else {
        insights.push({
          label: field.label,
          highlight:
            rank === 1 ? "同品類第 1 名" : `優於 ${outperformPct}% 機型`,
          summary: `${field.label}達 ${valText}，在 ${validVals.length} 款有標示該規格的同品類機型中名列第 ${rank} 名（優於 ${outperformPct}% 機型）${lowCoverageNote}。`,
        });
      }
    }
    if (insights.length >= 4) break;
  }

  return insights;
}

/** 自動選出同品類高搜尋價值的「A vs B」靜態比較配對 */
export function getTopVsPairs(
  categoryId: string,
  products: Product[],
  maxPairs = 20
): VsPair[] {
  // 優先挑選有發售年份、參考定價且較熱門的同價位帶競品（不同型號、相近價差）
  const eligible = products
    .filter((p) => typeof p.msrp_twd === "number" && p.msrp_twd > 0)
    .slice(0, 24);

  const pairs: VsPair[] = [];
  const seen = new Set<string>();

  for (let i = 0; i < eligible.length; i++) {
    const a = eligible[i];
    // 找價差在 35% 以內、不同品牌優先的最強競品
    const candidates = eligible
      .slice(i + 1)
      .filter((b) => {
        if (!a.msrp_twd || !b.msrp_twd) return false;
        const ratio = Math.abs(a.msrp_twd - b.msrp_twd) / Math.max(a.msrp_twd, b.msrp_twd);
        return ratio <= 0.35;
      })
      .sort((x, y) => {
        const xDiffBrand = x.brand !== a.brand ? 0 : 1;
        const yDiffBrand = y.brand !== a.brand ? 0 : 1;
        if (xDiffBrand !== yDiffBrand) return xDiffBrand - yDiffBrand;
        return (
          Math.abs((x.msrp_twd ?? 0) - (a.msrp_twd ?? 0)) -
          Math.abs((y.msrp_twd ?? 0) - (a.msrp_twd ?? 0))
        );
      });

    for (const b of candidates.slice(0, 2)) {
      const sortedIds = [a.id, b.id].sort();
      const slug = `${sortedIds[0]}-vs-${sortedIds[1]}`;
      if (seen.has(slug)) continue;
      seen.add(slug);
      pairs.push({
        categoryId,
        slug,
        a: sortedIds[0] === a.id ? a : b,
        b: sortedIds[0] === a.id ? b : a,
      });
      if (pairs.length >= maxPairs) return pairs;
    }
  }

  return pairs;
}

export const SEO_GUIDES: SeoGuideConfig[] = [
  {
    slug: "quiet-grade-1",
    categoryId: "dehumidifiers",
    badge: "臥室首選",
    title: "2026 安靜一級能效除濕機推薦｜低噪音 36dB 以下＋貨物稅減免總整理",
    h1: "2026 安靜一級能效除濕機推薦清單",
    description:
      "精選台灣市售最低運轉噪音 36dB 以下、符合一級能效與貨物稅退稅的安靜除濕機，完整比較分貝數、變頻壓縮機、水箱容量與社群評價避雷重點。",
    intro:
      "想在臥室夜間邊睡邊開除濕機，最關鍵的指標就是「最低運轉分貝（建議 ≦ 36 dB）」與「是否搭載變頻壓縮機」。下方已從 BUY物網資料庫自動篩選出所有符合一級能效且靜音表現優異的市售機型，並同步標示可申請的節能家電貨物稅減免金額。",
    buyingChecklist: [
      "臥室過夜建議挑選最低噪音 ≦ 36 dB 的機型，變頻壓縮機在達標後降頻更安靜。",
      "日除濕量 9～11.9L 可退稅 NT$900，達 12L 以上直接領滿 NT$1,200 貨物稅減免。",
      "若不想半夜滿水逼逼叫，建議挑選水箱 4.5L 以上或支援連續排水的機種。",
    ],
    filterQuery: "energy_efficiency_grade=1&noise_db_min_max=36",
    matches: (p) =>
      p.specs.energy_efficiency_grade === 1 &&
      typeof p.specs.noise_db_min === "number" &&
      p.specs.noise_db_min <= 36,
    faqs: [
      {
        q: "臥室用除濕機噪音幾分貝（dB）才算安靜？",
        a: "一般室內安靜環境約 30～35 dB，建議選擇最低運轉噪音在 36 dB 以下的除濕機（特別是雙變頻機型），開啟睡眠或低風速模式時較不易影響入睡。",
      },
      {
        q: "一級能效除濕機貨物稅減免可以退多少錢？",
        a: "依台灣財政部節能家電貨物稅減免規定，1～2 級能效除濕機：未達 9L/日退 NT$500、9L 以上未達 12L/日退 NT$900、12L/日以上退 NT$1,200。",
      },
      {
        q: "變頻除濕機跟定頻除濕機差在哪裡？",
        a: "變頻壓縮機能依濕度動態調整轉速，在接近目標濕度時低頻運轉，體感噪音與共振異音明顯較小，也更適合長時間開機的臥室與潮濕地區。",
      },
    ],
  },
  {
    slug: "clothes-drying",
    categoryId: "dehumidifiers",
    badge: "梅雨季乾衣",
    title: "2026 室內乾衣＋連續排水除濕機推薦｜10L 以上梅雨季防霉首選",
    h1: "2026 室內乾衣＋連續排水除濕機推薦",
    description:
      "租屋族與小家庭室內晾衣必看！嚴選支援專屬乾衣模式、可外接連續排水管、日除濕量 10L 以上的一級能效除濕機規格評比。",
    intro:
      "台灣北部與梅雨季常連下數週雨，室內晾衣最怕衣物乾不了產生霉味。本清單篩選具備「烘衣／乾衣模式」、「支援連續排水」且「日除濕量 ≧ 10L」的實用機型，搭配循環扇可在數小時內快速乾衣。",
    buyingChecklist: [
      "乾衣用途建議至少 10L/日以上，6L 小機型面對整竿衣物容易除太慢。",
      "支援連續排水可把水管直接引至浴室排水孔，出門一整天也不怕水箱滿水停機。",
      "具備萬向輪與除菌離子（如 nanoe X / Plasmacluster）可大幅降低衣物悶臭味。",
    ],
    filterQuery: "clothes_drying_mode=true&continuous_drainage=true&daily_capacity_l_min=10",
    matches: (p) =>
      p.specs.clothes_drying_mode === true &&
      p.specs.continuous_drainage === true &&
      typeof p.specs.daily_capacity_l === "number" &&
      p.specs.daily_capacity_l >= 10,
    faqs: [
      {
        q: "用除濕機乾衣會很耗電嗎？",
        a: "相較傳統加熱型烘衣機，一級能效壓縮機式除濕機功率多在 180W～280W 左右，連續開 4 小時電費通常不到 1 度電，省電又不傷衣料。",
      },
      {
        q: "除濕機乾衣要怎麼擺放效率最高？",
        a: "建議將衣物移至密閉浴室或小房間，除濕機置於衣物下方偏側邊（切勿讓滴水直接落入出風口），並搭配循環扇吹送氣流，乾衣速度可快一倍。",
      },
    ],
  },
  {
    slug: "large-space-16l",
    categoryId: "dehumidifiers",
    badge: "大坪數主力",
    title: "2026 大坪數 16L 以上除濕機推薦｜客廳、透天與林口基隆潮濕區必備",
    h1: "2026 大坪數 16L 以上除濕機規格推薦",
    description:
      "專為 18 坪以上大客廳、開放式空間及基隆、林口、汐止等重度潮濕區整理，對比 16L～25L 大容量除濕機的水箱、噪音與變頻規格。",
    intro:
      "空間坪數大或居住在靠海、靠山潮濕區，若買小公升數除濕機只會讓壓縮機整天滿載運轉卻降不下濕度。直接挑選 16L/日以上大除濕量機型，不僅降濕快、全數享有 NT$1,200 最高退稅，且多標配 5L 以上大水箱與萬向輪。",
    buyingChecklist: [
      "基本估算公式為「1 坪約對應 0.8～1 公升/日」，20 坪空間建議直上 16L～20L。",
      "大公升數機身普遍達 16～18 kg，務必確認有 360 度萬向輪方便跨房間推行。",
      "若客廳同時有空污或過敏需求，可考慮整合 HEPA 濾網的清淨除濕二合一機型。",
    ],
    filterQuery: "daily_capacity_l_min=16",
    matches: (p) =>
      typeof p.specs.daily_capacity_l === "number" &&
      p.specs.daily_capacity_l >= 16,
    faqs: [
      {
        q: "買太大公升數的除濕機放小房間會怎樣嗎？",
        a: "不會有負面影響，反而降濕速度更快、壓縮機更快進入待機省電狀態；唯一要注意的是大機型的機身體積與重量較佔空間。",
      },
    ],
  },
  {
    slug: "macbook-usbc-65w",
    categoryId: "monitors",
    badge: "Mac 辦公創作",
    title: "2026 MacBook 外接 4K Type-C 65W+ 供電螢幕推薦｜單線直連規格比較",
    h1: "2026 MacBook 單線 65W+ 供電 4K 螢幕推薦",
    description:
      "精選支援 USB-C 65W～96W 反向供電與 4K UHD 高解析度的外接螢幕，完整比較 DCI-P3 色域、KVM 切換器與支架可調性。",
    intro:
      "MacBook Air／Pro 搭配外接螢幕，最俐落的桌面解法就是「USB-C 一線通」：一條線同時輸出 4K 畫面、傳送 USB 周邊訊號並幫筆電充電。本頁自動篩選所有 4K 解析度且 Type-C 供電達 65W 以上的市售型號。",
    buyingChecklist: [
      "MacBook Air 選 65W 供電即夠用；MacBook Pro 14/16 吋重度剪片建議挑 90W～96W。",
      "macOS 在 27 吋 4K（縮放 2x 模擬 1080p 或 1440p）下字體最銳利，遠勝 2K 螢幕。",
      "若同時有公司 Windows 筆電與個人 Mac，強烈建議挑選內建 KVM 切換器的機型。",
    ],
    filterQuery: "usb_c_pd_watts_min=65&resolution=4K+UHD+(3840x2160)",
    matches: (p) =>
      p.specs.resolution === "4K UHD (3840x2160)" &&
      typeof p.specs.usb_c_pd_watts === "number" &&
      p.specs.usb_c_pd_watts >= 65,
    faqs: [
      {
        q: "MacBook 接外接螢幕一定要買 4K 嗎？",
        a: "強烈建議！macOS 已取消非 Retina 螢幕的次像素反鋸齒，在 27 吋 2K 螢幕上字體會偏模糊，上 4K 解析度才能呈現細膩銳利的文字效果。",
      },
      {
        q: "Type-C 65W 跟 90W 供電實務上差在哪？",
        a: "文書寫程式時 65W 足以維持多數 MacBook 滿電；若使用 MacBook Pro 進行 4K 剪輯、編譯或跑 AI 模型，90W～96W 能確保高速運算時不掉電。",
      },
    ],
  },
  {
    slug: "oled-240hz-gaming",
    categoryId: "monitors",
    badge: "電競旗艦",
    title: "2026 OLED／QD-OLED 240Hz 電競螢幕推薦｜0.03ms 面板與防烙印保固對比",
    h1: "2026 OLED／QD-OLED 240Hz 旗艦電競螢幕推薦",
    description:
      "完整比較台灣市售 OLED 與 QD-OLED 高刷新率電競螢幕，整理雙模 480Hz、亮面／霧面抗反光差異、DP 2.1、HDMI 2.1 與各廠烙印保固年限。",
    intro:
      "第 3 代 QD-OLED 與雙模 WOLED 已經成為頂級電競與 HDR 畫質的絕對標竿。自發光像素帶來 0.03ms 近乎零殘影的動態清晰度與無限對比度，選購時請特別留意「環境光反光特性（亮面 vs 霧面）」與「台灣原廠是否提供 3 年防烙印保固」。",
    buyingChecklist: [
      "QD-OLED 色彩飽和度略勝，但強光直射下黑位微偏紫；霧面 WOLED 抗反光佳，適合明亮書房。",
      "台灣市場目前 ASUS ROG、MSI、Dell Alienware、GIGABYTE 均主打 3 年含烙印保固。",
      "兼顧 MacBook 辦公與電競者，可優先選擇內建 90W Type-C 與 KVM 的 32 吋 4K 旗艦。",
    ],
    filterQuery: "panel_type=OLED,QD-OLED&refresh_rate_hz_min=240",
    matches: (p) =>
      (p.specs.panel_type === "OLED" || p.specs.panel_type === "QD-OLED") &&
      typeof p.specs.refresh_rate_hz === "number" &&
      p.specs.refresh_rate_hz >= 240,
    faqs: [
      {
        q: "OLED 螢幕拿來日常文書上網會很容易烙印嗎？",
        a: "新款 OLED 螢幕皆內建像素偏移、靜態標誌調暗與定期像素清理機制，搭配隱藏工作列與深色主題，正常混用數年不易烙印，加上 3 年防烙印保固風險已大幅降低。",
      },
      {
        q: "DP 1.4 跟 DP 2.1 跑 4K 240Hz 肉眼看得出差別嗎？",
        a: "DP 1.4 透過 DSC 視覺無損壓縮跑 4K 240Hz，絕大多數人肉眼無法分辨畫質差異；DP 2.1（UHBR20）的優勢是免壓縮與切視窗黑屏時間更短。",
      },
    ],
  },
  {
    slug: "ps5-hdmi21-4k",
    categoryId: "monitors",
    badge: "主機玩家",
    title: "2026 PS5／Xbox 主機 4K 144Hz HDMI 2.1 螢幕推薦｜滿血 VRR 規格對比",
    h1: "2026 PS5／主機用 HDMI 2.1 4K 螢幕推薦",
    description:
      "專為 PS5、PS5 Pro 與 Xbox Series X 玩家篩選，列出所有具備 4K 解析度、120Hz 以上高刷與原生 HDMI 2.1 連接埠的熱門螢幕。",
    intro:
      "要讓 PS5／Xbox Series X 完整開啟 4K 120Hz、VRR 可變更新率與 ALLM 自動低延遲，螢幕必須具備「原生 HDMI 2.1」。本清單篩選所有 4K 120Hz+ 且配備 HDMI 2.1 的機型，並標示是否內建喇叭方便主機直連出聲。",
    buyingChecklist: [
      "若同時接 PS5 與電腦／Switch，建議挑選具備 2 組 HDMI 2.1 的螢幕免頻繁拔插。",
      "主機玩家若不想外接音響，可優先看內建喇叭（特別是 2.1 聲道或螢幕發聲技術）機種。",
      "追求震撼 HDR 光影可直上 OLED 或 DisplayHDR 600／1000 等級機種。",
    ],
    filterQuery: "resolution=4K+UHD+(3840x2160)&hdmi_2_1_ports_min=1&refresh_rate_hz_min=120",
    matches: (p) =>
      p.specs.resolution === "4K UHD (3840x2160)" &&
      typeof p.specs.hdmi_2_1_ports === "number" &&
      p.specs.hdmi_2_1_ports >= 1 &&
      typeof p.specs.refresh_rate_hz === "number" &&
      p.specs.refresh_rate_hz >= 120,
    faqs: [
      {
        q: "PS5 接螢幕一定要有內建喇叭嗎？",
        a: "不一定，大多數螢幕背面有 3.5mm 音源孔可外接桌上型喇叭，或直接使用 PS5 手把／無線耳機輸出；但若想極簡桌面，挑內建喇叭款最省事。",
      },
    ],
  },
  {
    slug: "budget-under-10k",
    categoryId: "dehumidifiers",
    badge: "高 CP 值入門",
    title: "2026 萬元以下一級能效除濕機推薦｜租屋套房小資省電首選",
    h1: "2026 萬元內高 CP 值一級能效除濕機推薦",
    description:
      "預算 1 萬元以內也能買到台灣一級能效除濕機！完整比較 6L～12L 入門高銷量機型的水箱容量、運轉噪音、貨物稅減免與全機保固年限。",
    intro:
      "小資族與租屋族挑選除濕機，最在意「預算控制在萬元內」、「一級能效省電且可領貨物稅退稅 NT$500～1,200」。下方已從 BUY物網資料庫自動篩選出所有參考定價 NT$10,000 以下且達一級能效的市售型號。",
    buyingChecklist: [
      "5～8 坪套房選 6L～8L 輕巧機型即可；9～13 坪建議挑 10L～12L（退稅多 NT$400～700）。",
      "平價入門款較常出現全機保固僅 1 年的機型，在意售後建議優先看 3 年全機保固款。",
      "若打算放在床邊過夜，務必比較最低噪音（dB），避免貪便宜買到高噪音定頻機。",
    ],
    filterQuery: "energy_efficiency_grade=1&price_max=10000",
    matches: (p) =>
      p.specs.energy_efficiency_grade === 1 &&
      typeof p.msrp_twd === "number" &&
      p.msrp_twd <= 10000,
    faqs: [
      {
        q: "萬元以下的除濕機也能申請貨物稅退稅嗎？",
        a: "可以！只要符合經濟部能源效率 1 級或 2 級，不論售價高低皆可依日除濕量級距申請 NT$500、NT$900 或 NT$1,200 退稅。",
      },
      {
        q: "租屋小套房 6L 除濕機夠用嗎？",
        a: "若房間在 5～8 坪以內且主要用於維持室內乾爽，6L 機型體積輕巧非常夠用；若頻繁在室內大量晾衣，建議直上 10L 以上機型效率更高。",
      },
    ],
  },
  {
    slug: "kvm-work-gaming",
    categoryId: "monitors",
    badge: "雙機一鍵切換",
    title: "2026 內建 KVM 切換器 4K 螢幕推薦｜MacBook 辦公＋桌機電競一鍵切換",
    h1: "2026 內建 KVM 切換器 4K 螢幕推薦清單",
    description:
      "一套鍵盤滑鼠同時控制公司筆電與家用桌機！精選內建硬體 KVM 切換器的 4K 辦公與電競螢幕，對比 Type-C 供電瓦數、更新率與面板類型。",
    intro:
      "居家辦公（WFH）與雙機玩家最討厭桌面兩套鍵鼠打架。選擇內建硬體 KVM 切換器的 4K 螢幕，只需一條 Type-C 接筆電、一條 DP/HDMI 接桌機，按一下螢幕快捷鍵就能同步切換畫面與鍵盤滑鼠。",
    buyingChecklist: [
      "確認 KVM 搭配的 USB-C 是否具備 65W～90W 反向供電，才真正做到單線俐落桌面。",
      "兼顧 3A 遊戲與 FPS 者可直上 144Hz～240Hz 電競 KVM 螢幕；純辦公與寫程式選 60Hz IPS Black 最護眼。",
    ],
    filterQuery: "kvm_switch=true&resolution=4K+UHD+(3840x2160)",
    matches: (p) =>
      p.specs.kvm_switch === true &&
      p.specs.resolution === "4K UHD (3840x2160)",
    faqs: [
      {
        q: "螢幕內建 KVM 切換器怎麼接線？",
        a: "電腦 A（例如筆電）直接用一條全功能 USB-C 線連螢幕即可同時傳畫面、充電與接鍵鼠；電腦 B（例如桌機）則接 HDMI/DP 影像線加上一條 USB-B/USB-C 上行線，鍵盤滑鼠插在螢幕背後的 USB 孔即可一鍵切換。",
      },
    ],
  },
  {
    slug: "flight-safe",
    categoryId: "power-banks",
    badge: "出國登機必備",
    title: "2026 可上飛機行動電源推薦｜符合民航 100Wh 規範＋快充規格比較",
    h1: "2026 可上飛機行動電源推薦清單（符合民航規定）",
    description:
      "出國旅遊、日本韓國自由行必看！篩選容量 27,000mAh（100Wh）以內、符合國際民航登機隨身攜帶規範的行動電源，完整比較輸出瓦數、Qi2 磁吸與自帶線規格。",
    intro:
      "依國際民航與台灣各航空公司規定，行動電源必須「隨身手提上機、禁止託運」，且單顆額定能量不得超過 100Wh（換算 3.7V 鋰電池約 27,000mAh）。下方從 BUY物網資料庫篩選出所有符合登機容量上限的市售型號，涵蓋輕薄磁吸、自帶線與筆電高瓦數快充款。",
    buyingChecklist: [
      "登機前務必確認機身外殼有清楚標示「Wh（瓦時）」或「mAh 與電壓」，未標示容易在安檢被沒收。",
      "日韓旅遊多數航空公司要求登機期間將行動電源置於隨身包或前方座位袋，且航程中禁止使用或充電。",
      "日常手機補電選 10,000mAh（約 37Wh）最輕便；需幫 MacBook／Switch 充電可挑 20,000～25,000mAh（≦ 92.5Wh）高瓦數款。",
    ],
    filterQuery: "capacity_mah_max=27000",
    matches: (p) =>
      typeof p.specs.capacity_mah === "number" &&
      p.specs.capacity_mah > 0 &&
      p.specs.capacity_mah <= 27000,
    faqs: [
      {
        q: "行動電源容量多少 mAh 以內可以直接帶上飛機？",
        a: "國際民航免申報上限為 100Wh，以常見鋰電池額定電壓 3.7V 換算約為 27,000mAh。常見的 5,000mAh、10,000mAh、20,000mAh、24,000mAh 與 25,000mAh 皆符合 100Wh 內規定（限手提隨身攜帶，不可託運）。",
      },
      {
        q: "搭飛機可以帶幾顆行動電源？",
        a: "多數航空公司（如長榮、華航、星宇、虎航）針對 100Wh 以下行動電源允許每人隨身攜帶多顆（常見上限 2～20 顆不等，視各航司最新公告為準），出發前建議再次確認所搭航班規定。",
      },
      {
        q: "出國要選自帶線還是 Qi2 磁吸行動電源？",
        a: "若同時要充手機、耳機與 Wi-Fi 機，自帶 USB-C 線款充電效率最高且發熱低；iPhone 用戶若重視邊走邊拍不卡線，Qi2 磁吸款最俐落。",
      },
    ],
  },
  {
    slug: "countertop-renter",
    categoryId: "dishwashers",
    badge: "租屋免改裝",
    title: "2026 免安裝桌上型洗碗機推薦｜租屋族免改廚櫃、烘乾技術與容量比較",
    h1: "2026 免安裝桌上型／租屋族洗碗機推薦清單",
    description:
      "租屋族與小家庭救星！嚴選台灣市售免改廚櫃的桌上型洗碗機，完整比較可洗人份數、獨立熱風／自動開門烘乾技術與官方參考定價。",
    intro:
      "租屋處不能鑽孔改裝廚櫃，也能享受飯後免洗碗的快樂！桌上型洗碗機可直接放置於流理台面，部分支援手動加水箱或簡易水龍頭轉接，搬家時還能整台帶走。下方已為您篩選站內所有「桌上型（免改廚櫃）」機型。",
    buyingChecklist: [
      "購買前先量好流理台「深度、寬度與上方吊櫃高度」，預留開門角度與進排水管空間。",
      "2～3 人小家庭建議至少選 4～6 人份以上，才能同時放入湯鍋與大盤子。",
      "台灣氣候潮濕，建議優先挑選具備「獨立熱風烘乾」或「自動開門排濕」的機型，碗盤才不會有水珠悶味。",
    ],
    filterQuery: "install_type=%E6%A1%8C%E4%B8%8A%E5%9E%8B%EF%BC%88%E5%85%8D%E6%94%B9%E5%BB%9A%E6%AB%83%EF%BC%89",
    matches: (p) => p.specs.install_type === "桌上型（免改廚櫃）",
    faqs: [
      {
        q: "免安裝桌上型洗碗機真的不用接進水管嗎？",
        a: "桌上型洗碗機分為「手動水箱加水式（完全免接進水管，只需把排水管放入水槽）」與「水龍頭分水閥接管式（免鑽孔，退租可復原）」，兩種都非常適合租屋族。",
      },
      {
        q: "桌上型洗碗機洗得乾淨嗎？耗水耗電嗎？",
        a: "桌上型洗碗機透過 70°C 左右高溫高壓水柱搭配洗碗粉去油，潔淨度普遍優於手洗，且單次洗程僅耗約 5～10 公升水，比手洗更省水。",
      },
    ],
  },
  {
    slug: "ps5-pcie4",
    categoryId: "ssds",
    badge: "PS5 擴充必看",
    title: "2026 PS5 擴充 PCIe 4.0 SSD 推薦｜7000MB/s 讀寫、TBW 壽命與散熱片對比",
    h1: "2026 PS5 擴充／高速 PCIe 4.0 NVMe SSD 推薦",
    description:
      "符合 Sony PS5 官方 5500MB/s 以上讀取標準的 M.2 PCIe 4.0 NVMe SSD 完整整理，對比連續讀寫速度、TBW 寫入壽命、TLC 顆粒、獨立 DRAM 快取與保固。",
    intro:
      "PS5 原廠內建空間裝幾款 3A 大作就滿了！Sony 官方建議擴充 SSD 須為 M.2 2280 PCIe Gen4 x4 介面、連續讀取 ≧ 5,500 MB/s 並搭配散熱片。下方直接篩選出所有遠超 PS5 官方門檻的高速 PCIe 4.0 SSD。",
    buyingChecklist: [
      "PS5 安裝 M.2 SSD 務必搭配散熱片（可直購原廠散熱片版，或裸碟另購百元薄型 PS5 專用散熱片）。",
      "優先挑選 TLC 顆粒＋獨立 DRAM 快取＋5 年保固的型號，大型遊戲更新寫入時較不容易掉速。",
      "2TB 是目前每 TB 單價最划算的甜蜜點，約可同時存放 15～25 款主流 3A 遊戲。",
    ],
    filterQuery: "form_factor=M.2+NVMe+PCIe+4.0&read_speed_mbps_min=5500",
    matches: (p) =>
      p.specs.form_factor === "M.2 NVMe PCIe 4.0" &&
      typeof p.specs.read_speed_mbps === "number" &&
      p.specs.read_speed_mbps >= 5500,
    faqs: [
      {
        q: "PS5 擴充 SSD 一定要買原廠散熱片版嗎？",
        a: "不一定要買原廠散熱片版，但安裝進 PS5 時一定要加裝散熱片。預算導向可買無散熱片裸碟＋自行加裝符合 PS5 高度限制（總高 ≦ 11.25mm）的鋁質散熱片；懶人首選則直購原廠散熱片版最省事。",
      },
      {
        q: "讀取 7000MB/s 跟 7450MB/s 在 PS5 玩遊戲體感有差嗎？",
        a: "實際遊戲載入時間差距通常在 0.5 秒以內，體感幾乎無異；選購時建議更重視「容量（2TB 起跳）」、「TLC 顆粒／TBW 壽命」與「5 年原廠保固」。",
      },
    ],
  },
  {
    slug: "grade-1-inverter",
    categoryId: "air-conditioners",
    badge: "省電退稅首選",
    title: "2026 一級能效變頻冷氣推薦｜高 CSPF 省電指標＋貨物稅減免總整理",
    h1: "2026 一級能效變頻冷氣＋貨物稅減免推薦清單",
    description:
      "夏季吹冷氣不怕電費爆表！整理台灣市售高 CSPF 效率值的一級能效變頻冷氣，完整比較冷房能力 kW、適用坪數、冷暖功能與智慧 App 控制。",
    intro:
      "挑選台灣夏季長時間運轉的變頻冷氣，最客觀的省電指標就是「CSPF（冷氣季節性能因數）」——數值越高代表同樣冷房能力越省電，且符合一級能效還可申請財政部貨物稅減免（最高 NT$2,000）與汰舊換新節能補助（NT$3,000）。",
    buyingChecklist: [
      "基本坪數估算：無西曬／非頂樓約「1 坪對應 0.5～0.6 kW」；若有西曬、頂樓或挑高建議直接加大一級避免低頻跑不動反更耗電。",
      "冷暖變頻機種與純冷氣價差通常不大，冬季寒流來時開啟暖氣比電暖器省電 3 倍以上，非常推薦直上冷暖款。",
      "購買一級能效冷氣記得保留發票與能源效率標示，於期限內線上申請貨物稅退稅與經濟部汰舊換新補助。",
    ],
    filterQuery: "cspf_value_min=5.5",
    matches: (p) =>
      typeof p.specs.cspf_value === "number" && p.specs.cspf_value >= 5.5,
    faqs: [
      {
        q: "冷氣 CSPF 值是什麼？越高越省電嗎？",
        a: "CSPF（冷氣季節性能因數）代表冷氣在整個夏季不同氣溫負載下的綜合能源效率，數值越高代表每度電能產生越多冷房能力，越省電。",
      },
      {
        q: "一級能效變頻冷氣補助與退稅最高可以領多少？",
        a: "符合一級能效的冷氣可申請財政部節能家電貨物稅減免（額定冷氣能力 < 3.6kW 退 NT$1,600、≧ 3.6kW 退 NT$2,000）；若同時符合經濟部住宅家電汰舊換新節能補助（實際資格與預算以當年度公告為準）可再多領 NT$3,000。",
      },
    ],
  },
];

export function getGuidesByCategory(categoryId: string): SeoGuideConfig[] {
  return SEO_GUIDES.filter((g) => g.categoryId === categoryId);
}

export function getGuideBySlug(
  categoryId: string,
  slug: string
): SeoGuideConfig | undefined {
  return SEO_GUIDES.find((g) => g.categoryId === categoryId && g.slug === slug);
}
