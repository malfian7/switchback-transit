import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, MotionConfig } from 'framer-motion';
import { CheckCircle2, Info } from 'lucide-react';
import TopBar from './components/TopBar.jsx';
import Rail from './components/Rail.jsx';
import MapHeader from './components/MapHeader.jsx';
import WarningPanel from './components/WarningPanel.jsx';
import Dock from './components/Dock.jsx';
import Inspector from './components/Inspector.jsx';
import MapView from './map/MapView.jsx';
import { FLEETS, fleetOf } from './data/fleet.js';
import { makeEfficiencySeries } from './data/metrics.js';
import { OpsProvider, useOps } from './app/store.jsx';
import { useHashRoute, PAGES } from './app/router.js';
import { sim } from './sim/useSim.js';
import './App.css';

const FleetPage = lazy(() => import('./pages/FleetPage.jsx'));
const RoutesPage = lazy(() => import('./pages/RoutesPage.jsx'));
const AnalyticsPage = lazy(() => import('./pages/AnalyticsPage.jsx'));
const MaintenancePage = lazy(() => import('./pages/MaintenancePage.jsx'));
const IncidentsPage = lazy(() => import('./pages/IncidentsPage.jsx'));
const CrewPage = lazy(() => import('./pages/CrewPage.jsx'));
const PAGE_VIEWS = {
  fleet: FleetPage,
  routes: RoutesPage,
  analytics: AnalyticsPage,
  maintenance: MaintenancePage,
  incidents: IncidentsPage,
  crew: CrewPage,
};

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <OpsProvider>
        <Shell />
      </OpsProvider>
    </MotionConfig>
  );
}

function Shell() {
  const [page, navigate] = useHashRoute();
  const ops = useOps();
  const [fleet, setFleet] = useState('bus');
  const [selectedId, setSelectedId] = useState('bus-6023');
  const [basemap, setBasemap] = useState('relief');
  const [simRate, setSimRate] = useState(1);
  const [series, setSeries] = useState(makeEfficiencySeries);
  const mapRef = useRef(null);
  const onMap = page === 'live-map';

  const vehicles = FLEETS[fleet].vehicles;
  const selected = vehicles.find((v) => v.id === selectedId) || vehicles[0];

  useEffect(() => sim.setRate(simRate), [simRate]);

  // efficiency drifts with live reports
  useEffect(() => {
    const t = setInterval(() => {
      setSeries((s) => s.map((p, i) => (i > s.length - 12 ? { ...p, v: Math.round((p.v + (Math.random() - 0.5) * 1.2) * 10) / 10 } : p)));
    }, 6000);
    return () => clearInterval(t);
  }, []);
  const efficiency = useMemo(() => Math.round((series.reduce((a, p) => a + p.v, 0) / series.length) * 10) / 10, [series]);

  // Alt+1…7 switches page
  useEffect(() => {
    const onKey = (e) => {
      if (!e.altKey || e.ctrlKey || e.metaKey) return;
      const n = Number(e.key);
      if (n >= 1 && n <= PAGES.length) {
        e.preventDefault();
        navigate(PAGES[n - 1].key);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [navigate]);

  const selectVehicle = useCallback((id, focus = true) => {
    setSelectedId(id);
    if (focus) setTimeout(() => mapRef.current?.focusVehicle(id, 13.2), 30);
  }, []);

  const changeFleet = useCallback((key) => {
    setFleet(key);
    setSelectedId(FLEETS[key].vehicles[0].id);
  }, []);

  /** Show any in-service vehicle on the live map (from any page). */
  const showOnMap = useCallback(
    (id) => {
      const key = fleetOf(id);
      if (!key) return;
      if (!FLEETS[key].vehicles.some((v) => v.id === id)) {
        ops.toast('That vehicle is not in service, so it is not on the map', 'info');
        return;
      }
      setFleet(key);
      setSelectedId(id);
      navigate('live-map');
      setTimeout(() => mapRef.current?.focusVehicle(id, 13.8), 160);
    },
    [navigate, ops]
  );

  const openOn = useCallback(
    (pageKey, id) => {
      if (id) ops.open(pageKey, id);
      navigate(pageKey);
    },
    [navigate, ops]
  );

  const View = PAGE_VIEWS[page];

  return (
    <div className={`app ${onMap ? 'on-map' : 'on-page'}`}>
      <TopBar
        active={page}
        onNav={navigate}
        onPickVehicle={(fleetKey, id) => showOnMap(id)}
        onPickStation={(s) => {
          navigate('live-map');
          setTimeout(() => mapRef.current?.flyTo(s.lng, s.lat, 14.5), 120);
        }}
      />

      <div className="live" aria-hidden={!onMap}>
        <Rail
          fleet={fleet}
          onFleet={changeFleet}
          selectedId={selected.id}
          onSelect={selectVehicle}
          onOpenFleet={(status) => openOn('fleet', `filter:${fleet}:${status}`)}
          onOpenAnalytics={() => navigate('analytics')}
          efficiency={efficiency}
          series={series}
        />
        <main className="stage">
          <MapView
            ref={mapRef}
            vehicles={vehicles}
            selectedId={selected.id}
            onSelect={(id) => selectVehicle(id, false)}
            basemap={basemap}
            alertStations={ops.dispatch === 'done' ? [] : ['Kotor Bus Station']}
            active={onMap}
            simRate={simRate}
            onSimRate={setSimRate}
          />
          <MapHeader vehicles={vehicles} selected={selected} onSelect={selectVehicle} basemap={basemap} onBasemap={setBasemap} />
          <Dock onOpen={(key) => navigate(key)} />
        </main>
        <Inspector vehicle={selected} onOpenVehicle={(id) => openOn('fleet', id)} onOpenRoute={(id) => openOn('routes', id)}>
            <WarningPanel
              dispatch={ops.dispatch}
              onDispatch={ops.dispatchReserve}
              onShowVehicle={showOnMap}
              onOpenIncident={(id) => openOn('incidents', id)}
            />
        </Inspector>
      </div>

      <AnimatePresence mode="wait">
        {View && (
          <motion.div
            key={page}
            className="page-layer"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4, transition: { duration: 0.14 } }}
            transition={{ duration: 0.32, ease: [0.23, 1, 0.32, 1] }}
          >
            <Suspense fallback={<div className="page-loading">Loading</div>}>
              <View onShowOnMap={showOnMap} onNavigate={openOn} />
            </Suspense>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="toasts" aria-live="polite">
        <AnimatePresence>
          {ops.toasts.map((t) => (
            <motion.div
              key={t.id}
              layout
              className={`toast toast-${t.tone}`}
              initial={{ opacity: 0, y: 12, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.98, transition: { duration: 0.16 } }}
              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            >
              {t.tone === 'info' ? <Info size={14} strokeWidth={1.8} /> : <CheckCircle2 size={14} strokeWidth={1.8} />}
              {t.text}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}
