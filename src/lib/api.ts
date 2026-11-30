export async function api<T = any>(path: string, body?: unknown): Promise<T> {
  const response = await fetch(
    (import.meta.env.VITE_API_BASE_URL || "/api").replace(/\/+$/, "") + path,
    {
      method: body ? "POST" : "GET",
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    },
  );
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "请求失败");
  return data;
}
