import { useEffect, useRef } from 'react';
import L from 'leaflet';

interface MapPickerProps {
  lat: number;
  lng: number;
  zoom?: number;
  onChange: (lat: number, lng: number) => void;
  ariaLabel?: string;
}

export function MapPicker({
  lat,
  lng,
  zoom = 13,
  onChange,
  ariaLabel = 'Click on the map to place the location pin',
}: MapPickerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [lat, lng],
      zoom,
      zoomControl: true,
    });

    L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}',
      {
        attribution: 'Tiles &copy; Esri',
        maxZoom: 16,
      },
    ).addTo(map);

    L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Reference/MapServer/tile/{z}/{y}/{x}',
      {
        maxZoom: 16,
        opacity: 0.9,
      },
    ).addTo(map);

    const icon = L.divIcon({
      className: 'wl-marker-wrapper',
      html: '<div class="wl-picker-pin" aria-hidden="true"></div>',
      iconSize: [24, 24],
      iconAnchor: [12, 12],
    });

    const marker = L.marker([lat, lng], { icon, draggable: true }).addTo(map);

    marker.on('dragend', () => {
      const pos = marker.getLatLng();
      onChangeRef.current(Number(pos.lat.toFixed(5)), Number(pos.lng.toFixed(5)));
    });

    map.on('click', (e: L.LeafletMouseEvent) => {
      const nextLat = Number(e.latlng.lat.toFixed(5));
      const nextLng = Number(e.latlng.lng.toFixed(5));
      marker.setLatLng([nextLat, nextLng]);
      onChangeRef.current(nextLat, nextLng);
    });

    mapRef.current = map;
    markerRef.current = marker;

    const t = window.setTimeout(() => map.invalidateSize(), 150);

    return () => {
      window.clearTimeout(t);
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!mapRef.current || !markerRef.current) return;
    markerRef.current.setLatLng([lat, lng]);
    const current = mapRef.current.getCenter();
    const dist = Math.abs(current.lat - lat) + Math.abs(current.lng - lng);
    if (dist > 0.08) {
      mapRef.current.flyTo([lat, lng], zoom, { duration: 0.5 });
    }
  }, [lat, lng, zoom]);

  return (
    <div
      ref={containerRef}
      data-testid="map-picker"
      className="winter-map-container w-full h-full min-h-[300px] rounded-md overflow-hidden border border-white/12"
      aria-label={ariaLabel}
    />
  );
}
