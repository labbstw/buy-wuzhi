import type { Product } from "@/types/catalog";

export interface GiftTierConfig {
  id: string;
  label: string;
  budgetHint: string;
  description: string;
  minPrice: number;
  maxPrice: number;
  categoryIds: string[];
  maxItems: number;
}

export interface GiftGuideFaq {
  q: string;
  a: string;
}

export interface GiftGuideConfig {
  slug: string;
  badge: string;
  title: string;
  h1: string;
  description: string;
  keywords: string[];
  intro: string;
  tips: string[];
  tiers: GiftTierConfig[];
  faqs: GiftGuideFaq[];
}

export const GIFT_GUIDES: GiftGuideConfig[] = [
  {
    slug: "christmas-gifts-2026",
    badge: "聖誕交換禮物",
    title: "2026 聖誕禮物推薦：要買什麼聖誕禮物？交換禮物 3C 實用清單（500～5,000元）",
    h1: "2026 聖誕禮物推薦：要買什麼聖誕禮物最不踩雷？3C 實用預算攻略",
    description:
      "還在煩惱要買什麼聖誕禮物？BUY物網從 3,000+ 款台灣市售 3C 與質感小家電中，依 1,000 元交換禮物、3,000 元實用送禮、5,000 元質感進階分級整理，男女通用絕不踩雷。",
    keywords: [
      "聖誕禮物推薦",
      "要買什麼聖誕禮物",
      "2026 聖誕交換禮物",
      "交換禮物 500 1000 3C",
      "男女通用聖誕禮物",
      "實用聖誕禮物推薦",
    ],
    intro:
      "每年 12 月最頭痛的就是「要買什麼聖誕禮物」與「辦公室交換禮物怎麼挑才不雷」。與其送容易積灰塵的擺飾或挑香味的香氛，3C 配件與質感生活小家電（如氮化鎵快充、磁吸行動電源、無線滑鼠、藍牙喇叭、降噪耳機）不分男女、收到當天就能派上用場，是 PTT 與 Dcard 公認安全牌。",
    tips: [
      "交換禮物（NT$500–1,000）優先挑「每人每天必用」的 GaN 氮化鎵快充頭、輕薄行動電源或靜音滑鼠，零尺寸與喜好風險。",
      "送同事／朋友（NT$1,000–3,000）可鎖定防水藍牙喇叭、機械鍵盤、USB 麥克風或降噪真無線耳機，拆開瞬間體面度最高。",
      "送另一半或重要親友（NT$3,000–6,000）建議選大廠主動降噪耳機、電子書閱讀器、智慧手錶或質感蒸氣烤麵包機，實用又顯用心。",
    ],
    tiers: [
      {
        id: "exchange-1k",
        label: "NT$1,000 以內｜辦公室交換禮物安全牌",
        budgetHint: "NT$400 – NT$1,000",
        description: "千元內人人用得到的快充、行動電源與滑鼠，送男女同事都不尷尬。",
        minPrice: 350,
        maxPrice: 1050,
        categoryIds: ["gan-chargers", "power-banks", "mice", "fans", "webcams-mics"],
        maxItems: 6,
      },
      {
        id: "practical-3k",
        label: "NT$1,000 – NT$3,000｜朋友聚會高人氣實用禮",
        budgetHint: "NT$1,000 – NT$3,000",
        description: "預算拉到兩三千元，能買到質感藍牙喇叭、機械鍵盤與大廠快充行動電源。",
        minPrice: 1051,
        maxPrice: 3200,
        categoryIds: ["speakers", "keyboards", "power-banks", "headphones", "mice", "gan-chargers"],
        maxItems: 6,
      },
      {
        id: "premium-6k",
        label: "NT$3,000 – NT$6,500｜送另一半／摯友質感首選",
        budgetHint: "NT$3,000 – NT$6,500",
        description: "降噪耳機、電子書閱讀器、運動相機與質感小家電，拆禮物驚喜感滿分。",
        minPrice: 3201,
        maxPrice: 6800,
        categoryIds: ["headphones", "speakers", "e-readers", "smartwatches", "toaster-ovens", "coffee-machines"],
        maxItems: 6,
      },
    ],
    faqs: [
      {
        q: "要買什麼聖誕交換禮物（500～1000元）最不會被嫌雷？",
        a: "千元內最安全的選擇是「通用型 3C 消耗／必備品」，例如 30W–65W GaN 氮化鎵多孔快充頭、通過 BSMI 認證的輕薄行動電源、或是靜音無線滑鼠。這類產品不挑手機系統（iPhone 與 Android 皆可用）也不挑性別，幾乎不可能被轉送。",
      },
      {
        q: "送男生或送女生聖誕禮物，3C 類怎麼挑不出錯？",
        a: "送男生可優先考慮無線電競滑鼠、機械鍵盤、高瓦數行動電源或主動降噪耳機；送女生則推薦外型簡約的防水藍牙喇叭（如 Marshall、Bose）、輕量智慧手錶、電子書閱讀器或日系蒸氣烤麵包機，兼顧顏值與日常實用性。",
      },
      {
        q: "預算 3,000 元左右買什麼聖誕禮物最有面子？",
        a: "NT$2,500–3,500 是 3C 送禮的黃金帶，可以買到一線品牌的入門降噪耳機、防水攜帶式藍牙喇叭、無線機械鍵盤或 65W 以上筆電級行動電源，品牌辨識度高、包裝精緻且實用期長達數年。",
      },
      {
        q: "怎麼快速依自己的預算搭配多份聖誕禮物？",
        a: "可直接使用 BUY物網首頁的「AI 跨品類智慧選」，輸入例如「聖誕禮物預算 5,000 元買 3 份」，系統會直接從站內 3,000+ 款真實機型自動配好總價不超標的清單。",
      },
    ],
  },
  {
    slug: "year-end-party-prizes",
    badge: "尾牙春酒採購",
    title: "2026 尾牙禮品推薦：尾牙買什麼獎品最有面子？福委會 3C 家電採購清單",
    h1: "2026 尾牙禮品與抽獎獎品推薦：福委會 3C 家電分級採購攻略",
    description:
      "福委會煩惱尾牙買什麼禮品？BUY物網整理 2026 台灣尾牙與春酒最受員工歡迎的 3C 家電獎項清單，從普獎 1,000 元、三獎 3,000 元、二獎 8,000 元到頭獎破萬旗艦機一次規劃。",
    keywords: [
      "尾牙禮品推薦",
      "尾牙買什麼禮品",
      "尾牙抽獎獎品推薦",
      "福委會尾牙採購",
      "2026 尾牙家電推薦",
      "春酒禮品推薦",
    ],
    intro:
      "對公司福委會與採購窗口來說，挑選尾牙禮品最怕「預算花下去了，員工抽到卻一臉問號」。根據台灣職場社群歷年票選，最受歡迎的尾牙抽獎實體獎項清一色集中在「高品牌辨識度 3C」與「買了會捨不得自己下手的生活家電」——例如 Apple／Sony 耳機、一級能效除濕機、掃拖機器人、氣炸鍋、電競螢幕與藍牙喇叭。",
    tips: [
      "普獎／參加獎（NT$800–2,000）挑多孔快充、行動電源、無線滑鼠或吹風／小家電，體積小好帶回家且人人用得到。",
      "三獎／二獎（NT$3,000–10,000）是氣氛關鍵，首推大廠降噪耳機、Marshall／JBL 喇叭、空氣清淨機、氣炸鍋或智慧手錶，台上唸出品牌就有歡呼聲。",
      "頭獎／特獎（NT$12,000 以上）務必選旗艦認知度高的機型：iPhone／iPad、MacBook、Dyson 吸塵器、一級能效大坪數除濕機、4K 螢幕或旗艦掃拖機器人。",
    ],
    tiers: [
      {
        id: "tier-consolation",
        label: "普獎／安慰獎（NT$800 – NT$2,500）",
        budgetHint: "NT$800 – NT$2,500",
        description: "大量採購好控預算、抽到絕不嫌棄的實用 3C 與桌面好物。",
        minPrice: 800,
        maxPrice: 2500,
        categoryIds: ["power-banks", "gan-chargers", "mice", "fans", "keyboards", "toaster-ovens"],
        maxItems: 6,
      },
      {
        id: "tier-third-second",
        label: "三獎／二獎（NT$3,000 – NT$10,000）",
        budgetHint: "NT$3,000 – NT$10,000",
        description: "最能炒熱尾牙氣氛的中高階獎項：降噪耳機、氣炸鍋、喇叭、清淨機與螢幕。",
        minPrice: 3000,
        maxPrice: 10000,
        categoryIds: ["headphones", "speakers", "air-fryers", "air-purifiers", "smartwatches", "monitors"],
        maxItems: 6,
      },
      {
        id: "tier-grand-prize",
        label: "頭獎／壓軸大獎（NT$12,000 – NT$35,000）",
        budgetHint: "NT$12,000 – NT$35,000",
        description: "全場尖叫的旗艦 3C 家電：iPad、筆電、掃拖機器人、除濕機與掌機。",
        minPrice: 12000,
        maxPrice: 36000,
        categoryIds: ["dehumidifiers", "robot-vacuums", "tablets", "handheld-consoles", "cordless-vacuums", "laptops", "tvs"],
        maxItems: 6,
      },
    ],
    faqs: [
      {
        q: "公司尾牙預算 2 萬元，想買 6 個獎項怎麼分配最划算？",
        a: "建議採「金字塔配比」：頭獎抓 NT$7,000–8,000（如降噪耳機或空氣清淨機）、二獎 2 名各 NT$3,000–3,500（如氣炸鍋、藍牙喇叭或機械鍵盤）、普獎 3 名各 NT$1,200–1,800（如行動電源、GaN 快充、無線滑鼠）。你也可直接在首頁「AI 跨品類智慧選」點一鍵「尾牙 2 萬 6 獎項組合」秒出清單。",
      },
      {
        q: "尾牙禮品買什麼最不會踩雷（員工轉賣率最低）？",
        a: "大品牌通用型家電與個人 3C 轉賣率最低：包含除濕機、空氣清淨機、無線吸塵器、降噪耳機、智慧手錶與快充行動電源；反之應避開過於小眾或需要特定安裝條件的大型嵌入式家電。",
      },
      {
        q: "尾牙採購家電需要特別注意保固與運送嗎？",
        a: "大型家電（如除濕機、電視、掃地機器人）建議現場改以「實體提貨券／兌換板」讓中獎同仁填地址宅配到府，並保留公司統編發票影本以利後續原廠保固登錄。",
      },
      {
        q: "福委會可以一次比較多款同價位尾牙獎品嗎？",
        a: "可以，點進任一品類頁勾選 2～4 款候選機型即可開啟並排規格比較表，還能直接貼給主管或福委群組核定預算。",
      },
    ],
  },
  {
    slug: "chinese-new-year-gifts",
    badge: "過年孝親送禮",
    title: "2026 過年送禮與送長輩家電推薦：農曆新年最實用的 3C 孝親禮清單",
    h1: "2026 過年送禮推薦：送父母長輩最實用的家電與 3C 孝親清單",
    description:
      "過年回家送什麼給爸媽最實用？精選操作簡單、真正減輕家務與提升居家健康的除濕機、空氣清淨機、洗碗機、掃地機器人與大螢幕平板推薦。",
    keywords: [
      "過年送禮推薦",
      "送長輩家電推薦",
      "新年孝親禮物",
      "2026 農曆年家電推薦",
      "除舊佈新家電",
    ],
    intro:
      "農曆年前除舊佈新，送長輩禮盒往往放到過期，不如送一台「每天都用得到、真正幫爸媽省力」的實用家電。挑選長輩適用的 3C 家電核心只有三個字：**好操作**（中文實體面板、保養簡單）、**超有感**（除濕乾爽、免手洗碗、大字好閱讀）與**省電耐用**（一級能效＋台灣完善保固）。",
    tips: [
      "優先挑選「台灣售後據點多」的主流品牌（Panasonic、Hitachi、LG、Sharp、Bosch 等），長輩後續維修免煩惱。",
      "除濕機與冷氣記得確認「一級能效」，搭配財政部節能家電貨物稅減免還能再省 NT$500–2,000。",
      "送平板或智慧手錶給爸媽看劇、量血氧心率，大螢幕與長續航比頂級跑分更重要。",
    ],
    tiers: [
      {
        id: "cny-health",
        label: "居家健康必備｜除濕機與空氣清淨機",
        budgetHint: "NT$6,000 – NT$18,000",
        description: "台灣冬季濕冷最實用的孝親首選，一級能效省電又乾爽。",
        minPrice: 5000,
        maxPrice: 20000,
        categoryIds: ["dehumidifiers", "air-purifiers", "humidifiers"],
        maxItems: 6,
      },
      {
        id: "cny-chores",
        label: "解放雙手神器｜洗碗機、掃拖機與無線吸塵器",
        budgetHint: "NT$8,000 – NT$32,000",
        description: "幫爸媽省下每天洗碗掃地彎腰的辛勞，用過就回不去。",
        minPrice: 7000,
        maxPrice: 35000,
        categoryIds: ["dishwashers", "robot-vacuums", "cordless-vacuums", "washing-machines"],
        maxItems: 6,
      },
      {
        id: "cny-entertainment",
        label: "追劇與健康守護｜大螢幕平板、4K 電視與智慧手錶",
        budgetHint: "NT$5,000 – NT$28,000",
        description: "大字好閱讀的追劇平板、客廳大電視與隨時監測心率血氧的智慧手錶。",
        minPrice: 4000,
        maxPrice: 30000,
        categoryIds: ["tablets", "tvs", "smartwatches", "coffee-machines"],
        maxItems: 6,
      },
    ],
    faqs: [
      {
        q: "送長輩哪種家電最不容易被收進儲藏室？",
        a: "「一級能效除濕機」、「輕量化無線吸塵器」與「免安裝桌上型洗碗機」是實用率前三名，因為操作直覺、按一鍵就能開工，且馬上感受得到家裡變乾爽省力。",
      },
      {
        q: "買給爸媽的家電要注意什麼功能？",
        a: "避免必須綁手機 App 才能操作或按鈕全是英文的機種；優先選具備繁體中文面板、萬向滾輪（除濕機）、大水箱與可水洗濾網的型號。",
      },
      {
        q: "過年前買大型家電要提早多久下單？",
        a: "農曆年前 2～3 週物流與冷氣／洗碗機安裝檔期會非常滿，建議至少提早 2 週完成比價與下單，才能確保年前送到家。",
      },
    ],
  },
  {
    slug: "housewarming-appliances",
    badge: "新居入厝送禮",
    title: "2026 新居入厝禮物推薦：搬家送什麼家電最受歡迎？高質感實用清單",
    h1: "2026 新居入厝禮物與搬家必買家電推薦：最受歡迎的 3C 實用清單",
    description:
      "朋友買新房或搬新家，入厝禮送什麼最體面不重複？精選 NT$2,000 到 NT$15,000 的咖啡機、蒸氣烤箱、藍牙喇叭、氣炸鍋與空氣清淨機推薦。",
    keywords: [
      "入厝禮物推薦",
      "新居入厝送什麼",
      "搬家禮物家電",
      "朋友買房送禮推薦",
    ],
    intro:
      "朋友新居落成，送入厝禮的最高境界是「屋主自己還沒買、擺在家裡顏值高、每天都會想到你」。避開屋主早已買齊的冰箱／洗衣機，鎖定「提升生活儀式感的小家電與居家影音」最不容易撞禮！",
    tips: [
      "先側面確認新家裝潢色系（白／木質／黑灰），挑選百搭簡約外型的家電最加分。",
      "多人合資送禮（NT$5,000–15,000）可直上義式咖啡機、聲霸、蒸氣烤箱或旗艦空氣清淨機，比各自送小東西更有記憶點。",
    ],
    tiers: [
      {
        id: "hw-kitchen",
        label: "廚房儀式感｜咖啡機、蒸氣烤箱與氣炸鍋",
        budgetHint: "NT$2,500 – NT$12,000",
        description: "讓新家每天早上充滿咖啡香與現烤麵包香的質感小家電。",
        minPrice: 2000,
        maxPrice: 14000,
        categoryIds: ["coffee-machines", "toaster-ovens", "air-fryers", "blenders"],
        maxItems: 6,
      },
      {
        id: "hw-living",
        label: "客廳質感加分｜藍牙喇叭、聲霸與投影機",
        budgetHint: "NT$3,500 – NT$18,000",
        description: "擺在電視櫃或餐桌本身就是藝術品，朋友來聚會氣氛立刻到位。",
        minPrice: 3000,
        maxPrice: 20000,
        categoryIds: ["speakers", "soundbars", "projectors", "fans"],
        maxItems: 6,
      },
    ],
    faqs: [
      {
        q: "朋友入厝預算 3,000～5,000 元送什麼最體面？",
        a: "推薦日系蒸氣烤麵包機、膠囊咖啡機、質感復古藍牙喇叭（如 Marshall、Bose）或高顏值 DC 循環扇，包裝好看且幾乎每個家庭都用得到。",
      },
      {
        q: "送入厝家電前該先問屋主嗎？",
        a: "建議先簡單問「廚房小家電或清淨機買齊了嗎？」只要避開已購買品類，就能保留驚喜感又不怕重複。",
      },
    ],
  },
  {
    slug: "renter-essentials",
    badge: "租屋族必買",
    title: "2026 租屋族必買 3C 家電推薦：小套房預算 1.5 萬高 CP 值選購清單",
    h1: "2026 租屋族必買家電與 3C 推薦：不佔空間、搬家帶得走的高 CP 值清單",
    description:
      "外宿套房空間有限怎麼挑家電？精選小坪數靜音除濕機、免鑽孔桌上型洗碗機、氣炸鍋、循環扇與 Wi-Fi 路由器，預算 1.5 萬一次配齊。",
    keywords: [
      "租屋族必買家電",
      "套房家電推薦",
      "小空間除濕機推薦",
      "免安裝洗碗機推薦",
    ],
    intro:
      "租屋族挑家電的鐵則是「**體積精巧、免改裝牆面水線、退租搬家輕鬆帶走**」。這份清單針對 5～10 坪套房與雅房，精選台灣租屋族最推的靜音除濕機、免安裝小家電與高 CP 值 3C 配備。",
    tips: [
      "套房最怕潮濕曬不乾衣服：6L–10L 一級能效靜音除濕機搭配小體積循環扇，乾衣速度直接翻倍。",
      "沒有瓦斯爐也能自煮：氣炸鍋、微波爐或小型電烤箱佔地不到半張 A3 紙，外食費省超快。",
    ],
    tiers: [
      {
        id: "renter-air",
        label: "套房防潮乾衣｜靜音除濕機、清淨機與循環扇",
        budgetHint: "NT$1,500 – NT$10,000",
        description: "解決套房無對外窗潮濕悶熱與曬衣困擾的核心組合。",
        minPrice: 1200,
        maxPrice: 10500,
        categoryIds: ["dehumidifiers", "air-purifiers", "fans"],
        maxItems: 6,
      },
      {
        id: "renter-cook",
        label: "免開火自煮與省力｜氣炸鍋、微波爐與免安裝洗碗機",
        budgetHint: "NT$2,000 – NT$14,000",
        description: "免改水線、插電即用的租屋族生活升級神器。",
        minPrice: 1800,
        maxPrice: 15000,
        categoryIds: ["air-fryers", "microwaves", "toaster-ovens", "dishwashers"],
        maxItems: 6,
      },
    ],
    faqs: [
      {
        q: "租屋 6 坪套房除濕機買幾公升最剛好？",
        a: "6～8 坪套房建議挑選日除濕量 6L～10L、一級能效且低速運轉噪音 ≤ 38dB 的機型；若常在室內晾衣服，直上 10L–12L 乾衣效率會明顯更好。",
      },
      {
        q: "租屋不能鑽孔可以裝洗碗機嗎？",
        a: "可以！選擇「免安裝水箱式桌上型洗碗機」，只需手動倒水進水箱、排水管放進水槽即可運作，搬家時整台搬走不傷房東流理台。",
      },
    ],
  },
  {
    slug: "wfh-desk-upgrade",
    badge: "桌面升級指南",
    title: "2026 遠端辦公與書桌升級 3C 推薦：螢幕、鍵盤、滑鼠、視訊麥克風精選",
    h1: "2026 遠端辦公與居家書桌升級 3C 推薦：效率翻倍的桌面配置清單",
    description:
      "在家工作腰痠眼花、會議收音模糊？精選一條線供電 4K Type-C 螢幕、人體工學靜音滑鼠、無線機械鍵盤與 4K 視訊／動圈麥克風推薦。",
    keywords: [
      "遠端辦公裝備推薦",
      "書桌升級 3C 推薦",
      "居家辦公螢幕推薦",
      "工作用無線鍵盤滑鼠",
    ],
    intro:
      "每天坐在電腦前 8 小時以上，投資對的桌面 3C 裝備回報率最高。本清單聚焦「桌面極簡理線（Type-C 一線通）」、「久打不累（人體工學鍵鼠）」與「線上會議專業形象（4K 視訊＋抗噪麥克風）」。",
    tips: [
      "筆電外接螢幕首選具備 65W–90W USB-C PD 供電與內建 KVM 切換器的 27/32 吋 4K IPS 螢幕，一條線同時傳畫面兼充電。",
      "居家開會環境有冷氣或風扇聲，選「動圈式 USB 麥克風」抗背景噪音效果遠勝筆電內建麥克風。",
    ],
    tiers: [
      {
        id: "wfh-display",
        label: "視覺核心｜4K 護眼 Type-C 螢幕與迷你電腦",
        budgetHint: "NT$6,000 – NT$22,000",
        description: "字體銳利不費眼，告別低頭看小筆電螢幕造成的肩頸痠痛。",
        minPrice: 5500,
        maxPrice: 24000,
        categoryIds: ["monitors", "mini-pcs"],
        maxItems: 6,
      },
      {
        id: "wfh-input",
        label: "手感與會議升級｜無線鍵盤、滑鼠、視訊鏡頭與麥克風",
        budgetHint: "NT$1,500 – NT$7,000",
        description: "打造清爽無線桌面與清晰線上會議收音畫質。",
        minPrice: 1500,
        maxPrice: 7500,
        categoryIds: ["keyboards", "mice", "webcams-mics", "headphones"],
        maxItems: 6,
      },
    ],
    faqs: [
      {
        q: "MacBook 外接螢幕 27 吋要選 2K 還是 4K？",
        a: "強烈建議直上 4K（3840×2160）解析度，搭配 macOS HiDPI 縮放文字最清晰銳利，且選擇內建 65W 以上 Type-C 供電的機型即可省去額外帶變壓器。",
      },
      {
        q: "書桌預算 2 萬元怎麼分配升級最有感？",
        a: "建議把 55%～60% 預算放在 27 吋 4K Type-C 螢幕（約 NT$11,000–13,000），剩下 NT$7,000–9,000 補齊人體工學無線滑鼠、矮軸無線機械鍵盤與一顆 USB 視訊鏡頭或麥克風。",
      },
    ],
  },
];

