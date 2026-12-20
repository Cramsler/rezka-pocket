export async function api(url, body, signal) {
  const r = await fetch("/api/" + url, {
    method: body ? "POST" : "GET",
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    signal,
  });
  const data = await r.json();
  if (!r.ok)
    throw Object.assign(new Error(data.error || "Не удалось загрузить"), {
      status: r.status,
    });
  return data;
}
