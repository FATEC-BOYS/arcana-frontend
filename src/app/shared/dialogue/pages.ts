const MAX_LINE = 160;

/** Splits long API texts into dialogue-sized lines without cutting sentences. */
export function pages(text: string) {
  const out: string[] = [];
  for (const part of text.match(/[^.!?…]+(?:[.!?…]+["”»)]*\s*|$)/g) ?? [text]) {
    const last = out.length - 1;
    if (last >= 0 && (out[last] + part).length <= MAX_LINE) out[last] += part;
    else out.push(part);
  }
  return out.map((p) => p.trim()).filter(Boolean);
}