export function getGiftGuide(slug: string): GiftGuideConfig | undefined {
  return GIFT_GUIDES.find((g) => g.slug === slug);
}

/** 從全站真實商品中，依預算與品類挑選多樣化且優先有官方圖的推薦清單（零幻覺） */
export function selectProductsForTier(
  allProducts: Product[],
  tier: GiftTierConfig
): Product[] {
  const catSet = new Set(tier.categoryIds);
  const candidates = allProducts.filter(
    (p) =>
      catSet.has(p.categoryId) &&
      typeof p.msrp_twd === "number" &&
      p.msrp_twd >= tier.minPrice &&
      p.msrp_twd <= tier.maxPrice &&
      p.lifecycleStatus !== "archived"
  );

  // 排序：優先有乾淨官方圖、年份較新、價格落在區間中段
  const midPrice = (tier.minPrice + tier.maxPrice) / 2;
  const sorted = [...candidates].sort((a, b) => {
    const imgA = a.image ? 1 : 0;
    const imgB = b.image ? 1 : 0;
    if (imgA !== imgB) return imgB - imgA;
    const yrA = a.releaseYear ?? 2022;
    const yrB = b.releaseYear ?? 2022;
    if (yrA !== yrB) return yrB - yrA;
    return (
      Math.abs((a.msrp_twd ?? midPrice) - midPrice) -
      Math.abs((b.msrp_twd ?? midPrice) - midPrice)
    );
  });

  // 跨品類與跨品牌輪流挑選，確保每個品類都能露出、不重複品牌洗版
  const picked: Product[] = [];
  const usedIds = new Set<string>();
  const usedBrands = new Map<string, number>();

  // Pass 1: 每個目標品類最多先挑 1 款最具代表性的機型
  for (const catId of tier.categoryIds) {
    if (picked.length >= tier.maxItems) break;
    const match = sorted.find(
      (p) =>
        p.categoryId === catId &&
        !usedIds.has(p.id) &&
        (usedBrands.get(p.brand) ?? 0) < 1
    );
    if (match) {
      picked.push(match);
      usedIds.add(match.id);
      usedBrands.set(match.brand, (usedBrands.get(match.brand) ?? 0) + 1);
    }
  }

  // Pass 2: 若尚未滿 maxItems，補齊其他優質機型
  for (const p of sorted) {
    if (picked.length >= tier.maxItems) break;
    if (usedIds.has(p.id)) continue;
    if ((usedBrands.get(p.brand) ?? 0) >= 2) continue;
    picked.push(p);
    usedIds.add(p.id);
    usedBrands.set(p.brand, (usedBrands.get(p.brand) ?? 0) + 1);
  }

  return picked;
}
