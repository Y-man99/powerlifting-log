/**
 * Sparar en textfil.
 *
 * - share: öppnar systemets delningsmeny (iPhone/Android). Där kan du välja
 *   "Spara i Filer", AirDrop, mejl osv.
 * - download: vanlig nedladdning (bäst på dator).
 *
 * Obs! Delningsmenyn måste öppnas direkt när användaren trycker på en knapp,
 * så texten bör vara färdig innan knappen trycks (ingen väntan emellan).
 */
export async function shareTextFile(
  filename: string,
  text: string,
  type = 'application/json',
): Promise<'shared' | 'cancelled' | 'downloaded'> {
  const file = new File([text], filename, { type });
  if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: filename });
      return 'shared';
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled';
      // Delning gick inte (t.ex. ej tillåtet) – fall tillbaka till nedladdning.
    }
  }
  downloadTextFile(filename, text, type);
  return 'downloaded';
}

export function canShareFiles(): boolean {
  try {
    const probe = new File(['{}'], 'test.json', { type: 'application/json' });
    return typeof navigator.canShare === 'function' && navigator.canShare({ files: [probe] });
  } catch {
    return false;
  }
}

export function downloadTextFile(filename: string, text: string, type = 'application/json'): void {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
