export function createPagePlaceholder(pageNumber: number): string {
  const markup = `
    <svg xmlns="http://www.w3.org/2000/svg" width="360" height="480" viewBox="0 0 360 480">
      <rect width="360" height="480" rx="18" fill="#f8fafc"/>
      <path d="M112 96h100l42 42v220H112z" fill="#e2e8f0" stroke="#94a3b8" stroke-width="5" stroke-linejoin="round"/>
      <path d="M212 96v44h42" fill="none" stroke="#94a3b8" stroke-width="5"/>
      <path d="M140 190h86M140 220h86M140 250h62" stroke="#94a3b8" stroke-width="7" stroke-linecap="round"/>
      <text x="180" y="405" text-anchor="middle" fill="#334155" font-family="Arial,sans-serif" font-size="25" font-weight="700">PDF</text>
      <text x="180" y="438" text-anchor="middle" fill="#64748b" font-family="Arial,sans-serif" font-size="17">Página ${pageNumber}</text>
    </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`;
}
