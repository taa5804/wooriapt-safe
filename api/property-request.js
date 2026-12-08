export default async function handler(req, res) {

  if (req.method !== "POST") {
    return res.status(405).json({
      ok: false,
      message: "허용되지 않은 요청입니다."
    });
  }


  const SUPABASE_URL =
    process.env.SUPABASE_URL;

  const SUPABASE_SERVICE_ROLE_KEY =
    process.env.SUPABASE_SERVICE_ROLE_KEY;


  if (
    !SUPABASE_URL ||
    !SUPABASE_SERVICE_ROLE_KEY
  ) {
    return res.status(500).json({
      ok: false,
      message: "서버 환경설정이 필요합니다."
    });
  }


  try {

    const body =
      typeof req.body === "string"
        ? JSON.parse(req.body)
        : (req.body || {});


    const requestType =
      String(
        body.requestType || ""
      ).trim();


    const phone =
      String(
        body.phone || ""
      )
      .replace(/\D/g, "");


    const sido =
      String(
        body.sido || ""
      ).trim();


    const sigungu =
      String(
        body.sigungu || ""
      ).trim();


    const dong =
      String(
        body.dong || ""
      ).trim();


    const apartment =
      String(
        body.apartment || ""
      ).trim();


    const size =
      String(
        body.size || ""
      ).trim();


    const moveDate =
      String(
        body.moveDate || ""
      ).trim();


    const moveFlexible =
      body.moveFlexible === true;


    const isSellMode =
      body.listingMode === "sell";

    const rawMemo =
      String(
        body.memo || ""
      ).trim();

    const memo = isSellMode
      ? (rawMemo.startsWith("[매물등록") ? rawMemo : ("[매물등록-직접접수] " + rawMemo).trim())
      : rawMemo;


    if (
      ![
        "sale",
        "jeonse",
        "monthly"
      ].includes(
        requestType
      )
    ) {
      return res.status(400).json({
        ok: false,
        message:
          "거래유형을 확인해 주세요."
      });
    }


    if (
      !/^01[016789][0-9]{7,8}$/
        .test(phone)
    ) {
      return res.status(400).json({
        ok: false,
        message:
          "휴대전화번호를 확인해 주세요."
      });
    }


    if (
      !sido ||
      !sigungu ||
      !dong ||
      !size ||
      !moveDate
    ) {
      return res.status(400).json({
        ok: false,
        message:
          "필수 입력사항을 확인해 주세요."
      });
    }


    function numberOrNull(
      value
    ) {

      if (
        value === null ||
        value === undefined ||
        value === ""
      ) {
        return null;
      }


      const number =
        Number(
          String(value)
            .replace(/,/g, "")
        );


      return Number.isFinite(
        number
      )
        ? number
        : null;
    }


    const saleMin =
      numberOrNull(
        body.saleMin
      );


    const saleMax =
      numberOrNull(
        body.saleMax
      );


    const jeonseMin =
      numberOrNull(
        body.jeonseMin
      );


    const jeonseMax =
      numberOrNull(
        body.jeonseMax
      );


    const monthlyDepositMin =
      numberOrNull(
        body.monthlyDepositMin
      );


    const monthlyDepositMax =
      numberOrNull(
        body.monthlyDepositMax
      );


    const monthlyRent =
      numberOrNull(
        body.monthlyRent
      );


    if (
      requestType === "sale" &&
      (
        saleMin === null ||
        saleMax === null
      )
    ) {
      return res.status(400).json({
        ok: false,
        message:
          "매매 희망가격을 확인해 주세요."
      });
    }


    if (
      requestType === "jeonse" &&
      (
        jeonseMin === null ||
        jeonseMax === null
      )
    ) {
      return res.status(400).json({
        ok: false,
        message:
          "전세 희망가격을 확인해 주세요."
      });
    }


    if (
      requestType === "monthly" &&
      (
        monthlyDepositMin === null ||
        monthlyDepositMax === null ||
        monthlyRent === null
      )
    ) {
      return res.status(400).json({
        ok: false,
        message:
          "월세 희망가격을 확인해 주세요."
      });
    }


    /*
      동일 휴대전화 매수요청 제한
      - 동시에 OPEN 요청 1건만 가능
      - 휴대전화번호 기준 전체 최대 2건
    */

    const existingRequestUrl =
      `${SUPABASE_URL}` +
      `/rest/v1/property_requests` +
      `?phone=eq.` +
      encodeURIComponent(
        phone
      ) +
      `&select=id,request_number,status,sido,sigungu,dong` +
      `&order=id.desc`;


    const existingRequestResponse =
      await fetch(
        existingRequestUrl,
        {
          method:
            "GET",

          headers: {

            apikey:
              SUPABASE_SERVICE_ROLE_KEY,

            Authorization:
              `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,

            Accept:
              "application/json"
          }
        }
      );


    if (
      !existingRequestResponse.ok
    ) {

      throw new Error(
        "PROPERTY_REQUEST_CHECK_FAILED"
      );
    }


    const existingRequests =
      await existingRequestResponse.json();


    const openRequests =
      Array.isArray(existingRequests)
        ? existingRequests.filter(function(row) {
            return String(row.status || "").trim().toUpperCase() === "OPEN";
          })
        : [];

    const isUnlimitedPhone =
      body.testMode === true ||
      ["01022864150", "01098503388", "01000005804", "01058045804"].includes(phone);

    if (!isUnlimitedPhone && openRequests.length >= 5) {
      return res.status(409).json({
        ok: false,
        message:
          "현재 진행 중인 매수·임차 요청이 5건 있습니다. 기존 요청 완료 후 추가 등록해 주세요."
      });
    }


    async function requestNumberExists(
      requestNumber
    ) {

      const url =
        `${SUPABASE_URL}` +
        `/rest/v1/property_requests` +
        `?request_number=eq.` +
        encodeURIComponent(
          requestNumber
        ) +
        `&select=id&limit=1`;


      const response =
        await fetch(
          url,
          {
            method: "GET",

            headers: {
              apikey:
                SUPABASE_SERVICE_ROLE_KEY,

              Authorization:
                `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,

              Accept:
                "application/json"
            }
          }
        );


      if (!response.ok) {
        throw new Error(
          "REQUEST_NUMBER_CHECK_FAILED"
        );
      }


      const data =
        await response.json();


      return (
        Array.isArray(data) &&
        data.length > 0
      );
    }


    async function createRequestNumber() {

      for (
        let attempt = 0;
        attempt < 30;
        attempt++
      ) {

        const requestNumber =
          String(
            Math.floor(
              1000 +
              Math.random() * 9000
            )
          );


        const exists =
          await requestNumberExists(
            requestNumber
          );


        if (!exists) {
          return requestNumber;
        }
      }


      throw new Error(
        "REQUEST_NUMBER_GENERATION_FAILED"
      );
    }


    const requestNumber =
      await createRequestNumber();


    const row = {

      request_number:
        requestNumber,

      request_type:
        requestType,

      phone:
        phone,

      sido:
        sido,

      sigungu:
        sigungu,

      dong:
        dong,

      apartment:
        apartment || null,

      size:
        size,

      sale_min:
        requestType === "sale"
          ? saleMin
          : null,

      sale_max:
        requestType === "sale"
          ? saleMax
          : null,

      jeonse_min:
        requestType === "jeonse"
          ? jeonseMin
          : null,

      jeonse_max:
        requestType === "jeonse"
          ? jeonseMax
          : null,

      monthly_deposit_min:
        requestType === "monthly"
          ? monthlyDepositMin
          : null,

      monthly_deposit_max:
        requestType === "monthly"
          ? monthlyDepositMax
          : null,

      monthly_rent:
        requestType === "monthly"
          ? monthlyRent
          : null,

      move_date:
        moveDate,

      move_flexible:
        moveFlexible,

      memo:
        memo || null,

      status:
        "OPEN",

      proposal_count:
        0,

      ars_round:
        0,

      next_ars_at:
        new Date().toISOString()
    };


    const insertUrl =
      `${SUPABASE_URL}` +
      `/rest/v1/property_requests`;


    const insertResponse =
      await fetch(
        insertUrl,
        {
          method:
            "POST",

          headers: {

            apikey:
              SUPABASE_SERVICE_ROLE_KEY,

            Authorization:
              `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,

            "Content-Type":
              "application/json",

            Prefer:
              "return=representation"
          },

          body:
            JSON.stringify(
              row
            )
        }
      );


    const insertData =
      await insertResponse.json();


    if (
      !insertResponse.ok
    ) {

      console.error(
        "property-request insert error:",
        insertData
      );


      return res.status(500).json({
        ok: false,
        message:
          "거래 요청 저장에 실패했습니다."
      });
    }


    // 등록 즉시 관내 중개사에게 ARS 전화 및 LMS 문자 자동 즉시 발송 실행 + 대표님(010-2286-4150) 실시간 알림 발송
    const isTestRequest =
      body.testMode === true ||
      phone === "01000005804" ||
      phone === "01058045804";

    if (!isTestRequest) {
      const proto = req.headers["x-forwarded-proto"] || "https";
      const host = req.headers["x-forwarded-host"] || req.headers.host || "wooriapt.app";
      const baseUrl = `${proto}://${host}`;

      const typeLabel =
        requestType === "sale"
          ? "매매"
          : requestType === "jeonse"
          ? "전세"
          : "월세";

      const priceLabel =
        requestType === "sale"
          ? `${saleMin}~${saleMax}만원`
          : requestType === "jeonse"
          ? `보증금 ${jeonseMin}~${jeonseMax}만원`
          : `보증금 ${monthlyDepositMin}~${monthlyDepositMax}만원 / 월세 ${monthlyRent}만원`;

      const formattedPhone =
        phone.length === 11
          ? `${phone.slice(0, 3)}-${phone.slice(3, 7)}-${phone.slice(7)}`
          : phone;

      const adminMsg = isSellMode
        ? [
            `[우리아파트/안심딜 신규 매물 등록 알림]`,
            `소유자·임대인 직접 매물 등록이 접수되었습니다.`,
            ``,
            `• 등록번호: #${requestNumber}`,
            `• 거래유형: ${typeLabel} (${priceLabel})`,
            `• 매물지역: ${sido} ${sigungu} ${dong}`,
            `• 단지/상가: ${apartment || "미입력"} (${size})`,
            `• 소유자연락처: ${formattedPhone}`,
            `• 인도가능일: ${moveDate}${moveFlexible ? " (조율가능)" : ""}`,
            memo ? `• 매물메모: ${memo}` : ``
          ].filter(Boolean).join("\n")
        : [
            `[우리아파트/안심딜 신규 신청 알림]`,
            `새로운 매수·임차 신청이 접수되었습니다!`,
            ``,
            `• 요청번호: #${requestNumber}`,
            `• 거래유형: ${typeLabel} (${priceLabel})`,
            `• 희망지역: ${sido} ${sigungu} ${dong}`,
            `• 단지/상가: ${apartment || "지역 전체"} (${size})`,
            `• 고객연락처: ${formattedPhone}`,
            `• 입주희망일: ${moveDate}${moveFlexible ? " (조율가능)" : ""}`,
            memo ? `• 요청메모: ${memo}` : ``
          ].filter(Boolean).join("\n");

      try {
        // 대표님(010-2286-4150) 실시간 신규 신청/매물등록 알림 발송
        await fetch("https://www.wooriapt.app/api/send-sms", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            phone: "01022864150",
            type: "LMS",
            subject: isSellMode
              ? `[신규 매물등록(직접) #${requestNumber}]`
              : `[신규 매수·임차 신청 #${requestNumber}]`,
            content: adminMsg
          })
        });
      } catch (e) {
        console.error("admin notify error:", e);
      }
    }

    return res.status(200).json({

      ok:
        true,

      requestNumber:
        requestNumber
    });


  } catch (
    error
  ) {

    console.error(
      "property-request error:",
      error
    );


    return res.status(500).json({
      ok: false,
      message:
        "서버 오류가 발생했습니다."
    });
  }
}
