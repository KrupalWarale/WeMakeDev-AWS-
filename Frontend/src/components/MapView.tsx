import { useMemo, useState } from 'react';
import { Search, SlidersHorizontal, ChevronUp, ChevronDown, Plus, X } from 'lucide-react';
import type {
  AnimalProfile,
  AssistanceType,
  CityId,
  MapFilters,
  ShelterSpace,
} from '../types';
import { CITY_LIST, CITIES } from '../data/seed';
import { filterEntities, getOpenBeds, getStatusColor, getStatusLabel } from '../utils/ledger';
import { MapCanvas } from './MapCanvas';
import { AnimalDetailDrawer } from './AnimalDetailDrawer';
import { ShelterDetailDrawer } from './ShelterDetailDrawer';
import { FallbackImage } from './FallbackImage';

interface MapViewProps {
  currentUserId?: string;
  animals: AnimalProfile[];
  shelters: ShelterSpace[];
  filters: MapFilters;
  onFiltersChange: (next: MapFilters) => void;
  selectedType: 'animal' | 'shelter' | null;
  selectedId: string | null;
  onSelectAnimal: (id: string | null) => void;
  onSelectShelter: (id: string | null) => void;
  onDonateForAnimal: (animalId: string) => void;
  onOfferAssistance: (
    animalId: string,
    payload: { type: AssistanceType; note: string; shelterId?: string },
  ) => Promise<void>;
  onAddCareUpdate: (animalId: string, payload: { note: string; file?: File }) => Promise<void>;
  onAssignAnimalToShelter: (animalId: string, shelterId: string) => Promise<void>;
  onOpenReport: () => void;
}

