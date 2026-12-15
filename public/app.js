const $ = (id) => document.getElementById(id);

const dash = "—";

function setText(id, value) {
  $(id).textContent = value || dash;
}

async function run() {
  const btn = $("go");
  btn.disabled = true;
  $("s-status").innerHTML = '<span class="badge wait">asking 1Claw…</span>';
  $("s-meta").textContent = "";

  const started = performance.now();
  let data = {};
  let ok = false;

  try {
    const res = await fetch("/api/secret", { cache: "no-store" });
    data = await res.json();
    if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
    ok = true;
  } catch (err) {
    data.error = err.message;
  }

  const ms = Math.round(performance.now() - started);

  // The wiring is reported even on failure, so you can still see who was
  // refused and which vault refused them.
  setText("s-agent", data.agent?.name);
  setText("s-agent-id", data.agent?.id);
  setText("s-vault", data.vault?.name);
  setText("s-vault-id", data.vault?.id);
  setText("s-path", data.path);
  setText(
    "s-policy",
    data.policy ? `${data.policy.pattern} · ${data.policy.permissions.join(", ")}` : null,
  );

  if (ok) {
    $("s-status").innerHTML = '<span class="badge ok">read allowed</span>';
    $("s-masked").textContent = data.masked;
    $("s-masked").classList.remove("bad");
    $("s-meta").textContent = `${ms} ms round trip · ${data.fetchedAt}`;
  } else {
    $("s-status").innerHTML = '<span class="badge bad">refused</span>';
    $("s-masked").textContent = data.error;
    $("s-masked").classList.add("bad");
    $("s-meta").textContent = `${ms} ms round trip`;
  }

  btn.disabled = false;
}

$("go").addEventListener("click", run);
run();
