export async function createZip() {
  try {
    const { default: JSZip } = await import('jszip');
    return new JSZip();
  } catch (cause) {
    throw new Error(
      'ZIP export could not load. Save your project JSON, then reload and try again.',
      { cause },
    );
  }
}

export function download(
  data: BlobPart | Blob,
  name: string,
  type = 'application/octet-stream',
) {
  const blob = data instanceof Blob ? data : new Blob([data], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
