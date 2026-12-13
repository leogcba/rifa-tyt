const ALLOWED = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/svg+xml',
  'image/x-icon',
  'image/vnd.microsoft.icon',
]);

export async function readImageAsDataUrl(file: File, maxBytes = 2_500_000): Promise<string> {
  if (!ALLOWED.has(file.type)) {
    throw new Error('formato');
  }
  if (file.size > maxBytes) {
    throw new Error('tamano');
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result;
      if (typeof result === 'string') resolve(result);
      else reject(new Error('read'));
    };
    reader.onerror = () => reject(new Error('read'));
    reader.readAsDataURL(file);
  });
}