// AFTER: the API key is not on disk anywhere. It is fetched from a 1Claw
// vault at request time, held in memory for this invocation, and only a
// masked form is ever sent to the browser.
//
// The one credential still supplied by the environment is the agent key
// that unlocks the vault -- on Netlify that lives in the site's own
// environment variables, locally in the macOS Keychain. See env.example.sh.
import { createClient } from "@1claw/sdk";

const BASE_URL = process.env.ONECLAW_BASE_URL || "https://api.1claw.co";
const SECRET_PATH = process.env.ONECLAW_SECRET_PATH || "demo/acme-api-key";

let client;
function getClient() {
  if (!client) {
    client = createClient({
      baseUrl: BASE_URL,
      apiKey: process.env.ONECLAW_AGENT_API_KEY,
    });
  }
  return client;
}

function mask(value) {
  if (value.length <= 12) return "•".repeat(value.length);
  return value.slice(0, 8) + "•".repeat(8) + value.slice(-4);
}

export default async () => {
  const agentKey = process.env.ONECLAW_AGENT_API_KEY;
  const vaultId = process.env.ONECLAW_VAULT_ID;

  const missing = [
    !agentKey && "ONECLAW_AGENT_API_KEY",
    !vaultId && "ONECLAW_VAULT_ID",
  ].filter(Boolean);

  if (missing.length) {
    return Response.json(
      { error: `1Claw is not configured (missing ${missing.join(", ")})` },
      { status: 500 },
    );
  }

  let res;
  try {
    res = await getClient().secrets.get(vaultId, SECRET_PATH, {
      reason: "env-to-vault-demo: live check from the browser",
    });
  } catch (err) {
    return Response.json({ error: `Could not reach 1Claw: ${err.message}` }, { status: 502 });
  }

  const status = res?.meta?.status ?? null;
  const value = res?.data?.value;

  if (!value) {
    const hint =
      status === 403 ? "Access denied by policy for this path."
      : status === 404 ? "No secret at this path."
      : "Unknown error.";
    return Response.json(
      { error: `1Claw refused "${SECRET_PATH}" (HTTP ${status ?? "n/a"}): ${hint}` },
      { status: 502 },
    );
  }

  // The value stays in this function. Only the masked form leaves.
  return Response.json({
    source: `1Claw vault · ${SECRET_PATH}`,
    masked: mask(value),
    fetchedAt: new Date().toISOString(),
  });
};
