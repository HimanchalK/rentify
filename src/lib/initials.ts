// "Aarav Sharma" -> "AS", "Admin" -> "A". Spreading a word splits it into whole
// characters, so a name that starts with an emoji or a non-Latin letter is not cut in half.
export function initials(name: string): string {
  const words = name.trim().split(/\s+/);
  const picked = words.length > 1 ? [words[0], words[words.length - 1]] : [words[0]];
  return picked.map((word) => [...word][0] ?? "").join("").toUpperCase();
}
