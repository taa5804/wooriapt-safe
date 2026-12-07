// api/daily-price.js - aT 한국농수산식품유통공사(KAMIS) Open-API 실시간 일일 소매 시세 연동
"use strict";

const KAMIS_CERT_KEY = process.env.KAMIS_CERT_KEY || "d9d52275-aea3-42dc-a335-66c62bc26db6";
const KAMIS_CERT_ID = process.env.KAMIS_CERT_ID || "jsy5804";
const KAMIS_URL = `https://www.kamis.or.kr/service/price/xml.do?action=dailySalesList&p_cert_key=${encodeURIComponent(KAMIS_CERT_KEY)}&p_cert_id=${encodeURIComponent(KAMIS_CERT_ID)}&p_returntype=json`;

// 30분 메모리 캐시 (Vercel warm 인스턴스 재사용 시 빠른 응답)
let MEMORY_CACHE = {
  fetchedAt: 0,
  payload: null
};
const CACHE_TTL_MS = 30 * 60 * 1000;

function parseKamisNumber(val) {
  if (typeof val === "number" && Number.isFinite(val)) return Math.round(val);
  if (typeof val === "string") {
    const cleaned = val.replace(/,/g, "").trim();
    if (!cleaned || cleaned === "-") return 0;
    const n = Number(cleaned);
    return Number.isFinite(n) ? Math.round(n) : 0;
  }
  return 0;
}

function cleanProductName(raw) {
  if (!raw || typeof raw !== "string") return "";
  let s = raw.replace(/\(-\)/g, "").trim();
  const parts = s.split("/").map(p => p.trim()).filter(Boolean);
  if (parts.length >= 2 && parts[0] === parts[1]) {
    s = parts[0];
  } else if (parts.length >= 2 && parts[1].startsWith(parts[0])) {
    s = parts.slice(1).join(" ");
  } else if (parts.length >= 2) {
    s = `${parts[0]} (${parts.slice(1).join(" ")})`;
  }
  return s.replace(/\s+/g, " ").trim();
}

function buildTip(cat, rate) {
  if (rate <= -15) return "aT KAMIS 소매 시세 급락 · 이번 주 전단지 메인 특가 강력 추천!";
  if (rate <= -5) return "aT KAMIS 소매 시세 하락세 · 장바구니 미끼 상품 추천";
  if (rate < 0) return "aT KAMIS 소매 시세 소폭 하락 · 데일리 특가 행사 적합";
  if (rate === 0) return "aT KAMIS 소매 시세 보합세 · 안정 단가 유지 품목";
  if (cat === "meat") return "aT KAMIS 축산 시세 상승세 · 사전 매입 단가 확인 권장";
  if (cat === "fish") return "aT KAMIS 수산 시세 상승세 · 대체 어종 행사 참고";
  return "aT KAMIS 농산 시세 상승세 · 산지 출하량 변동 참고";
}

function getKstDateInfo(nowDate) {
  const kstOffset = 9 * 60 * 60 * 1000;
  const kstDate = new Date(nowDate.getTime() + nowDate.getTimezoneOffset() * 60000 + kstOffset);
  const yyyy = kstDate.getFullYear();
  const mm = String(kstDate.getMonth() + 1).padStart(2, "0");
  const dd = String(kstDate.getDate()).padStart(2, "0");
  const hh = String(kstDate.getHours()).padStart(2, "0");
  const mi = String(kstDate.getMinutes()).padStart(2, "0");
  const dayNames = ["일", "월", "화", "수", "목", "금", "토"];
  const dayName = dayNames[kstDate.getDay()];
  return {
    dateKey: `${yyyy}-${mm}-${dd}`,
    dateFormatted: `${yyyy}년 ${parseInt(mm, 10)}월 ${parseInt(dd, 10)}일 (${dayName})`,
    updatedAtFormatted: `${yyyy}년 ${parseInt(mm, 10)}월 ${parseInt(dd, 10)}일 (${dayName}) ${hh}:${mi} aT KAMIS 실시간`
  };
}

