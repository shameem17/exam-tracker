/** Saves data as a file on this device. Nothing is sent anywhere. */
export function downloadJson(fileName: string, data: unknown) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Saves text as a file on this device. A leading byte-order mark lets Excel read Bangla text correctly. */
export function downloadText(fileName: string, text: string, type: string, bom = false) {
  const url = URL.createObjectURL(new Blob([bom ? `﻿${text}` : text], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
