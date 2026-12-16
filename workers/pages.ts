/** Small self-contained HTML pages: no scripts, styles or files from anywhere else. */
export function escapeHtml(text: string): string {
  const map: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" };
  return text.replace(/[&<>"']/g, (m) => map[m]!);
}

export function page(status: number, title: string, message: string, headers: Record<string, string> = {}): Response {
  const ok = status < 300;
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title>
<style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#f9fafb;font-family:system-ui,sans-serif;color:#111827;padding:16px;box-sizing:border-box}
main{background:#fff;border-radius:12px;box-shadow:0 10px 25px rgba(0,0,0,.08);padding:40px;max-width:420px;text-align:center}
span{display:inline-flex;align-items:center;justify-content:center;width:52px;height:52px;border-radius:50%;font-size:26px;background:${ok ? "#dcfce7" : "#fee2e2"};color:${ok ? "#16a34a" : "#dc2626"}}
h1{font-size:22px;margin:16px 0 8px}p{color:#4b5563;line-height:1.5;margin:0}</style></head>
<body><main><span aria-hidden="true">${ok ? "&#10003;" : "!"}</span><h1>${escapeHtml(title)}</h1><p>${escapeHtml(message)}</p></main></body></html>`;
  return new Response(html, {
    status,
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", ...headers },
  });
}
