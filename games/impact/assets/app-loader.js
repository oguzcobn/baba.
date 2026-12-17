(async () => {
  try {
    if (typeof DecompressionStream === 'undefined') {
      throw new Error('Bu tarayıcı sıkıştırılmış oyun dosyalarını çözemiyor. Lütfen güncel bir tarayıcı kullan.');
    }
    const parts = await Promise.all([0, 1, 2, 3, 4].map(async (part) => {
      const response = await fetch(`./assets/impact-app-${part}`);
      if (!response.ok) throw new Error(`Oyun dosyası yüklenemedi (${response.status}).`);
      return new Uint8Array(await response.arrayBuffer());
    }));
    const compressed = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
    let offset = 0;
    for (const part of parts) {
      compressed.set(part, offset);
      offset += part.length;
    }
    const stream = new Blob([compressed]).stream().pipeThrough(new DecompressionStream('gzip'));
    const source = await new Response(stream).text();
    const moduleUrl = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }));
    await import(moduleUrl);
    URL.revokeObjectURL(moduleUrl);
  } catch (error) {
    const root = document.getElementById('root');
    if (root) {
      root.innerHTML = '<main style="display:grid;min-height:100dvh;place-content:center;padding:24px;background:#0b0d10;color:#f1f5f9;text-align:center;font:500 16px system-ui"><div><h1 style="color:#fbbf24">IMPACT.</h1><p>Oyun başlatılamadı.</p><p style="color:#94a3b8;font-size:13px"></p></div></main>';
      root.querySelector('p:last-child').textContent = error instanceof Error ? error.message : 'Beklenmeyen bir hata oluştu.';
    }
    console.error('IMPACT. load error:', error);
  }
})();