export function MapView({
  animals,
  shelters,
  filters,
  onFiltersChange,
  selectedType,
  selectedId,
  onSelectAnimal,
  onSelectShelter,
  onDonateForAnimal,
  onOfferAssistance,
  onAddCareUpdate,
  onAssignAnimalToShelter,
  onOpenReport,
  currentUserId,
}: MapViewProps) {
  const [queueOpen, setQueueOpen] = useState(false);
  const [filtersExpanded, setFiltersExpanded] = useState(true);

  const filtered = useMemo(
    () => filterEntities(animals, shelters, filters),
    [animals, shelters, filters],
  );

  const selectedAnimal = useMemo(
    () => (selectedType === 'animal' && selectedId ? animals.find((a) => a.id === selectedId) : null),
    [animals, selectedType, selectedId],
  );

  const selectedShelter = useMemo(
    () =>
      selectedType === 'shelter' && selectedId ? shelters.find((s) => s.id === selectedId) : null,
    [shelters, selectedType, selectedId],
  );

  const activeCityConfig = filters.city === 'all' ? null : CITIES[filters.city];
  const totalOpenBeds = filtered.shelters.reduce((sum, s) => sum + getOpenBeds(s), 0);

  return (
    <section
      aria-label="Interactive shelter and animal map"
      className="relative w-full h-[calc(100vh-112px)] md:h-[calc(100vh-56px)] overflow-hidden"
    >
      <MapCanvas
        animals={filtered.animals}
        shelters={filtered.shelters}
        selectedType={selectedType}
        selectedId={selectedId}
        activeCity={filters.city}
        onSelectAnimal={(id) => onSelectAnimal(id)}
        onSelectShelter={(id) => onSelectShelter(id)}
      />

      {/* Floating search & filter panel (top-left) */}
      <div className="absolute top-3 left-3 right-3 md:right-auto md:top-4 md:left-4 z-20 md:w-[372px] bg-[#161816]/94 backdrop-blur-md border border-white/12 rounded-md shadow-2xl overflow-hidden">
        <div className="flex items-center gap-2 px-3 py-2">
          <Search className="w-4 h-4 text-[#F5AD28] shrink-0" />
          <input
            type="search"
            aria-label="Search animals, shelters, or neighborhoods"
            value={filters.query}
            onChange={(e) => onFiltersChange({ ...filters, query: e.target.value })}
            placeholder="Search locality, animal, or shelter..."
            className="flex-1 min-w-0 bg-transparent text-[13px] text-[#F7F2E8] placeholder:text-white/45 focus:outline-none"
          />
          {filters.query && (
            <button
              type="button"
              onClick={() => onFiltersChange({ ...filters, query: '' })}
              aria-label="Clear search query"
              className="p-1 text-white/55 hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setFiltersExpanded((v) => !v)}
            aria-expanded={filtersExpanded}
            aria-label="Toggle map filters"
            className={`p-1.5 rounded border transition-colors ${
              filtersExpanded
                ? 'bg-[#262925] border-white/15 text-[#F5AD28]'
                : 'border-transparent text-white/60 hover:bg-[#262925] hover:text-white'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
          </button>
        </div>

        {filtersExpanded && (
          <div className="px-3 pb-3 pt-2 border-t border-white/10 space-y-2.5">
            {/* Layer mode segmented toggle */}
            <div className="flex items-center justify-between gap-2">
              <div
                role="group"
                aria-label="Map layer mode"
                className="flex items-center p-0.5 bg-[#0E1010] border border-white/10 rounded-md flex-1"
              >
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'animals', label: 'Animals' },
                    { id: 'shelters', label: 'Shelters' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onFiltersChange({ ...filters, mode: item.id })}
                    className={`flex-1 py-1 text-[12px] font-medium rounded whitespace-nowrap transition-colors ${
                      filters.mode === item.id
                        ? 'bg-[#F5AD28] text-[#181A18] font-semibold'
                        : 'text-white/65 hover:text-white'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <select
                aria-label="Select city"
                value={filters.city}
                onChange={(e) =>
                  onFiltersChange({ ...filters, city: e.target.value as CityId | 'all' })
                }
                className="px-2.5 py-1.5 text-[12px] font-medium bg-[#0E1010] border border-white/12 rounded-md text-[#F7F2E8]"
              >
                <option value="all">All India</option>
                {CITY_LIST.map((city) => (
                  <option key={city.id} value={city.id}>
                    {city.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Interactive status & species filter buttons */}
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'all', label: 'Any status' },
                    { id: 'urgent', label: 'Urgent' },
                    { id: 'needs_shelter', label: 'Needs shelter' },
                    { id: 'sheltered', label: 'Sheltered' },
                  ] as const
                ).map((s) => {
                  const active = filters.status === s.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => onFiltersChange({ ...filters, status: s.id })}
                      className={`px-2 py-1 text-[11.5px] font-medium rounded border whitespace-nowrap transition-colors ${
                        active
                          ? 'bg-[#F5AD28] text-[#181A18] border-[#F5AD28] font-semibold'
                          : 'bg-[#1F211E] text-white/70 border-white/10 hover:text-white hover:border-white/25'
                      }`}
                    >
                      {s.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  {(
                    [
                      { id: 'dog', label: 'Dogs' },
                      { id: 'cat', label: 'Cats' },
                    ] as const
                  ).map((sp) => {
                    const active = filters.species === sp.id;
                    return (
                      <button
                        key={sp.id}
                        type="button"
                        onClick={() =>
                          onFiltersChange({
                            ...filters,
                            species: active ? 'all' : sp.id,
                          })
                        }
                        className={`px-2.5 py-1 text-[11.5px] font-medium rounded border whitespace-nowrap transition-colors ${
                          active
                            ? 'bg-[#1C4B2E] text-white border-[#48B873]/50'
                            : 'bg-[#1F211E] text-white/70 border-white/10 hover:text-white hover:border-white/25'
                        }`}
                      >
                        {sp.label}
                      </button>
                    );
                  })}
                </div>

                {(filters.status !== 'all' ||
                  filters.species !== 'all' ||
                  filters.mode !== 'all' ||
                  filters.query.trim() !== '') && (
                  <button
                    type="button"
                    onClick={() =>
                      onFiltersChange({
                        ...filters,
                        mode: 'all',
                        status: 'all',
                        species: 'all',
                        query: '',
                      })
                    }
                    className="text-[11.5px] font-medium text-[#F5AD28] hover:underline whitespace-nowrap"
                  >
                    Reset filters
                  </button>
                )}
              </div>
            </div>

            {activeCityConfig && (
              <p className="text-[11.5px] text-white/65 leading-snug pt-1.5 border-t border-white/10">
                <span className="font-mono font-medium text-[#F5AD28] tabular-nums">
                  {activeCityConfig.avgNightTempC}°C seasonal reference
                </span>
                <span aria-hidden="true"> · </span>
                <span>{activeCityConfig.advisory}</span>
              </p>
            )}
          </div>
        )}
      </div>

      {/* Collapsible bottom-left field queue drawer */}
      <div className="hidden md:flex flex-col absolute bottom-4 left-4 z-20 w-[372px] bg-[#161816]/94 backdrop-blur-md border border-white/12 rounded-md shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between gap-2 px-3.5 py-2.5">
          <button
            type="button"
            onClick={() => setQueueOpen((v) => !v)}
            aria-expanded={queueOpen}
            className="flex items-center gap-2 text-[12.5px] font-medium text-[#F7F2E8] min-w-0"
          >
            {queueOpen ? (
              <ChevronDown className="w-4 h-4 text-[#F5AD28] shrink-0" />
            ) : (
              <ChevronUp className="w-4 h-4 text-[#F5AD28] shrink-0" />
            )}
            <span className="tabular-nums truncate">
              {filtered.animals.length} {filtered.animals.length === 1 ? 'animal' : 'animals'} ·{' '}
              {totalOpenBeds} {totalOpenBeds === 1 ? 'open bed' : 'open beds'}
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenReport}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11.5px] font-bold bg-[#F5AD28] text-[#181A18] rounded hover:bg-[#E59D18] transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Report animal</span>
          </button>
        </div>

        {queueOpen && (
          <div className="max-h-72 overflow-y-auto border-t border-white/10 divide-y divide-white/[0.06]">
            {filtered.animals.length === 0 && filtered.shelters.length === 0 && (
              <div className="p-4 text-[12.5px] text-white/60">
                No animals or shelters match the current filters.
              </div>
            )}

            {filtered.animals.map((animal) => (
              <button
                key={animal.id}
                type="button"
                onClick={() => onSelectAnimal(animal.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-left hover:bg-white/[0.05] transition-colors ${
                  selectedType === 'animal' && selectedId === animal.id ? 'bg-[#F5AD28]/10' : ''
                }`}
              >
                <FallbackImage
                  src={animal.photoUrl}
                  alt={animal.photoAlt}
                  label={animal.name}
                  className="w-10 h-10 rounded object-cover shrink-0 border border-white/12"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-[13px] font-semibold text-[#F7F2E8] truncate">
                      {animal.name}
                    </span>
                    <span
                      className="text-[11px] font-medium whitespace-nowrap shrink-0"
                      style={{ color: getStatusColor(animal.status) }}
                    >
                      {getStatusLabel(animal.status)}
                    </span>
                  </div>
                  <p className="text-[11.5px] text-white/55 truncate">
                    {animal.neighborhood}{Number.isFinite(animal.nightTempC) ? ` · ${animal.nightTempC}°C estimated low` : ''}
                  </p>
                </div>
              </button>
            ))}

            {filtered.shelters.map((shelter) => {
              const open = getOpenBeds(shelter);
              return (
                <button
                  key={shelter.id}
                  type="button"
                  onClick={() => onSelectShelter(shelter.id)}
                  className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 text-left hover:bg-white/[0.05] transition-colors ${
                    selectedType === 'shelter' && selectedId === shelter.id ? 'bg-[#1C4B2E]/30' : ''
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-[13px] font-semibold text-[#F7F2E8] truncate">
                      {shelter.name}
                    </p>
                    <p className="text-[11.5px] text-white/55 truncate">
                      {shelter.kind} · {shelter.neighborhood}
                    </p>
                  </div>
                  <span className="text-[11.5px] font-mono font-medium text-[#52C07D] tabular-nums whitespace-nowrap shrink-0">
                    {open}/{shelter.totalCapacity} open
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Subtle mobile quick-count strip when no drawer is open */}
      {!selectedAnimal && !selectedShelter && (
        <div className="md:hidden fixed bottom-16 left-3 right-3 z-20 flex items-center justify-between gap-2 px-3 py-2 bg-[#161816]/95 backdrop-blur-md border border-white/12 rounded-md shadow-xl">
          <span className="text-[12px] font-medium text-[#F7F2E8] tabular-nums">
            {filtered.animals.length} {filtered.animals.length === 1 ? 'animal' : 'animals'} ·{' '}
            {totalOpenBeds} {totalOpenBeds === 1 ? 'open bed' : 'open beds'}
          </span>
          <button
            type="button"
            onClick={onOpenReport}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11.5px] font-bold bg-[#F5AD28] text-[#181A18] rounded whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Report</span>
          </button>
        </div>
      )}

      {/* Contextual Animal Drawer */}
      {selectedAnimal && (
        <AnimalDetailDrawer
          key={selectedAnimal.id}
          animal={selectedAnimal}
          nearbyShelters={shelters.filter((s) => s.city === selectedAnimal.city && s.hostUserId === currentUserId)}
          onClose={() => onSelectAnimal(null)}
          onDonate={onDonateForAnimal}
          onOfferAssistance={onOfferAssistance}
          onAddCareUpdate={onAddCareUpdate}
          onSelectShelter={(sid) => onSelectShelter(sid)}
        />
      )}

      {/* Contextual Shelter Drawer */}
      {selectedShelter && (
        <ShelterDetailDrawer
          key={selectedShelter.id}
          canManage={selectedShelter.hostUserId === currentUserId}
          shelter={selectedShelter}
          unshelteredAnimals={animals.filter(
            (a) => a.status !== 'sheltered' && !a.activePlacementId && a.city === selectedShelter.city,
          )}
          residentAnimals={animals.filter((a) => a.shelterId === selectedShelter.id)}
          onClose={() => onSelectShelter(null)}
          onAssignAnimal={onAssignAnimalToShelter}
          onSelectAnimal={(aid) => onSelectAnimal(aid)}
        />
      )}
    </section>
  );
}
