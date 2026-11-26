export function releaseNameForTag(tag) {
  return `Zamok ${String(tag ?? '').trim().replace(/^v/i, '')}`
}
