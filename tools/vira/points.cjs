// node tools/vira/points.cjs input.geojson > games/trabzon-bisiklet/places.js
// WGS84 point exports only. Merge curated records before rebuilding.
const input=JSON.parse(require('node:fs').readFileSync(process.argv[2],'utf8'));
if(input.type!=='FeatureCollection')throw Error('GeoJSON FeatureCollection required');
const rows=new Map();
for(const f of input.features){
 const p=f.properties||{},g=f.geometry;
 if(g?.type!=='Point'||!p.name)continue;
 const [lon,lat]=g.coordinates;
 if(!Number.isFinite(lon)||!Number.isFinite(lat)||lon<39.718||lon>39.735||lat<41||lat>41.011)continue;
 const key=String(p['@id']??f.id??p.osm_id??'');
 if(!/^(?:(?:node|way|relation)[/:])?\d+$/.test(key))throw Error('Missing or invalid OSM id');
 const id='geo_'+key.replace(/[/:]/,'_');
 if(rows.has(id))throw Error('Duplicate '+id);
 const clean=s=>String(s||'').replace(/[<>&]/g,'').slice(0,160);
 const a=p.approach;
 if(a&&(!Array.isArray(a)||a.length!==2||!a.every(Number.isFinite)||Math.hypot(a[0]-(lon-39.7305)*84020,a[1]+(lat-41.005)*111050)>65))throw Error('Check local approach');
 rows.set(id,[id,clean(p.name),clean(p.description)||'Ortahisar',lat,lon,a||null]);
}
if(!rows.size)throw Error('No named Ortahisar points in bounds');
console.log('// © OpenStreetMap contributors (ODbL) · generated with tools/vira/points.cjs');
console.log('const VIRA_POINTS='+JSON.stringify([...rows.values()])+';');