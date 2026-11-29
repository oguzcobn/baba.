function isPublishedKiyi(b) {
  const key = String(b.title || '').normalize('NFKC').toLocaleLowerCase('tr').replace(/ı/g, 'i').replace(/[^a-z0-9]/g, '');
  return b.id === first.id || key === 'kiyiboyu';
}
