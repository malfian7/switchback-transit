import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import maplibregl from 'maplibre-gl';

/**
 * Renders React children inside a MapLibre HTML marker.
 * `onMarker` receives the Marker instance so callers can move it every frame
 * without re-rendering React.
 */
export default function MapMarker({ map, lngLat, onMarker, className = '', zIndex, children }) {
  const [el] = useState(() => {
    const d = document.createElement('div');
    d.className = className;
    return d;
  });

  useEffect(() => {
    if (!map) return undefined;
    const marker = new maplibregl.Marker({ element: el, anchor: 'center', subpixelPositioning: true }).setLngLat(lngLat).addTo(map);
    markerRef.current = marker;
    onMarker?.(marker);
    return () => {
      markerRef.current = null;
      onMarker?.(null);
      marker.remove();
    };
    // the marker is created once per map; position updates go through onMarker
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map]);

  const markerRef = useRef(null);
  useEffect(() => {
    markerRef.current?.setLngLat(lngLat);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lngLat[0], lngLat[1]]);

  const prev = useRef(className);
  useEffect(() => {
    // MapLibre owns some classes on this element; only swap our own
    prev.current.split(' ').filter(Boolean).forEach((c) => el.classList.remove(c));
    className.split(' ').filter(Boolean).forEach((c) => el.classList.add(c));
    prev.current = className;
    el.style.zIndex = zIndex ?? '';
  }, [el, className, zIndex]);

  return createPortal(children, el);
}
