# env-to-vault-demo

A deliberately small demo of one thing: taking an API key **out of a `.env`
file** and putting it in a [1Claw](https://1claw.co) vault, so it is never
written to disk.

Live site: **https://env-to-vault-demo.netlify.app** &middot; the whole app is
one static page and one serverless function.

> The key in this demo (`sk_live_…`) is a randomly generated dummy value. It
> authenticates nothing — it exists so the before/after is a real migration of
> a real secret through real infrastructure, not a diagram.

---

## The migration, in one diff

The app never changed. Only where its secret comes from did.

### Before &mdash; `.env` on disk

```bash
# .env, sitting in the project folder
ACME_API_KEY=sk_live_6f2a...c41d
```

```js
// netlify/functions/secret.js
const apiKey = process.env.ACME_API_KEY;
```

### After &mdash; fetched from the vault per request

```js
// netlify/functions/secret.js
import { createClient } from "@1claw/sdk";

const res = await createClient({
  apiKey: process.env.ONECLAW_AGENT_API_KEY,
}).secrets.get(vaultId, "demo/acme-api-key", {
  reason: "env-to-vault-demo: live check from the browser",
});

const apiKey = res.data.value; // in memory, this request only
```

There is no `.env` file in this repository, and nothing to copy to a new
machine.

---

## Why bother

| | `.env` on disk | 1Claw vault |
| --- | --- | --- |
| Where the value lives | A file in the project folder, forever | The vault; in memory for one request |
| Who can read it | Anything running as you — any dependency, script, or coding agent | Only a principal a policy allows |
| Record of access | None | Every read is audit-logged |
| Revoking it | Edit every machine that has a copy | One command, takes effect immediately |
| Rotating it | Hunt down each copy | `1claw secret set`, picked up on next run |
| New environment | Copy the plaintext file across | Grant the agent access |

---

## Who calls what

Three separate things are involved and they are easy to mix up, so in plain
words:

| | What it is | Its job here |
| --- | --- | --- |
| **agent** &mdash; `env-to-vault-demo` | an identity, with its own API key | **who** is asking for the secret |
| **policy** &mdash; `demo/*` (read) | one access rule on the vault | **what that identity may do** |
| **vault** &mdash; `env-to-vault-demo` | the encrypted store the secret sits in | **where** the secret is kept |

The agent and the vault were given the same name in this demo. They are
different objects with different ids &mdash; the agent is the caller, the vault
is the thing it calls.

The whole chain, end to end:

```
your browser
     │  GET /api/secret
     ▼
Netlify function   netlify/functions/secret.js      ← no .env, no key on disk
     │  authenticates with ONECLAW_AGENT_API_KEY
     ▼
agent   env-to-vault-demo   96bb8406-90cb-43c5-8780-69d1dc93d4af
     │  checked against the policy:  demo/*  read
     ▼
vault   env-to-vault-demo   aee641f6-42e9-4623-b4cb-091d66661f92
     │  reads  demo/acme-api-key
     ▼
sk_live_••••••••e166        ← masked before it leaves the function
```

The live page prints these same names and ids, read back from 1Claw as the page
loads, so you can see which agent asked and which vault answered instead of
taking the diagram's word for it.

The secret is resolved **server-side**. The browser receives
`sk_live_••••••••e166` — never the value itself.

### Least privilege

The site authenticates as a dedicated agent, not as the account owner. That
agent is allowed to read exactly one path prefix:

```bash
1claw policy create \
  --vault "$ONECLAW_VAULT_ID" \
  --principal-type agent --principal-id "$AGENT_ID" \
  --path "demo/*" --permissions read
```

Binding an agent to a vault is *not* enough on its own — without this policy
the read comes back `403`. Asking the same agent for a path outside `demo/*`
is refused:

```
1Claw refused "restricted/not-allowed" (HTTP 403): Access denied by policy for this path.
```

### The one credential that cannot be in the vault

`ONECLAW_AGENT_API_KEY` is what opens the vault, so it has to live somewhere
else. That is unavoidable in any secret manager — the win is that there is now
exactly **one** such credential instead of one per service, and it is scoped,
audited, and revocable.

- **Locally** — the macOS Keychain, read by `env.example.sh`:
  ```bash
  security add-generic-password -a "$USER" -s env-to-vault-demo-1claw -w
  ```
- **On Netlify** — a site environment variable.

---

## Running it

```bash
npm install
cp env.example.sh ~/.env-to-vault-demo.env   # set ONECLAW_VAULT_ID
$EDITOR ~/.env-to-vault-demo.env
source ~/.env-to-vault-demo.env
npx netlify-cli dev
```

Open the page. It calls the vault as it loads and shows you the agent, the
policy and the vault that answered; **Run it again** repeats the call.

## Deploys

The Netlify site builds from this repository: a push to `main` publishes
`public/` and bundles `netlify/functions/`. The three settings the function
needs (`ONECLAW_AGENT_API_KEY`, `ONECLAW_VAULT_ID`, `ONECLAW_SECRET_PATH`) are
site environment variables on Netlify, not files in the repo &mdash; which is
the whole point of the migration.

## Layout

```
public/index.html          the before/after page
public/styles.css          dark split-diff styling
public/app.js              calls /api/secret, renders the chain and result
netlify/functions/secret.js  resolves the secret, and reports which agent
                           and vault it used
env.example.sh             non-secret config (no .env anywhere)
```

## Verifying the migration yourself

```bash
1claw secret list --vault "$ONECLAW_VAULT_ID"   # the key is in the vault
1claw audit list                                # every read, with a reason
1claw revoke                                    # cut this site off immediately
```

## Credits

Interface informed by developer-tool patterns on
[Mobbin](https://mobbin.com) — the red/green split diff from
[Mintlify](https://mobbin.com/screens/75a194a1-ad5f-44e0-b8eb-6f78bd5598ee),
the verification side panel from
[Cofounder](https://mobbin.com/screens/c50251b3-860c-4f81-be1d-2795eae0182b),
and the dark-code / light-result split from
[Codecademy](https://mobbin.com/screens/5185b342-f41f-405c-88a2-8344a219a1f6).