async function fetchLiveKamisPrices() {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9000);
  try {
    const resp = await fetch(KAMIS_URL, {
      method: "GET",
      headers: { "User-Agent": "Mozilla/5.0 (compatible; WooriaptPriceBot/1.0)" },
      signal: controller.signal
    });
    if (!resp.ok) throw new Error(`KAMIS HTTP ${resp.status}`);
    const data = await resp.json();
    if (data.error_code !== "000" || !Array.isArray(data.price)) {
      throw new Error(`KAMIS error_code=${data.error_code}`);
    }

    const retailRaw = data.price.filter(
      p => p && p.product_cls_code === "01" && parseKamisNumber(p.dpr1) > 0
    );

    const seen = new Set();
    const items = [];
    for (let i = 0; i < retailRaw.length; i++) {
      const p = retailRaw[i];
      const name = cleanProductName(p.productName || p.item_name || "");
      const unit = (p.unit || "").trim() || "1단위";
      const dedupeKey = `${name}|${unit}`;
      if (!name || seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);

      const cc = String(p.category_code || "");
      const cat = cc === "500" ? "meat" : (cc === "600" ? "fish" : "produce");
      const currNum = parseKamisNumber(p.dpr1);
      const dpr3 = parseKamisNumber(p.dpr3); // 1개월 전
      const dpr2 = parseKamisNumber(p.dpr2); // 1일 전
      const prevNum = dpr3 > 0 ? dpr3 : (dpr2 > 0 ? dpr2 : currNum);
      const prevLabel = dpr3 > 0 ? "1개월 전" : (dpr2 > 0 ? "1일 전" : "직전");
      const rate = prevNum > 0 ? Math.round(((currNum - prevNum) / prevNum) * 100) : 0;

      items.push({
        id: `k${p.productno || i}`,
        cat,
        categoryName: p.category_name || "",
        name,
        unit,
        prevLabel,
        prev: prevNum.toLocaleString("ko-KR") + "원",
        curr: currNum.toLocaleString("ko-KR") + "원",
        rate,
        prevNum,
        currNum,
        latestDay: p.lastest_day || "",
        tip: buildTip(cat, rate)
      });
    }

    // 하락폭이 큰 순서대로 정렬 (소비자·마트 특가 추천 우선)
    items.sort((a, b) => a.rate - b.rate || a.currNum - b.currNum);
    items.forEach((item, idx) => {
      item.rank = idx + 1;
    });

    const latestDay = items.reduce((mx, x) => (x.latestDay && x.latestDay > mx ? x.latestDay : mx), "");
    const kst = getKstDateInfo(new Date());

    return {
      ok: true,
      live: true,
      apiSource: "KAMIS_OPEN_API",
      source: "aT 한국농수산식품유통공사(KAMIS) 공식 실시간 소매 시세 Open-API",
      date: kst.dateFormatted,
      dateKey: latestDay || kst.dateKey,
      updatedAt: kst.updatedAtFormatted,
      totalCount: items.length,
      counts: {
        produce: items.filter(x => x.cat === "produce").length,
        meat: items.filter(x => x.cat === "meat").length,
        fish: items.filter(x => x.cat === "fish").length
      },
      top3: items.slice(0, 3),
      items
    };
  } finally {
    clearTimeout(timer);
  }
}

module.exports = async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  res.setHeader("Cache-Control", "public, max-age=1800, s-maxage=3600, stale-while-revalidate=86400");

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  const force = req.query && (req.query.refresh === "1" || req.query.t);
  const nowMs = Date.now();
  if (!force && MEMORY_CACHE.payload && (nowMs - MEMORY_CACHE.fetchedAt) < CACHE_TTL_MS) {
    return res.status(200).json(MEMORY_CACHE.payload);
  }

  try {
    const payload = await fetchLiveKamisPrices();
    MEMORY_CACHE = { fetchedAt: nowMs, payload };
    return res.status(200).json(payload);
  } catch (err) {
    if (MEMORY_CACHE.payload) {
      return res.status(200).json(MEMORY_CACHE.payload);
    }
    const kst = getKstDateInfo(new Date());
    return res.status(502).json({
      ok: false,
      live: false,
      apiSource: "KAMIS_OPEN_API",
      error: "aT KAMIS 시세 서버 일시 지연: " + (err && err.message ? err.message : "unknown"),
      date: kst.dateFormatted,
      dateKey: kst.dateKey,
      updatedAt: kst.updatedAtFormatted,
      totalCount: 0,
      top3: [],
      items: []
    });
  }
};

module.exports.fetchLiveKamisPrices = fetchLiveKamisPrices;
