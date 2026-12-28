export function parseDirigeantNotes(notes?: string | null) {
  const sources: string[] = [];
  const text = (notes || '')
    .replace(
      /(?:\bsources?\s*:\s*)?https?:\/\/[^\s|]+(?:\s*\|\s*https?:\/\/[^\s|]+)*/gi,
      (block) => {
        const remaining: string[] = [];
        for (const raw of block.replace(/^sources?\s*:\s*/i, '').split('|')) {
          const value = raw.trim();
          try {
            const url = new URL(value);
            if (
              !['http:', 'https:'].includes(url.protocol) ||
              url.username ||
              url.password
            ) {
              remaining.push(value);
            } else if (!sources.includes(url.href)) {
              sources.push(url.href);
            }
          } catch {
            remaining.push(value);
          }
        }
        return remaining.join(' | ');
      },
    )
    .replace(/\s*\|\s*$/, '')
    .trim();
  return { text, sources };
}
