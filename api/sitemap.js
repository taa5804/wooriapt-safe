"use strict";

const SUPABASE_URL = "https://dcysjuxyjqtvkihdsjvv.supabase.co";
const SUPABASE_KEY = "sb_publishable_RZBX7u1v8MLBCfEJT0-eRg_jPcIulG2";
const ROWS_PER_SITEMAP = 2000;
const MART_SITEMAP_COUNT = 6;

const WOORI_PAGES_LIST = [
  // [1순위] 우리아파트 안심거래 & 공인중개사 매물등록방 (priority: 1.0)
  { path: "/", priority: "1.0", changefreq: "daily" },
  { path: "/broker-landing", priority: "1.0", changefreq: "daily" },
  { path: "/broker-guide", priority: "1.0", changefreq: "daily" },
  { path: "/broker-signup", priority: "1.0", changefreq: "daily" },
  { path: "/apt", priority: "1.0", changefreq: "daily" },
  { path: "/map", priority: "1.0", changefreq: "daily" },
  { path: "/check", priority: "1.0", changefreq: "daily" },
  { path: "/price", priority: "0.98", changefreq: "daily" },
  { path: "/request", priority: "0.98", changefreq: "daily" },
  { path: "/broker-buyer", priority: "0.96", changefreq: "weekly" },
  { path: "/broker-customer", priority: "0.96", changefreq: "weekly" },
  { path: "/broker-local", priority: "0.96", changefreq: "weekly" },
  { path: "/broker-proposal", priority: "0.96", changefreq: "weekly" },
  { path: "/broker-sales", priority: "0.96", changefreq: "weekly" },
  { path: "/apt-buy", priority: "0.95", changefreq: "weekly" },
  { path: "/apt-jeonse", priority: "0.95", changefreq: "weekly" },
  { path: "/apt-monthly", priority: "0.95", changefreq: "weekly" },
  { path: "/apt-find", priority: "0.95", changefreq: "weekly" },
  { path: "/apt-condition", priority: "0.95", changefreq: "weekly" },

  // [2순위] 점포·상가 안심딜 & 상권분석 지도 (priority: 0.92)

  // [3순위] 알라딘맘콕 분양·미분양 매칭 플랫폼 (priority: 0.85)

  // [4순위] 동네마트 플랫폼 (priority: 0.75)
  { path: "/mart-price", priority: "0.2", changefreq: "monthly" },
  { path: "/mart-customer", priority: "0.2", changefreq: "monthly" },
  { path: "/mart-promotion", priority: "0.2", changefreq: "monthly" },
  { path: "/mart-db", priority: "0.2", changefreq: "monthly" },
  { path: "/app-install", priority: "0.70", changefreq: "weekly" }
];

const ANSIM_PAGES_LIST = [
  // [1순위 & 2순위] 안심딜 & 우리아파트 안심거래 & 공인중개사 매물등록방 (priority: 1.0 ~ 0.95)
  { path: "/", priority: "1.0", changefreq: "daily" },
  { path: "/home", priority: "1.0", changefreq: "daily" },
  { path: "/broker-landing", priority: "1.0", changefreq: "daily" },
  { path: "/broker-guide", priority: "1.0", changefreq: "daily" },
  { path: "/broker-signup", priority: "1.0", changefreq: "daily" },
  { path: "/tools-center", priority: "1.0", changefreq: "daily" },
  { path: "/apt", priority: "0.95", changefreq: "daily" },
  { path: "/map", priority: "0.95", changefreq: "daily" },
  { path: "/price", priority: "0.95", changefreq: "daily" },
  { path: "/request", priority: "0.95", changefreq: "daily" },
  { path: "/broker-buyer", priority: "0.92", changefreq: "weekly" },
  { path: "/broker-customer", priority: "0.92", changefreq: "weekly" },
  { path: "/broker-local", priority: "0.92", changefreq: "weekly" },
  { path: "/broker-proposal", priority: "0.92", changefreq: "weekly" },
  { path: "/broker-sales", priority: "0.92", changefreq: "weekly" },

  // [3순위] 알라딘맘콕 분양·미분양 매칭 플랫폼 (priority: 0.85)
  { path: "/sale-detail", priority: "0.95", changefreq: "daily" },

  // [4순위] 동네마트 플랫폼 (priority: 0.75)
  { path: "/mart-price", priority: "0.2", changefreq: "monthly" },
  { path: "/app-install", priority: "0.70", changefreq: "weekly" }
];

