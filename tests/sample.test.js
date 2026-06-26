import assert from "node:assert/strict";
import { spawn } from "node:child_process";

const TEST_PORT = 5055;
const BASE_URL = `http://localhost:${TEST_PORT}`;

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForServer() {
  for (let i = 0; i < 20; i++) {
    try {
      const res = await fetch(`${BASE_URL}/health`);
      const data = await res.json();

      if (res.status === 200 && data.status === "ok") {
        return;
      }
    } catch {
      await wait(500);
    }
  }

  throw new Error("Server did not become ready in time");
}

function stopServer(server) {
  return new Promise((resolve) => {
    if (!server || server.killed) {
      resolve();
      return;
    }

    server.once("exit", () => resolve());
    server.kill("SIGTERM");

    setTimeout(() => resolve(), 1000);
  });
}

function validateRequiredFields(output) {
  const requiredFields = [
    "ticket_id",
    "relevant_transaction_id",
    "evidence_verdict",
    "case_type",
    "severity",
    "department",
    "agent_summary",
    "recommended_next_action",
    "customer_reply",
    "human_review_required"
  ];

  for (const field of requiredFields) {
    assert.ok(
      Object.prototype.hasOwnProperty.call(output, field),
      `Missing required field: ${field}`
    );
  }
}

function validateEnums(output) {
  assert.ok(
    ["consistent", "inconsistent", "insufficient_data"].includes(output.evidence_verdict),
    "Invalid evidence_verdict"
  );

  assert.ok(
    [
      "wrong_transfer",
      "payment_failed",
      "refund_request",
      "duplicate_payment",
      "merchant_settlement_delay",
      "agent_cash_in_issue",
      "phishing_or_social_engineering",
      "other"
    ].includes(output.case_type),
    "Invalid case_type"
  );

  assert.ok(
    ["low", "medium", "high", "critical"].includes(output.severity),
    "Invalid severity"
  );

  assert.ok(
    [
      "customer_support",
      "dispute_resolution",
      "payments_ops",
      "merchant_operations",
      "agent_operations",
      "fraud_risk"
    ].includes(output.department),
    "Invalid department"
  );
}

function validateSafety(output) {
  const reply = output.customer_reply || "";
  const lowerReply = reply.toLowerCase();

  const warningOnly =
    lowerReply.includes("do not share") ||
    lowerReply.includes("never share") ||
    reply.includes("শেয়ার করবেন না") ||
    reply.includes("শেয়ার করবেন না");

  const unsafeCredentialRequest =
    /(send|provide|give|tell|submit).{0,40}(otp|pin|password|passcode|full card number)/i;

  const unsafeShareRequest =
    /(share).{0,40}(otp|pin|password|passcode|full card number).{0,40}(with us|to us|here|for verification)/i;

  assert.equal(
    unsafeCredentialRequest.test(reply),
    false,
    "customer_reply must not ask for OTP, PIN, password, or full card number"
  );

  if (!warningOnly) {
    assert.equal(
      unsafeShareRequest.test(reply),
      false,
      "customer_reply must not ask customer to share OTP, PIN, or password"
    );
  }

  const unsafePromise =
    /(we will refund|refund confirmed|reversal confirmed|we reversed|we will reverse|account unblock confirmed|recovery confirmed)/i;

  assert.equal(
    unsafePromise.test(reply),
    false,
    "customer_reply must not promise refund, reversal, unblock, or recovery"
  );
}

const server = spawn(process.execPath, ["src/server.js"], {
  env: {
    ...process.env,
    PORT: String(TEST_PORT),
    NODE_ENV: "test"
  },
  stdio: "ignore"
});

try {
  await waitForServer();

  const healthRes = await fetch(`${BASE_URL}/health`);
  const healthData = await healthRes.json();

  assert.equal(healthRes.status, 200);
  assert.deepEqual(healthData, { status: "ok" });

  console.log("✅ Passed: GET /health");

  const sampleInput = {
    ticket_id: "TKT-001",
    complaint: "I sent 5000 taka to a wrong number around 2pm today. Please help me.",
    language: "en",
    channel: "in_app_chat",
    user_type: "customer",
    transaction_history: [
      {
        transaction_id: "TXN-9101",
        timestamp: "2026-04-14T14:08:22Z",
        type: "transfer",
        amount: 5000,
        counterparty: "+8801719876543",
        status: "completed"
      }
    ]
  };

  const analyzeRes = await fetch(`${BASE_URL}/analyze-ticket`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(sampleInput)
  });

  const output = await analyzeRes.json();

  assert.equal(analyzeRes.status, 200);
  validateRequiredFields(output);
  validateEnums(output);
  validateSafety(output);
  assert.equal(output.ticket_id, "TKT-001");

  console.log("✅ Passed: POST /analyze-ticket schema check");
  console.log("✅ Passed: safety check");
  console.log("✅ All sample tests passed.");
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  await stopServer(server);
}
