// 분양사 본부장 QR 발주(500/1000장)·결제·25개 사원코드 방·동영상 웹푸시 발송요청·예약상담 API (안심보험 구조 이식)
const SUPABASE_URL = process.env.SUPABASE_URL || "https://dcysjuxyjqtvkihdsjvv.supabase.co";
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY || "";

let memorySites = {};

function makeSiteId(siteName) {
  const clean = String(siteName || "default").trim().toLowerCase().replace(/[^a-z0-9가-힣]/g, "_");
  return "presale_site_" + clean.slice(0, 60);
}

function default25Agents() {
  const list = [];
  for (let i = 1; i <= 25; i++) {
    list.push({ code: i, name: `사원 ${i}`, phone: "", scans: 0, leads: 0 });
  }
  return list;
}

async function loadSite(siteId) {
  if (SUPABASE_KEY) {
    try {
      const r = await fetch(`${SUPABASE_URL}/rest/v1/b2b_orders?id=eq.${encodeURIComponent(siteId)}&select=*&limit=1`, {
        headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` }
      });
      if (r.ok) {
        const rows = await r.json();
        if (Array.isArray(rows) && rows[0] && rows[0].address) {
          const parsed = JSON.parse(rows[0].address);
          memorySites[siteId] = parsed;
          return parsed;
        }
      }
    } catch (e) {}
  }
  return memorySites[siteId] || null;
}

async function saveSite(siteId, data) {
  memorySites[siteId] = data;
  if (!SUPABASE_KEY) return false;
  const row = {
    id: siteId,
    company: data.siteName || "분양현장",
    branch: data.builder || "분양본부",
    team: "25사원방",
    managerName: data.directorName || "본부장",
    managerPhone: data.directorPhone || "",
    qty: String(data.qty || 500) + "장",
    qrRange: "25_AGENTS",
    address: JSON.stringify(data),
    orderDate: data.updatedAt || new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 16).replace("T", " "),
    status: data.paymentStatus || "신청접수"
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

async function notifyCeoLms(subject, lines) {
  try {
    const msg = lines.join("\n");
    const r = await fetch("https://www.wooriapt.app/api/send-sms", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        to: "01022864150",
        phone: "01022864150",
        from: "0629524150",
        subject,
        content: msg,
        message: msg,
        type: "LMS"
      })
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
    if (req.query && req.query.sample_stats === "1") {
      const statsId = "sample_stats_wooriapt";
      const stats = (await loadSite(statsId)) || { views: 0, plays: 0, lastAt: "-", history: [] };
      return res.status(200).json({ ok: true, stats });
    }
    if (req.query && req.query.list === "1") {
      let sites = [];
      if (SUPABASE_KEY) {
        try {
          const r = await fetch(`${SUPABASE_URL}/rest/v1/b2b_orders?id=like.presale_site_*&order=orderDate.desc&limit=200`, {
            headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` }
          });
          if (r.ok) {
            const rows = await r.json();
            sites = (rows || []).map(row => {
              try {
                const parsed = row.address ? JSON.parse(row.address) : {};
                return { siteId: row.id, ...parsed };
              } catch (e) {
                return { siteId: row.id, siteName: row.company, directorName: row.managerName, directorPhone: row.managerPhone, paymentStatus: row.status };
              }
            });
          }
        } catch (e) {}
      } else {
        sites = Object.values(memorySites);
      }
      return res.status(200).json({ ok: true, sites });
    }
    const siteName = req.query && req.query.site ? String(req.query.site) : "";
    const siteId = req.query && req.query.siteId ? String(req.query.siteId) : makeSiteId(siteName);
    let data = await loadSite(siteId);
    if (!data && siteName) {
      data = {
        siteId,
        siteName,
        builder: "",
        qty: 500,
        amount: 500000,
        paymentMethod: "계좌이체",
        paymentStatus: "미신청(미리보기)",
        directorName: "",
        directorPhone: "",
        deliveryAddress: "",
        agents: default25Agents(),
        pushRequests: [],
        leads: [],
        updatedAt: new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 16).replace("T", " ")
      };
    }
    return res.status(200).json({ ok: true, siteId, data });
  }

  if (req.method === "POST") {
    try {
      const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});
      const action = String(body.action || "");
      const siteName = String(body.siteName || "").trim();
      const siteId = String(body.siteId || makeSiteId(siteName));
      const nowStr = new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 16).replace("T", " ");

      if (action === "track_sample") {
        const statsId = "sample_stats_wooriapt";
        const stats = (await loadSite(statsId)) || { siteName: "30초샘플통계(우리아파트)", views: 0, plays: 0, lastAt: "-", history: [] };
        const ev = body.event === "play" ? "play" : "view";
        if (ev === "play") stats.plays = (stats.plays || 0) + 1;
        else stats.views = (stats.views || 0) + 1;
        stats.lastAt = nowStr;
        stats.history = stats.history || [];
        stats.history.unshift({ event: ev, page: String(body.page || ""), at: nowStr });
        if (stats.history.length > 20) stats.history = stats.history.slice(0, 20);
        await saveSite(statsId, stats);
        return res.status(200).json({ ok: true, stats });
      }

      if (action === "create_order") {
        const qty = Math.max(1000, Number(body.qty) || 1000);
        const amount = qty * 400;
        const existing = await loadSite(siteId);
        const siteData = existing || {
          siteId,
          siteName,
          builder: String(body.builder || ""),
          agents: default25Agents(),
          pushRequests: [],
          leads: []
        };
        siteData.siteName = siteName || siteData.siteName;
        siteData.builder = String(body.builder || siteData.builder || "");
        siteData.qty = qty;
        siteData.amount = amount;
        siteData.paymentMethod = String(body.paymentMethod || "계좌이체");
        siteData.paymentStatus = siteData.paymentMethod === "카드결제" ? "결제요청(카드)" : "입금확인중(방개설완료)";
        siteData.directorName = String(body.directorName || "");
        siteData.directorPhone = String(body.directorPhone || "");
        siteData.deliveryAddress = String(body.deliveryAddress || "");
        siteData.updatedAt = nowStr;

        const dbSaved = await saveSite(siteId, siteData);
        const smsOk = await notifyCeoLms("[분양사 QR·전용방 신청]", [
          "[우리아파트 분양사 QR 및 전용방 개설]",
          "■ 현장: " + siteData.siteName + (siteData.builder ? " (" + siteData.builder + ")" : ""),
          "• 수량/금액: " + qty + "장 / " + amount.toLocaleString() + "원 (사원코드 25개)",
          "• 결제수단: " + siteData.paymentMethod,
          "• 본부장: " + (siteData.directorName || "-") + " (" + (siteData.directorPhone || "-") + ")",
          "• 배송지: " + (siteData.deliveryAddress || "-"),
          "▶ 전용방: https://www.wooriapt.app/presale-room?site=" + encodeURIComponent(siteData.siteName)
        ]);
        return res.status(200).json({ ok: true, dbSaved, smsOk, siteId, data: siteData });
      }

      if (action === "approve_payment") {
        const siteData = await loadSite(siteId);
        if (!siteData) return res.status(200).json({ ok: false, message: "현장을 찾을 수 없습니다." });
        siteData.paymentStatus = String(body.paymentStatus || "입금확인완료");
        siteData.updatedAt = nowStr;
        const dbSaved = await saveSite(siteId, siteData);
        return res.status(200).json({ ok: true, dbSaved, data: siteData });
      }

      if (action === "save_agents") {
        const siteData = (await loadSite(siteId)) || {
          siteId, siteName, builder: "", qty: 1000, amount: 400000,
          paymentMethod: "계좌이체", paymentStatus: "방개설완료",
          directorName: "", directorPhone: "", deliveryAddress: "",
          agents: default25Agents(), pushRequests: [], leads: []
        };
        if (Array.isArray(body.agents) && body.agents.length === 25) {
          siteData.agents = body.agents;
        }
        siteData.updatedAt = nowStr;
        const dbSaved = await saveSite(siteId, siteData);
        return res.status(200).json({ ok: true, dbSaved, data: siteData });
      }

      if (action === "charge_wallet") {
        const siteData = (await loadSite(siteId)) || {
          siteId, siteName, builder: "", qty: 1000, amount: 400000,
          paymentMethod: "계좌이체", paymentStatus: "운영중",
          directorName: "", directorPhone: "", deliveryAddress: "",
          walletBalance: 0,
          agents: default25Agents(), pushRequests: [], leads: []
        };
        const chargeAmt = Math.max(0, Number(body.amount || 0));
        siteData.walletBalance = (siteData.walletBalance || 0) + chargeAmt;
        siteData.updatedAt = nowStr;
        const dbSaved = await saveSite(siteId, siteData);
        const smsOk = await notifyCeoLms("[분양사 본부장 일괄충전]", [
          "[우리아파트 분양사 본부장 웹푸시 일괄충전]",
          "■ 현장: " + siteData.siteName,
          "• 충전 금액: " + chargeAmt.toLocaleString() + "원 (현재 잔액: " + siteData.walletBalance.toLocaleString() + "원)",
          "• 본부장: " + (siteData.directorName || "-") + " (" + (siteData.directorPhone || "-") + ")"
        ]);
        return res.status(200).json({ ok: true, dbSaved, smsOk, data: siteData });
      }

      if (action === "request_push" || action === "send_bulk_push") {
        const siteData = (await loadSite(siteId)) || {
          siteId, siteName, builder: "", qty: 1000, amount: 400000,
          paymentMethod: "계좌이체", paymentStatus: "방개설완료",
          directorName: "", directorPhone: "", deliveryAddress: "",
          walletBalance: 0,
          agents: default25Agents(), pushRequests: [], leads: []
        };
        const selectedRooms = Array.isArray(body.selectedRooms) && body.selectedRooms.length > 0
          ? body.selectedRooms.map(Number)
          : (siteData.agents || []).map(a => a.code);
        const totalScans = (siteData.agents || [])
          .filter(a => selectedRooms.includes(a.code))
          .reduce((s, a) => s + (a.scans || 0), 0);
        const cost = totalScans * 120;
        if (cost > 0 && (siteData.walletBalance || 0) < cost) {
          return res.status(200).json({ ok: false, insufficient: true, needed: cost, balance: siteData.walletBalance || 0 });
        }
        siteData.walletBalance = Math.max(0, (siteData.walletBalance || 0) - cost);
        const reqItem = {
          id: "pr_" + Date.now(),
          date: nowStr,
          title: String(body.title || "30초 모델하우스 영상 웹푸시 발송"),
          memo: String(body.memo || ""),
          videoUrl: String(body.videoUrl || "/modelhouse-sample-30s.mp4"),
          videoName: String(body.videoName || ""),
          targetCount: totalScans,
          unitPrice: 120,
          cost,
          status: "발송완료 (" + totalScans + "명 · " + cost.toLocaleString() + "원 차감)"
        };
        siteData.pushRequests = siteData.pushRequests || [];
        siteData.pushRequests.unshift(reqItem);
        siteData.updatedAt = nowStr;
        const dbSaved = await saveSite(siteId, siteData);
        const inboxUrl = "https://www.wooriapt.app/presale-inbox?site=" + encodeURIComponent(siteData.siteName) + "&direct=1&video=" + encodeURIComponent(reqItem.videoUrl || "/modelhouse-sample-30s.mp4");
        const targetPhones = new Set();
        const testPh = String(body.testPhone || "01022864150").replace(/\D/g, "");
        if (/^010\d{8}$/.test(testPh)) targetPhones.add(testPh);
        (siteData.leads || []).forEach(l => {
          if (selectedRooms.includes(Number(l.agentNo))) {
            const p = String(l.customerPhone || "").replace(/\D/g, "");
            if (/^010\d{8}$/.test(p)) targetPhones.add(p);
          }
        });
        const msgText = [
          "[" + siteData.siteName + "] " + reqItem.title,
          reqItem.memo ? reqItem.memo : "30초 모델하우스 영상을 바로 확인해 보세요.",
          "▶ 30초 동영상 바로보기: " + inboxUrl
        ].join("\n");
        let sentPhones = 0;
        let lastErr = "";
        for (const ph of targetPhones) {
          try {
            const sr = await fetch("https://www.wooriapt.app/api/send-sms", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                phone: ph,
                subject: ("[" + siteData.siteName + "] 30초 모델하우스").slice(0, 40),
                content: msgText,
                type: "LMS"
              })
            });
            const sj = await sr.json().catch(() => ({}));
            if (sr.ok && sj.ok) sentPhones++;
            else lastErr = sj.message || ("HTTP " + sr.status);
          } catch (e) {
            lastErr = String(e.message || e);
          }
        }
        return res.status(200).json({ ok: true, dbSaved, smsOk: sentPhones > 0, sentPhones, smsError: lastErr, sentCount: totalScans, cost, data: siteData });
      }

      if (action === "register_qr" || action === "submit_lead") {
        const siteData = (await loadSite(siteId)) || {
          siteId, siteName, builder: "", qty: 1000, amount: 400000,
          paymentMethod: "계좌이체", paymentStatus: "운영중",
          directorName: "", directorPhone: "", deliveryAddress: "",
          agents: default25Agents(), pushRequests: [], leads: []
        };
        const agentNo = Math.min(25, Math.max(1, Number(body.agent || 1)));
        const ag = siteData.agents.find(a => a.code === agentNo);

        if (action === "register_qr") {
          if (ag) ag.scans = (ag.scans || 0) + 1;
          siteData.updatedAt = nowStr;
          const dbSaved = await saveSite(siteId, siteData);
          return res.status(200).json({ ok: true, dbSaved, agentNo });
        }

        if (action === "submit_lead") {
          if (ag) ag.leads = (ag.leads || 0) + 1;
          const lead = {
            id: "ld_" + Date.now(),
            date: nowStr,
            agentNo,
            agentName: ag ? ag.name : `사원 ${agentNo}`,
            customerName: String(body.customerName || "").trim(),
            customerPhone: String(body.customerPhone || "").trim(),
            visitDate: String(body.visitDate || "빠른상담희망"),
            carNumber: String(body.carNumber || "").trim()
          };
          siteData.leads = siteData.leads || [];
          siteData.leads.unshift(lead);
          siteData.updatedAt = nowStr;
          const dbSaved = await saveSite(siteId, siteData);
          await notifyCeoLms("[분양 예약상담 접수]", [
            "[30초 영상·수신함 방문예약 접수]",
            "■ 현장: " + siteData.siteName,
            "• 담당사원: " + lead.agentName + " (코드 #" + agentNo + ")",
            "• 고객: " + lead.customerName + " (" + lead.customerPhone + ")",
            "• 방문희망: " + lead.visitDate
          ]);
          return res.status(200).json({ ok: true, dbSaved, lead });
        }
      }

      return res.status(400).json({ ok: false, message: "Invalid action" });
    } catch (err) {
      return res.status(500).json({ ok: false, error: String(err.message || err) });
    }
  }

  return res.status(405).json({ ok: false, message: "Method not allowed" });
};
