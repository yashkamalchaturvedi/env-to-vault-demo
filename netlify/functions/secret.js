// AFTER: the API key is not on disk anywhere. It is fetched from a 1Claw
// vault at request time, held in memory for this invocation, and only a
// masked form is ever sent to the browser.
//
// This endpoint also reports WHO did the asking and WHAT was opened --
// the agent it authenticated as, the policy that allowed it, and the vault
// it read from -- so the page can show the whole chain instead of just a
// value. None of that is secret: they are public identifiers.
//
// The one credential still supplied by the environment is the agent key
// that unlocks the vault -- on Netlify that lives in the site's own
// environment variables, locally in the macOS Keychain. See env.example.sh.
import { createClient } from "@1claw/sdk";

const BASE_URL = process.env.ONECLAW_BASE_URL || "https://api.1claw.co";
const SECRET_PATH = process.env.ONECLAW_SECRET_PATH || "demo/acme-api-key";

let client;
let wiring;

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

// Who am I, what am I allowed to read, and which vault is that?
// Cached for the lifetime of the warm function -- none of it changes per request.
async function describeWiring(vaultId) {
  if (wiring) return wiring;

  const claw = getClient();
  const [agentRes, vaultRes, grantRes] = await Promise.all([
    claw.agents.getSelf().catch(() => null),
    claw.vault.get(vaultId).catch(() => null),
    claw.access.listGrants(vaultId).catch(() => null),
  ]);

  const agent = agentRes?.data ?? null;
  const vault = vaultRes?.data ?? null;
  const policies = grantRes?.data?.policies ?? [];
  const mine = policies.filter((p) => !agent || p.principal_id === agent.id);
  const policy = mine[0] ?? null;

  wiring = {
    agent: agent ? { name: agent.name, id: agent.id } : null,
    vault: { name: vault?.name ?? null, id: vaultId },
    policy: policy
      ? { pattern: policy.secret_path_pattern, permissions: policy.permissions }
      : null,
    path: SECRET_PATH,
  };
  return wiring;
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

  const where = await describeWiring(vaultId).catch(() => null);

  let res;
  try {
    res = await getClient().secrets.get(vaultId, SECRET_PATH, {
      reason: "env-to-vault-demo: live check from the browser",
    });
  } catch (err) {
    return Response.json(
      { error: `Could not reach 1Claw: ${err.message}`, ...where },
      { status: 502 },
    );
  }

  const status = res?.meta?.status ?? null;
  const value = res?.data?.value;

  if (!value) {
    const hint =
      status === 403 ? "Access denied by policy for this path."
      : status === 404 ? "No secret at this path."
      : "Unknown error.";
    return Response.json(
      {
        error: `1Claw refused "${SECRET_PATH}" (HTTP ${status ?? "n/a"}): ${hint}`,
        ...where,
      },
      { status: 502 },
    );
  }

  // The value stays in this function. Only the masked form leaves.
  return Response.json({
    ...where,
    masked: mask(value),
    fetchedAt: new Date().toISOString(),
  });
};