module.exports = async function handler(req, res) {
  if (req.method !== "GET" && req.method !== "HEAD") {
    return res.status(405).send("Method Not Allowed");
  }

  const rawHost = (req && req.headers && req.headers.host) ? String(req.headers.host).toLowerCase() : "";
  const isAnsim = rawHost.includes("ansimdeal.com");
  const isMartDomain = rawHost.includes("wooriapt.ai.kr");
  const reqHost = isAnsim ? "www.ansimdeal.com" : isMartDomain ? "wooriapt.ai.kr" : "www.wooriapt.app";
  const SITE_ORIGIN = "https://" + reqHost;
  const lastmod = new Date().toISOString().split("T")[0];

  if (req.query && req.query.mode === "rss") {
    const pubDate = new Date().toUTCString();
    const rssList = [
      { path: "/", title: "우리아파트 안심거래 | 아파트 매매·전세 복비 50% 반값 직거래 매칭", desc: "전세사기·중개사고 걱정 없는 우리아파트 안심거래! 전국 아파트 실거래가 비교 및 복비 50% 반값 안심 매칭." },
      { path: "/apt", title: "우리아파트 실거래가 조회·매칭기 | 복비 50% 반값 안심거래", desc: "국토교통부 실거래가 기반 전국 아파트 시세 조회 및 매수·임차 희망조건 1:1 매칭." },
      { path: "/map", title: "우리아파트 안심거래 지도 | 단지 터치식 전평형 실거래", desc: "전국 아파트 단지 터치식 전평형 실거래가 지도 조회." },
      { path: "/broker-landing", title: "공인중개사 매물 10개 무료등록방 · 매수요청 매칭 | 우리아파트", desc: "전국 매수·임차 희망조건 확인 및 공인중개사 동별 매물 10개 무료 등록방." },
      { path: "/apt-buy", title: "아파트 매수·매매 희망조건 등록 | 수수료 50% 반값 계약", desc: "원하는 아파트 단지·예산·평형 등록 시 복비 50% 반값 매칭." },
      { path: "/apt-jeonse", title: "아파트 전세 구하기·전세사기 예방 안심매칭 | 수수료 50% 절약", desc: "전세사기 예방 팩트체크 및 전세 복비 50% 반값 매칭." },
      { path: "/apt-monthly", title: "아파트 월세·반전세 구하기 | 보증금·월세 맞춤 매칭 & 수수료 50%", desc: "아파트 월세·반전세 희망조건 맞춤 매칭 및 복비 50% 절감." },
      { path: "/check", title: "우리동네아파트 | 허위매물·팔린매물 1초 팩트체크", desc: "국토교통부 실거래 DB 대조로 허위매물·이미 팔린 매물을 1초 만에 확인." },
      { path: "/broker-guide", title: "안심거래 이용안내 | 우리아파트 안심거래", desc: "우리아파트 안심거래 이용 절차 및 법적 안심 보증 안내." },
      { path: "/request", title: "거래 신청 | 우리아파트 안심거래", desc: "아파트 매매·전세·월세 희망조건 간편 등록 및 1:1 안심 매칭 신청." }
    ];
    const escXml = (s) => String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
    let itemsXml = "";
    for (const it of rssList) {
      const link = escXml(SITE_ORIGIN + it.path);
      itemsXml += `  <item>\n    <title>${escXml(it.title)}</title>\n    <link>${link}</link>\n    <guid isPermaLink="true">${link}</guid>\n    <description>${escXml(it.desc)}</description>\n    <pubDate>${pubDate}</pubDate>\n  </item>\n`;
    }
    res.setHeader("Content-Type", "application/xml; charset=utf-8");
    res.setHeader("Cache-Control", "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400");
    return res.status(200).send(
      '<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0">\n<channel>\n' +
      '  <title>우리아파트 안심거래</title>\n' +
      `  <link>${SITE_ORIGIN}/</link>\n` +
      '  <description>전국 아파트 실거래가 조회 및 중개수수료 50% 반값 안심거래 매칭 플랫폼</description>\n' +
      '  <language>ko</language>\n' +
      `  <lastBuildDate>${pubDate}</lastBuildDate>\n` +
      itemsXml +
      '</channel>\n</rss>'
    );
  }

  if (req.query && req.query.mode === "pages") {
    const list = isAnsim ? ANSIM_PAGES_LIST : WOORI_PAGES_LIST;
    let urlItems = "";
    for (const item of list) {
      const escapedLoc = (SITE_ORIGIN + item.path).replace(/&/g, "&amp;");
      urlItems +=
        "  <url>\n" +
        "    <loc>" + escapedLoc + "</loc>\n" +
        "    <lastmod>" + lastmod + "</lastmod>\n" +
        "    <changefreq>" + item.changefreq + "</changefreq>\n" +
        "    <priority>" + item.priority + "</priority>\n" +
        "  </url>\n";
    }
    res.setHeader("Content-Type", "application/xml; charset=utf-8");
    res.setHeader("Cache-Control", "public, max-age=0, s-maxage=604800, stale-while-revalidate=2592000");
    return res.status(200).send(
      '<?xml version="1.0" encoding="UTF-8"?>\n' +
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
      urlItems +
      '</urlset>'
    );
  }

  try {
    let totalCount = 21437;
    try {
      const response = await fetch(
        SUPABASE_URL + "/rest/v1/safe_apartments?select=%EB%8B%A8%EC%A7%80%EB%AA%85&limit=1",
        {
          headers: {
            apikey: SUPABASE_KEY,
            Authorization: "Bearer " + SUPABASE_KEY,
            Prefer: "count=exact"
          }
        }
      );
      if (response.ok) {
        const contentRange = response.headers.get("content-range") || "";
        const parsed = Number(contentRange.split("/").pop());
        if (parsed > 0) totalCount = parsed;
      }
    } catch (_) {}

    const pages = Math.max(1, Math.ceil(totalCount / ROWS_PER_SITEMAP));

    // 노출 순위: 1순위 안심거래·부동산업자 -> 2순위 안심딜 -> 3순위 알라딘맘콕(pages-sitemap 내 포함) -> 4순위 마트
    const sitemapUrls = [
      SITE_ORIGIN + "/pages-sitemap.xml",
      SITE_ORIGIN + "/broker-sitemap.xml"
    ];

    if (!isMartDomain) {
      for (let page = 1; page <= pages; page += 1) {
        sitemapUrls.push(SITE_ORIGIN + "/sitemaps/apartments-" + page + ".xml");
      }
    } else {
      for (let m = 1; m <= MART_SITEMAP_COUNT; m += 1) {
        sitemapUrls.push(SITE_ORIGIN + "/sitemaps/marts-" + m + ".xml");
      }
    }

    const sitemapItems = sitemapUrls
      .map(function(loc) {
        return (
          "  <sitemap>\n" +
          "    <loc>" + loc + "</loc>\n" +
          "    <lastmod>" + lastmod + "</lastmod>\n" +
          "  </sitemap>"
        );
      })
      .join("\n");

    res.setHeader("Content-Type", "application/xml; charset=utf-8");
    res.setHeader("Cache-Control", "public, max-age=0, s-maxage=604800, stale-while-revalidate=2592000");

    return res.status(200).send(
      '<?xml version="1.0" encoding="UTF-8"?>\n' +
      '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
      sitemapItems + "\n" +
      "</sitemapindex>"
    );
  } catch (error) {
    console.error("SITEMAP INDEX ERROR:", error);
    return res.status(500).send("Sitemap error");
  }
};
