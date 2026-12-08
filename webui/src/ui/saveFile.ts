/** Отдать текст файлом. */
export function saveFile(name: string, content: BlobPart, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  saveUrl(url, name);
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 4000);
}
export function saveUrl(url: string, name: string) {
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
}
