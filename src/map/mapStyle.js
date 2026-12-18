// One MapLibre style holding every basemap; switching map style only flips
// layer visibility and paint, so route layers and markers survive the change.

export const BASEMAPS = {
  relief: { label: 'Relief', sub: 'Graded satellite with mountain shading' },
  satellite: { label: 'Satellite', sub: 'Natural-colour imagery' },
  hybrid: { label: 'Hybrid', sub: 'Satellite with roads and names' },
  dark: { label: 'Dark', sub: 'Dark streets with mountain shading' },
};

const IMAGERY = 'Imagery © Esri, Maxar, Earthstar Geographics';
const TERRAIN = 'Terrain © Mapzen, AWS Open Data';
export const ATTRIBUTION = {
  relief: `${IMAGERY} · ${TERRAIN}`,
  satellite: IMAGERY,
  hybrid: `${IMAGERY} · Labels © Esri`,
  dark: `© CARTO · © OpenStreetMap contributors · ${TERRAIN}`,
};

const esri = (path) => `https://server.arcgisonline.com/ArcGIS/rest/services/${path}/MapServer/tile/{z}/{y}/{x}`;

export function buildStyle() {
  return {
    version: 8,
    sources: {
      imagery: { type: 'raster', tiles: [esri('World_Imagery')], tileSize: 256, maxzoom: 19 },
      dem: {
        type: 'raster-dem',
        tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'],
        encoding: 'terrarium',
        tileSize: 256,
        maxzoom: 15,
      },
      streets: { type: 'raster', tiles: [esri('Reference/World_Transportation')], tileSize: 256, maxzoom: 19 },
      places: { type: 'raster', tiles: [esri('Reference/World_Boundaries_and_Places')], tileSize: 256, maxzoom: 19 },
      dark: {
        type: 'raster',
        tiles: ['a', 'b', 'c', 'd'].map((s) => `https://${s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}@2x.png`),
        tileSize: 256,
        maxzoom: 20,
      },
    },
    layers: [
      { id: 'bg', type: 'background', paint: { 'background-color': '#11161a' } },
      {
        id: 'imagery',
        type: 'raster',
        source: 'imagery',
        paint: { 'raster-fade-duration': 260, 'raster-saturation-transition': { duration: 400 } },
      },
      { id: 'dark', type: 'raster', source: 'dark', layout: { visibility: 'none' }, paint: { 'raster-fade-duration': 260 } },
      {
        // sun from the north-west, like a printed relief map
        id: 'hillshade',
        type: 'hillshade',
        source: 'dem',
        paint: {
          'hillshade-illumination-direction': 315,
          'hillshade-exaggeration': 0.6,
          'hillshade-shadow-color': 'rgba(0, 0, 0, 0.78)',
          'hillshade-highlight-color': 'rgba(255, 255, 255, 0.26)',
          'hillshade-accent-color': 'rgba(0, 0, 0, 0.22)',
        },
      },
      {
        id: 'streets',
        type: 'raster',
        source: 'streets',
        layout: { visibility: 'none' },
        paint: { 'raster-opacity': 0.55, 'raster-saturation': -1, 'raster-fade-duration': 260 },
      },
      { id: 'places', type: 'raster', source: 'places', layout: { visibility: 'none' }, paint: { 'raster-opacity': 0.85 } },
    ],
  };
}

// Per-basemap look. Imagery is graded toward the dashboard: darker and cooler.
const LOOKS = {
  relief: { imagery: true, hillshade: 0.6, sat: -0.45, bright: 0.7, contrast: 0.15 },
  satellite: { imagery: true, hillshade: 0, sat: -0.1, bright: 0.85, contrast: 0.05 },
  hybrid: { imagery: true, hillshade: 0, sat: -0.2, bright: 0.8, contrast: 0.08, labels: true },
  dark: { imagery: false, hillshade: 0.45, dark: true },
};

export function applyBasemap(map, kind) {
  const look = LOOKS[kind] || LOOKS.relief;
  const vis = (id, on) => map.getLayer(id) && map.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none');
  vis('imagery', look.imagery);
  vis('dark', !!look.dark);
  vis('hillshade', look.hillshade > 0);
  vis('streets', !!look.labels);
  vis('places', !!look.labels);
  if (look.imagery) {
    map.setPaintProperty('imagery', 'raster-saturation', look.sat);
    map.setPaintProperty('imagery', 'raster-brightness-max', look.bright);
    map.setPaintProperty('imagery', 'raster-contrast', look.contrast);
  }
  if (look.hillshade > 0) map.setPaintProperty('hillshade', 'hillshade-exaggeration', look.hillshade);
}
