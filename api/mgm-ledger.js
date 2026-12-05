export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") return res.status(200).end();

  const SUPABASE_URL = process.env.SUPABASE_URL;
  const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!SUPABASE_URL || !SUPABASE_KEY) {
    return res.status(500).json({ ok: false, message: "서버 환경설정(Supabase)이 필요합니다." });
  }

  const sbHeaders = {
    apikey: SUPABASE_KEY,
    Authorization: "Bearer " + SUPABASE_KEY,
    "Content-Type": "application/json"
  };

  if (req.method === "GET") {
    try {
      const url = SUPABASE_URL + "/rest/v1/property_requests?request_type=in.(MGM_STEP1,MGM_STEP2)&order=created_at.desc&limit=200";
      const r = await fetch(url, { headers: sbHeaders });
      const rows = await r.json();
      if (!r.ok) return res.status(500).json({ ok: false, message: "조회 실패", detail: rows });
      const step1 = [];
      const step2 = [];
      for (const row of (rows || [])) {
        let extra = {};
        try { extra = row.memo ? JSON.parse(row.memo) : {}; } catch (e) {}
        const item = {
          id: row.id,
          request_number: row.request_number,
          created_at: row.created_at,
          platform: row.sido || extra.platform || "",
          region: row.sigungu || extra.region || "",
          director: row.dong || extra.director || "",
          phone: row.phone || extra.phone || "",
          site: row.apartment || extra.site || "",
          summary: row.size || "",
          status: row.status,
          ...extra
        };
        if (row.request_type === "MGM_STEP1") step1.push(item);
        else if (row.request_type === "MGM_STEP2") step2.push(item);
      }
      return res.status(200).json({ ok: true, step1, step2 });
    } catch (err) {
      return res.status(500).json({ ok: false, message: err.message });
    }
  }

  if (req.method === "POST") {
    try {
      const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});
      const step = body.step === "MGM_STEP2" ? "MGM_STEP2" : "MGM_STEP1";
      const platform = String(body.platform || "우리아파트 안심거래").trim();
      const site = String(body.site || "").trim();
      const region = String(body.region || "").trim();
      const director = String(body.director || "").trim();
      const phone = String(body.phone || "").replace(/\D/g, "");

      if (!site || !phone) {
        return res.status(400).json({ ok: false, message: "현장명과 연락처는 필수입니다." });
      }

      const now = new Date();
      const ymd = now.toISOString().slice(0, 10).replace(/-/g, "");
      const code = body.code || ((step === "MGM_STEP2" ? "MGM2-" : "MGM1-") + ymd + "-" + Math.floor(1000 + Math.random() * 9000));

      const row = {
        request_number: code,
        request_type: step,
        phone: phone,
        sido: platform,
        sigungu: region || "-",
        dong: director || "-",
        apartment: site,
        size: step === "MGM_STEP2" ? String(body.mgm_amount || "-") : String(body.cat || "신축분양"),
        sale_min: null,
        sale_max: null,
        jeonse_min: null,
        jeonse_max: null,
        monthly_deposit_min: null,
        monthly_deposit_max: null,
        monthly_rent: null,
        move_date: null,
        move_flexible: false,
        memo: JSON.stringify({ ...body, code, platform, saved_at: now.toISOString() }),
        status: step === "MGM_STEP2" ? "MGM_CONFIRMED" : "MGM_REGISTERED",
        proposal_count: 0,
        ars_round: 0,
        next_ars_at: now.toISOString()
      };

      const ins = await fetch(SUPABASE_URL + "/rest/v1/property_requests", {
        method: "POST",
        headers: { ...sbHeaders, Prefer: "return=representation" },
        body: JSON.stringify(row)
      });
      const insData = await ins.json();
      if (!ins.ok) {
        return res.status(500).json({ ok: false, message: "DB 저장 실패", detail: insData });
      }

      // 대표님(010-2286-4150) 실시간 LMS 알림 (표준 특수문자만 사용)
      try {
        const smsText = step === "MGM_STEP1"
          ? "[" + platform + "] 분양 현장 10초 무료 등록 접수\n\n" +
            "■ 등록번호: " + code + "\n" +
            "■ 현장명: " + site + "\n" +
            "■ 지역: " + (region || "-") + "\n" +
            "■ 담당자: " + (director || "-") + " (" + phone + ")\n\n" +
            "▶ 본사 관리자 > 분양 MGM 관리에서 확인하세요.\n" +
            "※ 본사: 062-952-4150"
          : "[" + platform + "] 본부장 MGM 원클릭 확약 완료\n\n" +
            "■ 확약번호: " + code + "\n" +
            "■ 현장명: " + site + "\n" +
            "■ 확약담당: " + (director || "-") + " (" + phone + ")\n" +
            "■ 배정고객: " + (body.customer_name || "-") + " (" + (body.customer_phone || "-") + ")\n" +
            "■ 약정MGM: 계약당 " + (body.mgm_amount || "-") + "\n" +
            "■ 지급시기: " + (body.pay_date || "-") + "\n" +
            "■ 정산방식: " + (body.pay_method || "-") + "\n\n" +
            "※ 동반 가족·대리인 명의 계약 포함 동의 완료\n" +
            "※ 본사: 062-952-4150";

        await fetch("https://www.wooriapt.app/api/send-sms", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            phone: "01022864150",
            type: "LMS",
            subject: step === "MGM_STEP1" ? "분양 현장 10초 등록 접수" : "본부장 MGM 확약 완료",
            content: smsText
          })
        });
      } catch (smsErr) {
        console.error("CEO SMS notify error:", smsErr.message);
      }

      return res.status(200).json({ ok: true, code, data: insData });
    } catch (err) {
      return res.status(500).json({ ok: false, message: err.message });
    }
  }

  return res.status(405).json({ ok: false, message: "허용되지 않은 메서드입니다." });
}
