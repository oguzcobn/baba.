import { buildChunk, type ChunkRequest } from './terrain-mesher';

self.onmessage = (e: MessageEvent<ChunkRequest>) => {
  const d = buildChunk(e.data);
  (self as unknown as Worker).postMessage(d, [d.positions.buffer, d.normals.buffer, d.splat.buffer, d.extra.buffer]);
};
