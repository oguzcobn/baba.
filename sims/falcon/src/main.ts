import { startHangarPreview } from './ui/hangar';

const canvas = document.getElementById('view') as HTMLCanvasElement;
const params = new URLSearchParams(location.search);
if (params.get('view') === 'hangar') startHangarPreview(canvas, params);
else startHangarPreview(canvas, params);
