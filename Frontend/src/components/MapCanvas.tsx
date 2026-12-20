import { useEffect, useRef } from 'react';
import L from 'leaflet';
import type { AnimalProfile, CityId, ShelterSpace } from '../types';
import { CITIES } from '../data/seed';
import { getOpenBeds, getStatusLabel } from '../utils/ledger';

interface MapCanvasProps {
  animals: AnimalProfile[];
  shelters: ShelterSpace[];
  selectedType: 'animal' | 'shelter' | null;
  selectedId: string | null;
  activeCity: CityId | 'all';
  onSelectAnimal: (id: string) => void;
  onSelectShelter: (id: string) => void;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function MapCanvas({
  animals,
  shelters,
  selectedType,
  selectedId,
  activeCity,
  onSelectAnimal,
  onSelectShelter,
}: MapCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerLayerRef = useRef<L.LayerGroup | null>(null);
  const lastCityRef = useRef<CityId | 'all' | null>(null);
  const lastBoundsRef = useRef('');
  const callbacksRef = useRef({ onSelectAnimal, onSelectShelter });
  callbacksRef.current = { onSelectAnimal, onSelectShelter };

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const delhi = CITIES.delhi;
    const map = L.map(containerRef.current, {
      center: [delhi.lat, delhi.lng],
      zoom: delhi.zoom,
      zoomControl: false,
      preferCanvas: false,
    });

    L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}',
      {
        attribution: 'Tiles &copy; Esri &mdash; Esri, DeLorme, NAVTEQ',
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

    L.control.zoom({ position: 'bottomright' }).addTo(map);

    const layerGroup = L.layerGroup().addTo(map);
    mapRef.current = map;
    markerLayerRef.current = layerGroup;

    // Ensure tiles compute dimensions cleanly after mount
    const resizeTimer = window.setTimeout(() => {
      map.invalidateSize();
    }, 120);

    return () => {
      window.clearTimeout(resizeTimer);
      map.remove();
      mapRef.current = null;
      markerLayerRef.current = null;
    };
  }, []);

  // Re-render markers whenever filtered items or selection change
  useEffect(() => {
    const layerGroup = markerLayerRef.current;
    const map = mapRef.current;
    if (!layerGroup || !map) return;

    layerGroup.clearLayers();

    // Render shelter markers slightly beneath selected animals
    shelters.forEach((shelter) => {
      const openBeds = getOpenBeds(shelter);
      const isSelected = selectedType === 'shelter' && selectedId === shelter.id;
      const html = `
        <div class="wl-shelter-pin ${isSelected ? 'is-selected' : ''}">
          <span aria-hidden="true">⌂</span>
          <span>${openBeds}/${shelter.totalCapacity}</span>
        </div>
      `;

      const icon = L.divIcon({
        className: 'wl-marker-wrapper',
        html,
        iconSize: [60, 28],
        iconAnchor: [30, 14],
      });

      const marker = L.marker([shelter.lat, shelter.lng], {
        icon,
        title: `Shelter ${shelter.name}, ${openBeds} of ${shelter.totalCapacity} beds open`,
        alt: `Shelter ${shelter.name}, ${openBeds} of ${shelter.totalCapacity} beds open`,
        zIndexOffset: isSelected ? 600 : 100,
      });

      marker.on('click', () => {
        callbacksRef.current.onSelectShelter(shelter.id);
      });

      marker.addTo(layerGroup);
    });

    // Render animal photograph markers
    animals.forEach((animal) => {
      const isSelected = selectedType === 'animal' && selectedId === animal.id;
      const initials = escapeHtml(animal.name.slice(0, 2).toUpperCase());
      const safeName = escapeHtml(animal.name);
      const statusText = getStatusLabel(animal.status);
      const safeUrl = escapeHtml(animal.photoUrl);

      const mediaHtml = animal.photoUrl
        ? `<img src="${safeUrl}" alt="${safeName}" referrerpolicy="no-referrer" />`
        : `<div class="wl-animal-pin-fallback">${initials}</div>`;

      const html = `
        <div class="wl-animal-pin status-${animal.status} ${isSelected ? 'is-selected' : ''}">
          <span class="wl-pin-label">${safeName}</span>
          <span class="wl-animal-pin-inner">${mediaHtml}</span>
        </div>
      `;

      const icon = L.divIcon({
        className: 'wl-marker-wrapper',
        html,
        iconSize: [50, 56],
        iconAnchor: [25, 54],
      });

      const marker = L.marker([animal.lat, animal.lng], {
        icon,
        title: `${animal.name}, ${animal.species}, ${statusText} in ${animal.neighborhood}`,
        alt: `${animal.name}, ${animal.species}, ${statusText} in ${animal.neighborhood}`,
        zIndexOffset: isSelected ? 900 : animal.status === 'urgent' ? 400 : 250,
      });

      marker.on('click', () => {
        callbacksRef.current.onSelectAnimal(animal.id);
      });

      marker.addTo(layerGroup);
    });
  }, [animals, shelters, selectedType, selectedId]);

  // Smoothly fly to selected city when city selector changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (activeCity === 'all') {
      const coords: [number, number][] = [
        ...animals.map((a) => [a.lat, a.lng] as [number, number]),
        ...shelters.map((s) => [s.lat, s.lng] as [number, number]),
      ];
      const boundsKey = JSON.stringify(coords);
      if (lastCityRef.current === activeCity && lastBoundsRef.current === boundsKey) return;
      lastBoundsRef.current = boundsKey;
      lastCityRef.current = activeCity;
      if (coords.length > 0) {
        const bounds = L.latLngBounds(coords);
        map.flyToBounds(bounds.pad(0.25), { duration: 0.7, maxZoom: 12 });
      }
      return;
    }

    if (lastCityRef.current === activeCity) return;
    lastCityRef.current = activeCity;

    const city = CITIES[activeCity];
    if (city) {
      map.flyTo([city.lat, city.lng], city.zoom, { duration: 0.7 });
    }
  }, [activeCity, animals, shelters]);

  // Gently pan to selected entity when clicked from list or jumped from another page
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selectedId || !selectedType) return;

    if (selectedType === 'animal') {
      const target = animals.find((a) => a.id === selectedId);
      if (target) {
        map.panTo([target.lat, target.lng], { animate: true, duration: 0.45 });
      }
    } else {
      const target = shelters.find((s) => s.id === selectedId);
      if (target) {
        map.panTo([target.lat, target.lng], { animate: true, duration: 0.45 });
      }
    }
  }, [selectedId, selectedType, animals, shelters]);

  return (
    <div
      ref={containerRef}
      data-testid="winter-map-canvas"
      className="winter-map-container w-full h-full z-0"
      aria-label="Interactive geographical map of reported animals and winter shelters across India"
    />
  );
}
