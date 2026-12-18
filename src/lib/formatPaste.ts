/**
 * Converts rich HTML from the clipboard (Gemini, ChatGPT, Google Docs, Notion...)
 * into clean formatted plain text, preserving:
 *  - paragraphs & line breaks
 *  - bullet lists ("• ") and numbered lists ("1. ")
 *  - headings (kept on their own line)
 *  - bold text as **bold**
 * No HTML is ever stored, so it's XSS-safe.
 */
export function htmlToFormattedText(html: string): string {
  const doc = new DOMParser().parseFromString(html, 'text/html');

  const walk = (node: Node, listCtx: { type: 'ul' | 'ol'; index: number } | null): string => {
    if (node.nodeType === Node.TEXT_NODE) {
      return (node.textContent || '').replace(/\s+/g, ' ');
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return '';

    const el = node as HTMLElement;
    const tag = el.tagName.toLowerCase();
    if (['script', 'style', 'meta', 'link', 'button', 'svg'].includes(tag)) return '';

    const children = (ctx = listCtx) =>
      Array.from(el.childNodes).map((c) => walk(c, ctx)).join('');

    switch (tag) {
      case 'br':
        return '\n';
      case 'b':
      case 'strong': {
        const inner = children().trim();
        return inner ? `**${inner}** ` : '';
      }
      case 'h1':
      case 'h2':
      case 'h3':
      case 'h4':
      case 'h5':
      case 'h6': {
        const inner = children().trim();
        return inner ? `\n\n**${inner.replace(/\*\*/g, '')}**\n` : '';
      }
      case 'p':
      case 'div':
      case 'section':
      case 'article':
      case 'blockquote':
        return `\n${children().trim()}\n`;
      case 'ul':
        return `\n${children({ type: 'ul', index: 0 })}\n`;
      case 'ol':
        return `\n${children({ type: 'ol', index: 0 })}\n`;
      case 'li': {
        let prefix = '• ';
        if (listCtx?.type === 'ol') {
          listCtx.index += 1;
          prefix = `${listCtx.index}. `;
        }
        // nested lists inside li should not reuse this counter
        const inner = Array.from(el.childNodes).map((c) => walk(c, null)).join('').trim();
        return inner ? `${prefix}${inner}\n` : '';
      }
      case 'tr':
        return `${children().trim()}\n`;
      case 'td':
      case 'th':
        return `${children().trim()}  `;
      case 'hr':
        return '\n──────────\n';
      default:
        return children();
    }
  };

  const raw = walk(doc.body, null);

  return raw
    .replace(/[ \t]+\n/g, '\n') // trailing spaces
    .replace(/\n[ \t]+/g, '\n') // leading spaces
    .replace(/\*\*\s+\*\*/g, ' ') // empty bold
    .replace(/ +([.,;:!?)])/g, '$1') // space before punctuation
    .replace(/\n{3,}/g, '\n\n') // max one blank line
    .trim();
}

/** onPaste handler for <Textarea>. Returns the new value or null if not handled. */
export function handleFormattedPaste(
  e: React.ClipboardEvent<HTMLTextAreaElement>,
  currentValue: string,
  onChange: (next: string) => void
) {
  const html = e.clipboardData.getData('text/html');
  if (!html) return; // plain text paste -> keep default behavior

  const formatted = htmlToFormattedText(html);
  if (!formatted) return;

  e.preventDefault();
  const target = e.currentTarget;
  const start = target.selectionStart ?? currentValue.length;
  const end = target.selectionEnd ?? currentValue.length;
  const next = currentValue.slice(0, start) + formatted + currentValue.slice(end);
  onChange(next);

  requestAnimationFrame(() => {
    const pos = start + formatted.length;
    target.selectionStart = target.selectionEnd = pos;
  });
}
