const $ = (id) => document.getElementById(id);

$("go").addEventListener("click", async () => {
  const btn = $("go");
  btn.disabled = true;
  btn.textContent = "Fetching…";
  $("rows").classList.add("show");

  const started = performance.now();
  try {
    const res = await fetch("/api/secret");
    const ms = Math.round(performance.now() - started);
    const data = await res.json();

    if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);

    $("r-status").innerHTML = '<span class="badge ok">resolved</span>';
    $("r-source").textContent = data.source;
    $("r-masked").textContent = data.masked;
    $("r-ms").textContent = `${ms} ms`;
    $("r-at").textContent = data.fetchedAt;
  } catch (err) {
    $("r-status").innerHTML = '<span class="badge bad">failed</span>';
    $("r-source").textContent = "—";
    $("r-masked").innerHTML = `<span class="bad">${err.message}</span>`;
    $("r-ms").textContent = "—";
    $("r-at").textContent = "—";
  } finally {
    btn.disabled = false;
    btn.textContent = "Fetch the secret";
  }
});
