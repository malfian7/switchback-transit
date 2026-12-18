import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { Plus, Minus, LocateFixed, ImageOff } from 'lucide-react';
import { MAP_VIEW, ROUTES, STATIONS } from '../data/network.js';
import { measureLine, pointAlong, bearing, sliceLine, nearestOnLine } from '../lib/geo.js';
import { buildStyle, applyBasemap, ATTRIBUTION } from './mapStyle.js';
import { loadRouteGeometry } from './routing.js';
import { replaceLine } from '../sim/lines.js';
import { sim, useSim, formatEta } from '../sim/useSim.js';
import MapMarker from './MapMarker.jsx';
import './MapView.css';

const PROBE_TILE = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/12/1514/2261';
const easeOutQuint = (t) => 1 - (1 - t) ** 5;
const emptyLine = { type: 'Feature', geometry: { type: 'LineString', coordinates: [] }, properties: {} };

// "marching ants" for the dashed corridor
const DASH_STEPS = [
  [0, 4, 3], [0.5, 4, 2.5], [1, 4, 2], [1.5, 4, 1.5], [2, 4, 1], [2.5, 4, 0.5], [3, 4, 0],
  [0, 0.5, 3, 3.5], [0, 1, 3, 3], [0, 1.5, 3, 2.5], [0, 2, 3, 2], [0, 2.5, 3, 1.5], [0, 3, 3, 1], [0, 3.5, 3, 0.5],
];

function addRouteLayers(map) {
  for (const [id, r] of Object.entries(ROUTES)) {
    map.addSource(`route-${id}`, { type: 'geojson', data: emptyLine, lineMetrics: false });
    map.addLayer({
      id: `route-${id}-casing`,
      type: 'line',
      source: `route-${id}`,
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': '#000',
        'line-opacity': r.faint ? 0.3 : 0.45,
        'line-blur': 1.5,
        'line-width': ['interpolate', ['linear'], ['zoom'], 10, 3, 14, 7, 17, 12],
      },
    });
    map.addLayer({
      id: `route-${id}-line`,
      type: 'line',
      source: `route-${id}`,
      layout: { 'line-cap': r.dashed ? 'butt' : 'round', 'line-join': 'round' },
      paint: {
        'line-color': r.color,
        'line-opacity': r.faint ? 0.65 : 0.95,
        'line-width': ['interpolate', ['linear'], ['zoom'], 10, r.faint ? 1 : 1.4, 14, r.faint ? 2 : 3, 17, r.faint ? 3.5 : 5],
        ...(r.dashed ? { 'line-dasharray': DASH_STEPS[0] } : {}),
      },
    });
  }
}

const RATES = [1, 4, 16];

