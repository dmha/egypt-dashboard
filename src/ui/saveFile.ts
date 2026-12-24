declare global {
  interface Window {
    /** Set by a host that blocks ordinary downloads and offers its own way to save. */
    saveFileThroughHost?: (name: string, text: string) => Promise<void>;
  }
}

export async function saveFile(name: string, text: string, type: string): Promise<void> {
  if (window.saveFileThroughHost) return window.saveFileThroughHost(name, text);
  // The mark at the start makes Excel read Arabic names correctly.
  const blob = new Blob([type === 'text/csv' ? '\ufeff' : '', text], { type: `${type};charset=utf-8` });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
