const webpush = require("web-push");

const VAPID_PUBLIC = process.env.VAPID_PUBLIC_KEY || "BJRNA3ETFkzxXCct2gBOH95us07VXp8mDSjsoa4AN_R8CHJYgwI19RNSBnIWztxx3v3lEWdFuea7cpIuF_1yo6M";
const VAPID_PRIVATE = process.env.VAPID_PRIVATE_KEY || "pm0euUIicOfQSsy7wUDar-ammkAnEVsKT4yuUfQtUmM";

const SUPABASE_URL = process.env.SUPABASE_URL || "https://dcysjuxyjqtvkihdsjvv.supabase.co";
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY || "";

webpush.setVapidDetails("mailto:admin@wooriapt.app", VAPID_PUBLIC, VAPID_PRIVATE);

let memorySubs = [];

async function loadSubs() {
  if (SUPABASE_KEY) {
    try {
      const r = await fetch(`${SUPABASE_URL}/rest/v1/b2b_orders?id=eq.presale_webpush_subs&select=*&limit=1`, {
        headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` }
      });
      if (r.ok) {
        const rows = await r.json();
        if (Array.isArray(rows) && rows[0] && rows[0].address) {
          const parsed = JSON.parse(rows[0].address);
          if (Array.isArray(parsed)) {
            memorySubs = parsed;
            return parsed;
          }
        }
      }
    } catch (e) {}
  }
  return memorySubs;
}

async function saveSubs(list) {
  memorySubs = list;
  if (!SUPABASE_KEY) return false;
  const row = {
    id: "presale_webpush_subs",
    company: "WEBPUSH_SUBS",
    branch: "VAPID",
    team: "PRESALE",
    managerName: "SYSTEM",
    managerPhone: "01022864150",
    qty: String(list.length),
    qrRange: "WEBPUSH",
    address: JSON.stringify(list),
    orderDate: new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 16).replace("T", " "),
    status: "ACTIVE"
  };
  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/b2b_orders?on_conflict=id`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${SUPABASE_KEY}`,
        Prefer: "resolution=merge-duplicates,return=minimal"
      },
      body: JSON.stringify(row)
    });
    return r.ok;
  } catch (e) {
    return false;
  }
}

module.exports = async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") return res.status(200).end();

  if (req.method === "GET") {
    const subs = await loadSubs();
    return res.status(200).json({
      ok: true,
      publicKey: VAPID_PUBLIC,
      subscribedCount: subs.length,
      phones: subs.map(s => s.phone)
    });
  }

  if (req.method === "POST") {
    try {
      const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});
      const action = String(body.action || "");

      if (action === "subscribe") {
        const phone = String(body.phone || "").replace(/\D/g, "");
        const siteName = String(body.siteName || "롯데캐슬르웨스트").trim();
        const subscription = body.subscription;
        if (!subscription || !subscription.endpoint) {
          return res.status(400).json({ ok: false, message: "유효한 웹푸시 구독 정보가 없습니다." });
        }
        const subs = await loadSubs();
        const filtered = subs.filter(s => s.subscription && s.subscription.endpoint !== subscription.endpoint);
        filtered.unshift({
          phone: phone || "unknown",
          siteName,
          subscription,
          updatedAt: new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 16).replace("T", " ")
        });
        const dbSaved = await saveSubs(filtered.slice(0, 200));
        return res.status(200).json({ ok: true, dbSaved, subscribedCount: filtered.length });
      }

      if (action === "send") {
        const targetPhone = String(body.phone || "").replace(/\D/g, "");
        const title = String(body.title || "30초 모델하우스 영상 도착");
        const text = String(body.body || "터치하시면 30초 모델하우스 영상과 예약 상담이 바로 열립니다 ▶");
        const url = String(body.url || "https://www.wooriapt.app/presale-inbox?direct=1&video=/modelhouse-sample-30s.mp4");

        const subs = await loadSubs();
        const targets = targetPhone ? subs.filter(s => s.phone === targetPhone) : subs;
        if (targets.length === 0) {
          return res.status(200).json({
            ok: false,
            noSubscription: true,
            message: (targetPhone || "해당 기기") + " 번호로 아직 [알림 허용]이 등록되지 않았습니다. 휴대폰에서 등록 페이지(/presale-inbox)를 열어 [알림 허용]을 1번 눌러주세요."
          });
        }

        let sent = 0;
        let failed = 0;
        const alive = [];
        for (const item of subs) {
          const isTarget = !targetPhone || item.phone === targetPhone;
          if (!isTarget) {
            alive.push(item);
            continue;
          }
          try {
            await webpush.sendNotification(item.subscription, JSON.stringify({ title, body: text, url }));
            sent++;
            alive.push(item);
          } catch (err) {
            failed++;
            if (err && (err.statusCode === 404 || err.statusCode === 410)) {
              // expired subscription
            } else {
              alive.push(item);
            }
          }
        }
        if (alive.length !== subs.length) await saveSubs(alive);
        return res.status(200).json({ ok: sent > 0, sent, failed });
      }

      return res.status(400).json({ ok: false, message: "Invalid action" });
    } catch (err) {
      return res.status(500).json({ ok: false, error: String(err.message || err) });
    }
  }

  return res.status(405).json({ ok: false, message: "Method not allowed" });
};
