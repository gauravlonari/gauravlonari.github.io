// Copies text for the "Say hello" card: the Clipboard API, then the older
// copy command (some in-app browsers lack or refuse the first). 'shown' means
// neither worked and the page should leave the text visible to copy by hand.

type Deps = {
  clipboard?: { writeText(text: string): Promise<void> };
  execCopy: (text: string) => boolean;
};

export async function copyText(text: string, { clipboard, execCopy }: Deps): Promise<'copied' | 'shown'> {
  try {
    if (clipboard) {
      await clipboard.writeText(text);
      return 'copied';
    }
  } catch {
    // fall through to the copy command
  }
  try {
    return execCopy(text) ? 'copied' : 'shown';
  } catch {
    return 'shown';
  }
}

/** document.execCommand('copy') through a temporary, selected textarea. */
export function execCopy(text: string): boolean {
  const area = document.createElement('textarea');
  area.value = text;
  area.setAttribute('readonly', '');
  area.style.position = 'fixed';
  area.style.opacity = '0';
  document.body.appendChild(area);
  area.select();
  try {
    return document.execCommand('copy');
  } finally {
    area.remove();
  }
}
