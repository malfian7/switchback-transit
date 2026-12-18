import { useEffect, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { AlertTriangle, Compass, ImageOff, LocateFixed, Minus, Mountain, Plus, Wrench } from 'lucide-react';
import { MAP_VIEW, ROUTES, STATIONS } from '../../data/network.js';
import { LINES } from '../../sim/lines.js';
import { buildStyle, ATTRIBUTION } from '../../map/mapStyle.js';
import MapMarker from '../../map/MapMarker.jsx';

const PROBE_TILE = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/12/1514/2261';
const PITCH = 56;
const BEARING = -18;

/**
 * The incident map: satellite imagery draped over real terrain and tilted,
 * the corridors for context, the incident zone, a pin per vehicle and the
 * roadside webcam pinned beside the zone.
 * `focus` = { lngLat, zoom } or { bounds: [lngLat…] }; the camera moves whenever it changes.
 */
export default function IncidentMap({ spots, focus, home, padding, activeSpot, onSpot, webcam }) {
  const box = useRef(null);
  const [map, setMap] = useState(null);
  const [blocked, setBlocked] = useState(false);
  const [is3d, setIs3d] = useState(true);
  const padRef = useRef(padding);
  padRef.current = padding;

  useEffect(() => {
    const style = buildStyle();
    // a second DEM source: MapLibre wants terrain and hillshade on separate sources
    style.sources.terrain = { ...style.sources.dem };
    const m = new maplibregl.Map({
      container: box.current,
      style,
      center: home || MAP_VIEW.center,
      zoom: 12.4,
      pitch: PITCH,
      bearing: BEARING,
      maxPitch: 70,
      minZoom: MAP_VIEW.minZoom,
      maxZoom: MAP_VIEW.maxZoom,
      maxBounds: MAP_VIEW.bounds,
      attributionControl: false,
      fadeDuration: 200,
    });
    m.on('error', () => {});

    const probe = new Image();
    probe.crossOrigin = 'anonymous';
    const t = setTimeout(() => setBlocked(true), 6000);
    probe.onload = () => clearTimeout(t);
    probe.onerror = () => {
      clearTimeout(t);
      setBlocked(true);
    };
    probe.src = PROBE_TILE;

    let inited = false;
    const init = () => {
      if (inited || !m.getStyle()) return;
      inited = true;
      // lush, close to natural colour: this view is about the place
      m.setPaintProperty('imagery', 'raster-saturation', 0.05);
      m.setPaintProperty('imagery', 'raster-brightness-max', 0.9);
      m.setPaintProperty('imagery', 'raster-contrast', 0.08);
      m.setPaintProperty('hillshade', 'hillshade-exaggeration', 0.35);
      m.setTerrain({ source: 'terrain', exaggeration: 1.35 });
      try {
        m.setSky?.({ 'sky-color': '#262a2a', 'horizon-color': '#46504c', 'fog-color': '#262a2a', 'sky-horizon-blend': 0.6, 'horizon-fog-blend': 0.6, 'fog-ground-blend': 0.35 });
      } catch {
        /* older MapLibre: no sky, the horizon just stays dark */
      }
      for (const [id, r] of Object.entries(ROUTES)) {
        const coords = LINES[id]?.coords || [];
        m.addSource(`iroute-${id}`, { type: 'geojson', data: { type: 'Feature', geometry: { type: 'LineString', coordinates: coords }, properties: {} } });
        m.addLayer({
          id: `iroute-${id}-glow`,
          type: 'line',
          source: `iroute-${id}`,
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: { 'line-color': '#ffffff', 'line-opacity': 0.12, 'line-blur': 3, 'line-width': ['interpolate', ['linear'], ['zoom'], 10, 4, 15, 10] },
        });
        m.addLayer({
          id: `iroute-${id}`,
          type: 'line',
          source: `iroute-${id}`,
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: {
            // the corridor the incident sits on glows red-orange, the rest stays white
            'line-color': r.color,
            'line-opacity': r.faint ? 0.45 : 0.85,
            'line-width': ['interpolate', ['linear'], ['zoom'], 10, 1.2, 15, 3.5],
            ...(r.dashed ? { 'line-dasharray': [2, 2] } : {}),
          },
        });
      }
      m.setPadding(padRef.current || {});
      setMap(m);
    };
    m.on('style.load', init);
    m.on('load', init);

    const ro = new ResizeObserver(() => m.resize());
    ro.observe(box.current);
    return () => {
      clearTimeout(t);
      ro.disconnect();
      m.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // the incident's own corridor glows like the reference's highlighted road
  const hot = spots.find((s) => s.kind === 'zone')?.route;
  useEffect(() => {
    if (!map) return;
    for (const [id, r] of Object.entries(ROUTES)) {
      if (!map.getLayer(`iroute-${id}`)) continue;
      const on = id === hot;
      map.setPaintProperty(`iroute-${id}`, 'line-color', on ? '#ff7a4d' : r.color);
      map.setPaintProperty(`iroute-${id}-glow`, 'line-color', on ? '#ff5a3c' : '#ffffff');
      map.setPaintProperty(`iroute-${id}-glow`, 'line-opacity', on ? 0.45 : 0.1);
    }
  }, [map, hot]);

  const fKey = focus ? JSON.stringify(focus) : '';
  useEffect(() => {
    if (!map || !focus) return;
    map.setPadding(padRef.current || {});
    const pitch = is3d ? PITCH : 0;
    if (focus.bounds) {
      const b = new maplibregl.LngLatBounds(focus.bounds[0], focus.bounds[0]);
      focus.bounds.forEach((p) => b.extend(p));
      const cam = map.cameraForBounds(b, { padding: 60, maxZoom: 15.4, bearing: is3d ? BEARING : 0 });
      if (cam) map.flyTo({ ...cam, pitch, bearing: is3d ? BEARING : 0, duration: 1800, essential: true });
    } else {
      map.flyTo({ center: focus.lngLat, zoom: focus.zoom || 14.6, pitch, duration: 1600, curve: 1.3, essential: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, fKey]);

  const pKey = padding ? `${padding.top},${padding.right},${padding.bottom},${padding.left}` : '';
  useEffect(() => {
    if (!map || !padding) return;
    if (map.isMoving()) map.once('moveend', () => map.setPadding(padRef.current));
    else map.easeTo({ padding, duration: 400 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, pKey]);

  const toggle3d = () => {
    if (!map) return;
    const next = !is3d;
    setIs3d(next);
    map.setTerrain(next ? { source: 'terrain', exaggeration: 1.35 } : null);
    map.easeTo({ pitch: next ? PITCH : 0, bearing: next ? BEARING : 0, duration: 900 });
  };

  const zone = spots.find((s) => s.kind === 'zone');

  return (
    <div className="imap">
      <div ref={box} className="imap-canvas" />
      {map &&
        STATIONS.map((s) => (
          <MapMarker key={s.id} map={map} lngLat={[s.lng, s.lat]} className="imap-marker" zIndex={0}>
            <span className="istation" title={s.name}>
              <i />
            </span>
          </MapMarker>
        ))}
      {map &&
        spots.map((s) => (
          <MapMarker key={s.key} map={map} lngLat={s.lngLat} className="imap-marker" zIndex={s.kind === 'zone' ? 1 : 2}>
            {s.kind === 'zone' ? (
              <span className={`izone tone-${s.tone}`} aria-hidden="true">
                <i />
                <i />
                <b>
                  <AlertTriangle size={14} strokeWidth={2.2} />
                </b>
              </span>
            ) : (
              <button className={`ipin tone-${s.tone} ${activeSpot === s.key ? 'is-on' : ''}`} onClick={() => onSpot?.(s)} aria-label={`${s.label}, ${s.tag}`}>
                <span className="ipin-dot">{s.tone === 'bad' ? <AlertTriangle size={12} strokeWidth={2.4} /> : <Wrench size={11} strokeWidth={2.4} />}</span>
                <span className="ipin-label">
                  <strong>{s.label}</strong>
                  <em>{s.tag}</em>
                </span>
              </button>
            )}
          </MapMarker>
        ))}
      {map && zone && webcam && (
        <MapMarker map={map} lngLat={zone.lngLat} className="imap-marker" zIndex={3}>
          <span className="iwebcam-anchor">{webcam}</span>
        </MapMarker>
      )}
      <div className="imap-ctl" role="toolbar" aria-label="Map controls">
        <button className="press" aria-label="Zoom in" onClick={() => map?.zoomIn()}>
          <Plus size={15} strokeWidth={1.7} />
        </button>
        <button className="press" aria-label="Zoom out" onClick={() => map?.zoomOut()}>
          <Minus size={15} strokeWidth={1.7} />
        </button>
        <button className="press" aria-label="Back to the incident" onClick={() => home && map?.flyTo({ center: home, zoom: 15, duration: 1000 })}>
          <LocateFixed size={15} strokeWidth={1.7} />
        </button>
        <button className={`press ${is3d ? 'is-on' : ''}`} aria-label={is3d ? 'Flat map' : '3D terrain'} aria-pressed={is3d} onClick={toggle3d}>
          <Mountain size={15} strokeWidth={1.7} />
        </button>
        <button className="press" aria-label="Face north" onClick={() => map?.easeTo({ bearing: 0, duration: 700 })}>
          <Compass size={15} strokeWidth={1.7} />
        </button>
      </div>
      {blocked && (
        <div className="imap-blocked">
          <ImageOff size={13} strokeWidth={1.8} /> Map imagery is blocked here; it loads on the deployed site.
        </div>
      )}
      <div className="imap-attr">{ATTRIBUTION.relief}</div>
    </div>
  );
}
