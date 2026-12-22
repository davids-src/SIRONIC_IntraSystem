/**
 * Hungarian names are written "Vezetéknév Keresztnév", so the first token is the family name.
 * The greeting wants the given name(s): everything after the family name, ignoring a leading
 * "dr." title.
 */
export function keresztnev(name: string | null | undefined): string {
  const tokens = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (tokens.length > 0 && /^dr\.?$/i.test(tokens[0])) tokens.shift();
  if (tokens.length <= 1) return tokens[0] ?? "";
  return tokens.slice(1).join(" ");
}
