const api = process.argv[2];

if (!api) {
  console.error("Uso: node scripts/backend-smoke-test.js <API_URL>");
  console.error(
    "Ejemplo: node scripts/backend-smoke-test.js https://example.execute-api.us-east-1.amazonaws.com/Prod",
  );
  process.exit(1);
}

const baseUrl = api.replace(/\/+$/, "");

async function request(path, options = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      ...(options.body ? { "content-type": "application/json" } : {}),
      ...(options.headers || {}),
    },
  });

  const text = await response.text();

  let data;

  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }

  if (!response.ok) {
    throw new Error(
      `${options.method || "GET"} ${path} -> HTTP ${response.status}: ${text}`,
    );
  }

  return {
    response,
    data,
  };
}

function extractTokenAndOtp(body) {
  const tokenMatch = body.match(/\/approval\/([A-Za-z0-9_-]+)/);

  const otpMatch = body.match(/one-time code is (\d{6})/i);

  if (!tokenMatch || !otpMatch) {
    throw new Error(
      `No se pudo extraer token/OTP del mensaje:\n${body}`,
    );
  }

  return {
    token: tokenMatch[1],
    otp: otpMatch[1],
  };
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

async function main() {
  console.log("");
  console.log("==============================================");
  console.log(" Purchase Approval - Backend Smoke Test");
  console.log("==============================================");
  console.log(`API: ${baseUrl}`);
  console.log("");

  // ------------------------------------------------------------
  // 1. Verify API / mock mailbox availability
  // ------------------------------------------------------------

  const mailboxBefore = await request("/mock-mail");

  assert(
    Array.isArray(mailboxBefore.data),
    "GET /mock-mail no devolvió un arreglo.",
  );

  console.log(`✓ GET /mock-mail -> ${mailboxBefore.response.status}`);

  // ------------------------------------------------------------
  // 2. Create purchase request
  // ------------------------------------------------------------

  const purchase = {
    requester: {
      name: "Technical Assessment",
      email: "assessment@example.com",
    },
    title: "Portable Backend Smoke Test",
    description:
      "Automated end-to-end validation of the serverless approval workflow",
    amount: 1500,
    currency: "USD",
    approvers: [
      {
        name: "Approver One",
        email: "approver1@example.com",
      },
      {
        name: "Approver Two",
        email: "approver2@example.com",
      },
      {
        name: "Approver Three",
        email: "approver3@example.com",
      },
    ],
  };

  const created = await request("/api/solicitudes", {
    method: "POST",
    body: JSON.stringify(purchase),
  });

  assert(
    created.response.status === 201,
    `Se esperaba HTTP 201 al crear la solicitud, se obtuvo ${created.response.status}.`,
  );

  const requestId = created.data?.id;

  assert(
    requestId,
    `La respuesta de creación no contiene un ID: ${JSON.stringify(
      created.data,
    )}`,
  );

  console.log(
    `✓ POST /api/solicitudes -> ${created.response.status}`,
  );

  console.log(`  Request ID: ${requestId}`);

  // ------------------------------------------------------------
  // 3. Find the three emails generated for this request
  // ------------------------------------------------------------

  const mailboxAfter = await request("/mock-mail");

  const messages = Array.isArray(mailboxAfter.data)
    ? mailboxAfter.data.filter(
        (item) =>
          item.subject ===
            "Approval requested: Portable Backend Smoke Test" &&
          typeof item.body === "string" &&
          item.body.includes(requestId),
      )
    : [];

  assert(
    messages.length === 3,
    `Se esperaban 3 correos simulados para la solicitud ${requestId}, pero se encontraron ${messages.length}.`,
  );

  console.log(`✓ /mock-mail -> 3 aprobaciones generadas`);

  // ------------------------------------------------------------
  // 4. Order approvers deterministically
  // ------------------------------------------------------------

  const expectedApprovers = [
    "approver1@example.com",
    "approver2@example.com",
    "approver3@example.com",
  ];

  const ordered = expectedApprovers.map((email) => {
    const message = messages.find((item) => item.to === email);

    assert(
      message,
      `No se encontró el correo correspondiente a ${email}.`,
    );

    return message;
  });

  // ------------------------------------------------------------
  // 5. Execute OTP + approval for each approver
  // ------------------------------------------------------------

  for (let index = 0; index < ordered.length; index += 1) {
    const message = ordered[index];

    const { token, otp } = extractTokenAndOtp(message.body);

    console.log("");
    console.log(`--- Approver ${index + 1} ---`);
    console.log(`Email: ${message.to}`);

    // ----------------------------------------------------------
    // Validate OTP
    // ----------------------------------------------------------

    const otpResult = await request(
      `/api/approvals/${encodeURIComponent(token)}/otp`,
      {
        method: "POST",
        body: JSON.stringify({
          otp,
        }),
      },
    );

    assert(
      otpResult.response.status === 200,
      `OTP inválido para el aprobador ${index + 1}.`,
    );

    assert(
      otpResult.data?.verifiedAt,
      `La respuesta OTP no contiene verifiedAt para el aprobador ${
        index + 1
      }.`,
    );

    console.log(
      `✓ OTP validated -> ${otpResult.response.status}`,
    );

    // ----------------------------------------------------------
    // Approve
    // ----------------------------------------------------------

    const approvalResult = await request(
      `/api/approvals/${encodeURIComponent(token)}/approve`,
      {
        method: "POST",
      },
    );

    assert(
      approvalResult.response.status === 200,
      `La aprobación ${index + 1} no devolvió HTTP 200.`,
    );

    console.log(
      `✓ Approval -> ${approvalResult.response.status}`,
    );

    // ----------------------------------------------------------
    // Validate intermediate/final state
    // ----------------------------------------------------------

    if (index < 2) {
      assert(
        approvalResult.data?.status === "PENDING",
        `Después del aprobador ${
          index + 1
        } se esperaba PENDING, pero se obtuvo ${JSON.stringify(
          approvalResult.data,
        )}.`,
      );

      assert(
        approvalResult.data?.evidenceAvailable === false,
        `Después del aprobador ${
          index + 1
        } evidenceAvailable debería ser false.`,
      );

      console.log("✓ State: PENDING");
      console.log("✓ Evidence: not available");
    } else {
      assert(
        approvalResult.data?.status === "COMPLETED",
        `Después del tercer aprobador se esperaba COMPLETED, pero se obtuvo ${JSON.stringify(
          approvalResult.data,
        )}.`,
      );

      assert(
        approvalResult.data?.evidenceAvailable === true,
        "Después del tercer aprobador evidenceAvailable debería ser true.",
      );

      console.log("✓ State: COMPLETED");
      console.log("✓ Evidence: available");
    }
  }

  // ------------------------------------------------------------
  // 6. Verify final purchase request
  // ------------------------------------------------------------

  const finalRequest = await request(
    `/api/solicitudes/${encodeURIComponent(requestId)}`,
  );

  assert(
    finalRequest.data?.status === "COMPLETED",
    `El estado final debería ser COMPLETED: ${JSON.stringify(
      finalRequest.data,
    )}`,
  );

  assert(
    finalRequest.data?.evidenceAvailable === true,
    `La evidencia debería estar disponible: ${JSON.stringify(
      finalRequest.data,
    )}`,
  );

  console.log("");
  console.log(
    "✓ GET /api/solicitudes/{id} -> COMPLETED",
  );

  console.log(
    "✓ evidenceAvailable -> true",
  );

  // ------------------------------------------------------------
  // 7. Verify evidence endpoint
  // ------------------------------------------------------------

  const evidenceResponse = await fetch(
    `${baseUrl}/api/solicitudes/${encodeURIComponent(
      requestId,
    )}/evidencia.pdf`,
    {
      redirect: "manual",
    },
  );

  assert(
    evidenceResponse.status === 302 ||
      evidenceResponse.status === 301,
    `El endpoint de evidencia debería devolver una redirección HTTP 301/302, pero devolvió ${evidenceResponse.status}.`,
  );

  const location = evidenceResponse.headers.get("location");

  assert(
    location,
    "El endpoint de evidencia no devolvió el header Location.",
  );

  console.log(
    `✓ GET /api/solicitudes/{id}/evidencia.pdf -> ${evidenceResponse.status}`,
  );

  console.log("✓ Evidence download URL generated");

  // ------------------------------------------------------------
  // Final result
  // ------------------------------------------------------------

  console.log("");
  console.log("==============================================");
  console.log(" BACKEND SMOKE TEST PASSED");
  console.log("==============================================");
  console.log("");
  console.log("Request ID:");
  console.log(requestId);
  console.log("");
  console.log("Validated:");
  console.log("  ✓ API availability");
  console.log("  ✓ Purchase request creation");
  console.log("  ✓ Three approval emails");
  console.log("  ✓ OTP validation x3");
  console.log("  ✓ Approval workflow x3");
  console.log("  ✓ PENDING intermediate state");
  console.log("  ✓ COMPLETED final state");
  console.log("  ✓ PDF evidence availability");
  console.log("  ✓ Evidence download endpoint");
  console.log("");
  console.log("Prueba end-to-end completada correctamente.");
  console.log("");
}

main().catch((error) => {
  console.error("");
  console.error("==============================================");
  console.error(" BACKEND SMOKE TEST FAILED");
  console.error("==============================================");
  console.error("");

  console.error(
    error instanceof Error ? error.message : error,
  );

  console.error("");

  process.exit(1);
});