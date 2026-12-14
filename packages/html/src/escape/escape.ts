const ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', '\'': '&#39;' }

/** Text as HTML shows it, never as markup: the same in an element and in an attribute's value. */
export function escape(text: string): string {
  return text.replace(/[&<>"']/g, char => ESCAPES[char]!)
}
