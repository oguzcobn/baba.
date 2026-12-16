import { startHangarPreview } from './ui/hangar';
import { createRenderer } from './render/env';
import { Session } from './game/session';
import { preset } from './core/settings';

const canvas = document.getElementById('view') as HTMLCanvasElement;
const ui = document.getElementById('ui') as HTMLElement;
const params = new URLSearchParams(location.search);
if (params.get('view') === 'hangar') startHangarPreview(canvas, params);
else {
  const renderer = createRenderer(canvas);
  const s = new Session(renderer, canvas, ui, {
    livery: params.get('livery') ?? 'ghost',
    timeOfDay: Number(params.get('time') ?? 10.5),
    weather: (params.get('weather') as never) ?? 'clear',
    start: (params.get('start') as never) ?? 'runway',
    quality: preset(params.get('q') ?? 'high'),
  });
  const cam = params.get('camMode'); if (cam) s.rig.setMode(cam as never);
  s.start();
  (window as unknown as { __falcon: unknown }).__falcon = s;
}
