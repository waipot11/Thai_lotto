/**
 * Cross-browser mobile-safe clipboard copy utility.
 * Attempts modern navigator.clipboard.writeText first and falls back cleanly
 * to a hidden offscreen textarea + document.execCommand('copy') for iOS/Android webviews.
 */
export async function copyTextSafely(text: string): Promise<boolean> {
  const payload = String(text ?? '');
  if (!payload) return false;

  if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(payload);
      return true;
    } catch {
      // Fallback below when Clipboard API permission or insecure context blocks writeText
    }
  }

  if (typeof document === 'undefined') return false;

  try {
    const textarea = document.createElement('textarea');
    textarea.value = payload;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '0';
    textarea.style.left = '-9999px';
    textarea.style.width = '1px';
    textarea.style.height = '1px';
    textarea.style.opacity = '0';
    textarea.style.fontSize = '16px';
    document.body.appendChild(textarea);

    textarea.focus({ preventScroll: true });
    textarea.select();
    textarea.setSelectionRange(0, payload.length);

    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}