const MapView = forwardRef(function MapView({ vehicles, selectedId, onSelect, basemap, alertStations, active = true, simRate, onSimRate }, ref) {
  const activeRef = useRef(active);
  activeRef.current = active;
  const live = useSim();
  const box = useRef(null);
  const mapRef = useRef(null);
  const [map, setMap] = useState(null);
  const lines = useRef({});
  const [readyRoutes, setReadyRoutes] = useState({});
  const [routeSource, setRouteSource] = useState(null);
  const [tilesFailed, setTilesFailed] = useState(false);
  const [hoverStation, setHoverStation] = useState(null);
  const [snapped, setSnapped] = useState({}); // station id -> [lng, lat] on the drawn line
  const vehMarkers = useRef({});
  const vehEls = useRef({});
  const positions = useRef({});
  const basemapRef = useRef(basemap);
  basemapRef.current = basemap;
  const selectedRef = useRef(selectedId);
  selectedRef.current = selectedId;

  /* ---------- create the map once ---------- */
  useEffect(() => {
    const m = new maplibregl.Map({
      container: box.current,
      style: buildStyle(),
      center: MAP_VIEW.center,
      zoom: MAP_VIEW.introZoom,
      minZoom: MAP_VIEW.minZoom,
      maxZoom: MAP_VIEW.maxZoom,
      maxBounds: MAP_VIEW.bounds,
      attributionControl: false,
      dragRotate: false,
      pitchWithRotate: false,
      fadeDuration: 200,
    });
    m.touchZoomRotate.disableRotation();
    m.keyboard.disableRotation();
    mapRef.current = m;
    if (import.meta.env.DEV) window.__switchbackMap = m; // handy in devtools

    // probe one imagery tile: if it can't load (offline, blocked by a sandbox
    // or a strict CSP) tell the user instead of showing an empty map
    const probe = new Image();
    probe.crossOrigin = 'anonymous';
    const probeTimer = setTimeout(() => setTilesFailed(true), 6000);
    probe.onload = () => clearTimeout(probeTimer);
    probe.onerror = () => {
      clearTimeout(probeTimer);
      setTilesFailed(true);
    };
    probe.src = PROBE_TILE;
    // tile errors are reported by the probe above; keep the console quiet
    m.on('error', () => {});

    const padding = () => {
      const stage = box.current?.closest('.stage');
      const dock = stage?.querySelector('.dock');
      const insp = box.current?.closest('.live')?.querySelector('.insp');
      const overlay = dock && getComputedStyle(dock).position === 'absolute';
      // on narrower screens the inspector floats over the map's right side
      const floating = insp && getComputedStyle(insp).position === 'absolute';
      return {
        top: overlay ? 120 : 110,
        bottom: overlay ? dock.offsetHeight + 24 : 20,
        left: 20,
        right: floating ? insp.offsetWidth + 30 : 20,
      };
    };

    // initialise as soon as the style is usable; don't wait for every tile
    let inited = false;
    const init = () => {
      // 'style.load' fires once the style is parsed, before any tile arrives
      if (inited || !m.getStyle()) return;
      inited = true;
      applyBasemap(m, basemapRef.current);
      addRouteLayers(m);
      setMap(m);
      // settle in from a wider view onto the city centre
      m.setPadding(padding());
      m.easeTo({ center: MAP_VIEW.center, zoom: MAP_VIEW.zoom, duration: 2400, easing: easeOutQuint });

      // fetch every corridor, then draw each one in
      const sources = [];
      Object.entries(ROUTES).forEach(([id, route], i) => {
        loadRouteGeometry(id, route).then(({ coords, source }) => {
          if (!mapRef.current) return;
          sources.push(source);
          setRouteSource(sources.includes('straight') ? 'straight' : sources[0]);
          const line = measureLine(coords);
          lines.current[id] = line;
          // the simulation drives on the same geometry the map draws
          if (source === 'osrm' || source === 'cache') replaceLine(id, coords);
          if (source !== 'straight') {
            // sit each interchange exactly on the street the line uses
            setSnapped((prev) => {
              const next = { ...prev };
              for (const s of STATIONS) {
                if (!s.routes.includes(id) || next[s.id]) continue;
                const hit = nearestOnLine(line, [s.lng, s.lat]);
                if (hit.dist < 350) next[s.id] = hit.point;
              }
              return next;
            });
          }
          const src = m.getSource(`route-${id}`);
          const start = performance.now() + 500 + i * 180;
          const dur = 1500;
          const step = (now) => {
            const t = Math.min(1, Math.max(0, (now - start) / dur));
            src?.setData({ ...emptyLine, geometry: { type: 'LineString', coordinates: sliceLine(line, easeOutQuint(t)) } });
            if (t < 1) requestAnimationFrame(step);
            else setReadyRoutes((r) => ({ ...r, [id]: true }));
          };
          requestAnimationFrame(step);
        });
      });
    };
    m.on('style.load', init);
    m.on('load', init);

    // keep the camera's centre clear of the panels floating over the map
    const syncPadding = () => {
      const next = padding();
      const cur = m.getPadding();
      const changed = ['top', 'bottom', 'left', 'right'].some((k) => Math.abs(cur[k] - next[k]) > 4);
      if (!changed) return;
      // setPadding would cut a running camera animation short: wait for it
      if (m.isMoving()) m.once('moveend', syncPadding);
      else m.setPadding(next);
    };
    const ro = new ResizeObserver(() => {
      m.resize();
      if (inited) syncPadding();
    });
    ro.observe(box.current);

    // marching dashes on the dashed corridor
    let dashStep = 0;
    const dashTimer = setInterval(() => {
      const id = Object.keys(ROUTES).find((k) => ROUTES[k].dashed);
      if (id && m.getLayer(`route-${id}-line`)) {
        dashStep = (dashStep + 1) % DASH_STEPS.length;
        m.setPaintProperty(`route-${id}-line`, 'line-dasharray', DASH_STEPS[dashStep]);
      }
    }, 90);

    return () => {
      clearTimeout(probeTimer);
      probe.onload = probe.onerror = null;
      clearInterval(dashTimer);
      ro.disconnect();
      mapRef.current = null;
      m.remove();
    };
  }, []);

  useEffect(() => {
    if (map) applyBasemap(map, basemap);
  }, [map, basemap]);

  /* ---------- camera API for the rest of the app ---------- */
  const flyTo = useCallback((lng, lat, zoom = 15) => {
    mapRef.current?.flyTo({ center: [lng, lat], zoom, duration: 1500, curve: 1.35, essential: true });
  }, []);

  useImperativeHandle(ref, () => ({
    flyTo,
    focusVehicle: (id, zoom = 13.5) => {
      const p = positions.current[id];
      if (p) flyTo(p[0], p[1], zoom);
    },
  }));

  /* ---------- vehicles move along road geometry every frame ---------- */
  useEffect(() => {
    if (!map) return undefined;
    let raf;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      if (!activeRef.current) return; // page hidden: the simulation keeps running, the map rests
      const { clientWidth: w, clientHeight: h } = box.current;
      const pad = map.getPadding();
      for (const v of vehicles) {
        const marker = vehMarkers.current[v.id];
        const pos = sim.position(v.id);
        if (!marker || !pos) continue;
        positions.current[v.id] = pos.lngLat;
        marker.setLngLat(pos.lngLat);
        const el = vehEls.current[v.id];
        if (!el) continue;
        const arrow = el.querySelector('[data-heading]');
        if (arrow) arrow.style.transform = `rotate(${pos.heading}deg)`;
        if (v.id === selectedRef.current) {
          // keep the load card on screen near panels and edges
          const p = map.project(pos.lngLat);
          el.dataset.flipY = p.y > h - pad.bottom - 50 ? '1' : '0';
          el.dataset.flipX = p.x > w - 230 ? '1' : '0';
        }
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [map, vehicles]);

  const selLive = live[selectedId];
  const load = selLive?.load ?? 0;

  useEffect(() => {
    if (active && mapRef.current) mapRef.current.resize();
  }, [active]);

  const zoomBy = (delta) => mapRef.current?.easeTo({ zoom: mapRef.current.getZoom() + delta, duration: 380, easing: easeOutQuint });

  return (
    <div className="map">
      <div className="map-canvas" ref={box} role="application" aria-label="Live map. Drag to pan, scroll to zoom." />
      <div className="map-vignette" aria-hidden="true" />

      {map &&
        STATIONS.filter((s) => s.marked).map((s, i) => {
          const alarm = alertStations.includes(s.name);
          return (
            <MapMarker key={s.id} map={map} lngLat={snapped[s.id] || [s.lng, s.lat]} className="station-mk" zIndex={hoverStation === s.id ? 4 : 1}>
              <motion.button
                className={`station tone-${s.tone || 'plain'} ${alarm ? 'is-alarm' : ''}`}
                initial={{ opacity: 0, scale: 0.6 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.9 + i * 0.04, type: 'spring', stiffness: 420, damping: 26 }}
                onMouseEnter={() => setHoverStation(s.id)}
                onMouseLeave={() => setHoverStation(null)}
                onFocus={() => setHoverStation(s.id)}
                onBlur={() => setHoverStation(null)}
                onClick={() => flyTo(s.lng, s.lat, 14.5)}
                aria-label={`${s.name} station${alarm ? ', capacity alert' : ''}`}
              >
                {alarm && <span className="station-pulse" />}
                <span className="station-dot" />
                <AnimatePresence>
                  {hoverStation === s.id && (
                    <motion.span
                      className="station-tip"
                      initial={{ opacity: 0, y: 4, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 2, scale: 0.98, transition: { duration: 0.1 } }}
                      transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }}
                    >
                      {s.name}
                      <span className="station-tip-sub">{s.routes.join(' · ')}</span>
                    </motion.span>
                  )}
                </AnimatePresence>
              </motion.button>
            </MapMarker>
          );
        })}

      {map &&
        vehicles.map((v) => {
          const on = v.id === selectedId;
          const tone = v.delay ? 'late' : v.route === 'L12' ? 'lime' : 'plain';
          const first = ROUTES[v.route].stops[0];
          return (
            <MapMarker
              key={v.id}
              map={map}
              lngLat={[first[1], first[2]]}
              className="veh"
              zIndex={on ? 6 : 3}
              onMarker={(mk) => (vehMarkers.current[v.id] = mk)}
            >
              <div ref={(el) => (vehEls.current[v.id] = el)} className="veh-wrap">
                <motion.button
                  className={`veh-inner tone-${tone} ${on ? 'is-on' : ''}`}
                  onClick={() => onSelect(v.id)}
                  aria-label={`${v.name}, ${live[v.id]?.load ?? v.load}% load, next stop ${live[v.id]?.next ?? ''}`}
                  aria-pressed={on}
                  initial={{ opacity: 0, scale: 0.5 }}
                  animate={readyRoutes[v.route] ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.5 }}
                  transition={{ type: 'spring', stiffness: 380, damping: 26 }}
                >
                  <AnimatePresence>
                    {on && (
                      <motion.span
                        className="veh-ring"
                        initial={{ opacity: 0, scale: 0.7 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.8 }}
                        transition={{ duration: 0.4, ease: [0.23, 1, 0.32, 1] }}
                      />
                    )}
                  </AnimatePresence>
                  {on && <span className="veh-halo" />}
                  <span className="veh-core">
                    <span className="veh-arrow" data-heading>
                      <svg viewBox="0 0 12 12" width="100%" height="100%">
                        <path d="M6 1.2 L10.4 10.6 L6 8.4 L1.6 10.6 Z" fill="currentColor" />
                      </svg>
                    </span>
                  </span>
                  <AnimatePresence>
                    {on && (
                      <motion.span
                        className="veh-pop"
                        initial={{ opacity: 0, scale: 0.94, x: -6 }}
                        animate={{ opacity: 1, scale: 1, x: 0 }}
                        exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.12 } }}
                        transition={{ duration: 0.32, ease: [0.23, 1, 0.32, 1], delay: 0.1 }}
                      >
                        <span className="veh-pop-title">{v.name}</span>
                        <span className="veh-pop-meta num">
                          {selLive?.speed ?? 0} km/h · {load}% full
                        </span>
                        <span className="veh-pop-sub">
                          {selLive?.atStop ? `At ${selLive.atStop}, departs in ${formatEta(selLive.wait)}` : `Next ${selLive?.next ?? '—'} · ${formatEta(selLive?.eta)}`}
                        </span>
                      </motion.span>
                    )}
                  </AnimatePresence>
                </motion.button>
              </div>
            </MapMarker>
          );
        })}

      <AnimatePresence>
        {!map && (
          <motion.div className="map-loading" exit={{ opacity: 0, transition: { duration: 0.6 } }}>
            <span className="map-loading-spin" />
            Loading map
          </motion.div>
        )}
      </AnimatePresence>

      <div className="map-controls" role="group" aria-label="Map zoom">
        <button className="map-ctl press" aria-label="Zoom in" onClick={() => zoomBy(1)}>
          <Plus size={15} strokeWidth={1.6} />
        </button>
        <button
          className="map-ctl press"
          aria-label="Center on selected vehicle"
          onClick={() => {
            const p = positions.current[selectedId];
            if (p) flyTo(p[0], p[1], 14);
          }}
        >
          <LocateFixed size={15} strokeWidth={1.6} />
        </button>
        <button className="map-ctl press" aria-label="Zoom out" onClick={() => zoomBy(-1)}>
          <Minus size={15} strokeWidth={1.6} />
        </button>
        {onSimRate && (
          <div className="sim-rate" role="group" aria-label="Simulation speed">
            <span className={`sim-live ${simRate === 1 ? 'is-live' : ''}`}>{simRate === 1 ? 'Live' : 'Replay'}</span>
            {RATES.map((r) => (
              <button key={r} className={`sim-btn press ${simRate === r ? 'is-on' : ''}`} onClick={() => onSimRate(r)} aria-pressed={simRate === r}>
                {simRate === r && <motion.span layoutId="sim-pill" className="sim-pill" transition={{ type: 'spring', stiffness: 520, damping: 40 }} />}
                <span className="num">{r}×</span>
              </button>
            ))}
          </div>
        )}
        <AnimatePresence>
          {tilesFailed && (
            <motion.span
              className="map-notice"
              initial={{ opacity: 0, x: -6 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0 }}
              role="status"
            >
              <ImageOff size={13} strokeWidth={1.7} />
              Map imagery is blocked here. Run it locally or on Vercel to see the satellite view.
            </motion.span>
          )}
        </AnimatePresence>
      </div>

      <div className="map-attrib">
        {ATTRIBUTION[basemap]}
        {routeSource && routeSource !== 'straight' && ' · Routes © OSRM, OpenStreetMap'}
        {routeSource === 'straight' && ' · Routes approximate (routing offline)'}
      </div>
    </div>
  );
});

export default MapView;
