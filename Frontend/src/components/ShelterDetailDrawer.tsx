import { useState } from 'react';
import { X, ShieldCheck, ArrowRight } from 'lucide-react';
import type { AnimalProfile, ShelterSpace } from '../types';
import { formatCoords, getOpenBeds } from '../utils/ledger';
import { FallbackImage } from './FallbackImage';

interface ShelterDetailDrawerProps {
  canManage?: boolean;
  shelter: ShelterSpace;
  unshelteredAnimals: AnimalProfile[];
  onClose: () => void;
  onAssignAnimal: (animalId: string, shelterId: string) => Promise<void>;
  onSelectAnimal: (animalId: string) => void;
  residentAnimals: AnimalProfile[];
}

export function ShelterDetailDrawer({
  shelter,
  unshelteredAnimals,
  residentAnimals,
  onClose,
  onAssignAnimal,
  onSelectAnimal,
  canManage,
}: ShelterDetailDrawerProps) {
  const openBeds = getOpenBeds(shelter);
  const compatible = unshelteredAnimals.filter((a) =>
    shelter.acceptsSpecies.includes(a.species),
  );
  const [selectedAnimalId, setSelectedAnimalId] = useState(compatible[0]?.id ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function handleAssign() {
    if (!selectedAnimalId || openBeds <= 0 || busy) return;
    setBusy(true); setError('');
    try { await onAssignAnimal(selectedAnimalId, shelter.id); setSelectedAnimalId(''); }
    catch (error) { setError(error instanceof Error ? error.message : 'Could not reserve bed.'); }
    finally { setBusy(false); }
  }

  return (
    <aside
      aria-label={`Shelter details for ${shelter.name}`}
      className="wl-animate-drawer fixed md:absolute bottom-14 md:bottom-4 right-0 md:right-4 left-0 md:left-auto md:top-4 z-30 md:w-[400px] max-h-[76vh] md:max-h-[calc(100%-2rem)] bg-[#141614] border-t md:border border-white/12 md:rounded-md shadow-2xl flex flex-col overflow-hidden text-[#F7F2E8]"
    >
      <div className="relative h-44 shrink-0 bg-[#1F211E]">
        <FallbackImage
          src={shelter.photoUrl}
          alt={shelter.photoAlt}
          label={shelter.name}
          className="w-full h-full object-cover"
        />
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#141614] via-[#141614]/55 to-transparent"
        />
        <button
          type="button"
          onClick={onClose}
          aria-label="Close shelter details"
          className="absolute top-3 right-3 w-8 h-8 rounded-md bg-[#0E1010]/85 text-[#F7F2E8] flex items-center justify-center border border-white/15 hover:bg-[#1C1D1C] hover:text-[#F5AD28] transition-colors"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="absolute bottom-3 left-4 right-4 text-white">
          <div className="flex items-center gap-2 text-[11px] font-mono text-white/80">
            <span>{shelter.code}</span>
            <span aria-hidden="true">·</span>
            <span>{shelter.kind}</span>
          </div>
          <h2 className="font-display text-xl font-bold leading-tight text-white mt-0.5">
            {shelter.name}
          </h2>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
        {/* Status & beds */}
        <div className="flex items-baseline justify-between gap-4 pb-3 border-b border-white/10">
          <div>
            <p className="text-[12px] text-white/55">Open winter spaces</p>
            <p className="font-mono text-xl font-semibold text-[#52C07D] tabular-nums">
              {openBeds} of {shelter.totalCapacity} open
            </p>
          </div>
          <div className="text-right">
            <p className="text-[12px] text-white/55">Accepts</p>
            <p className="text-[13px] font-medium text-[#F7F2E8] capitalize">
              {shelter.acceptsSpecies.join(' & ')}s
            </p>
          </div>
        </div>

        <dl className="space-y-2 text-[12.5px]">
          <div className="flex justify-between gap-3">
            <dt className="text-white/55">Host</dt>
            <dd className="text-[#F7F2E8] font-medium flex items-center gap-1">
              <span>{shelter.hostName}</span>
              {shelter.verified && <ShieldCheck className="w-3.5 h-3.5 text-[#52C07D]" />}
            </dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-white/55">Locality</dt>
            <dd className="text-[#F7F2E8] text-right">{shelter.neighborhood}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-white/55">{shelter.approximateLocation ? 'Approximate area' : 'Coordinates'}</dt>
            <dd className="font-mono text-[11.5px] text-white/65 tabular-nums">
              {formatCoords(shelter.lat, shelter.lng)}
            </dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-white/55">Availability</dt>
            <dd className="font-mono text-[11.5px] text-[#F7F2E8] tabular-nums">
              {shelter.availableFrom} to {shelter.availableUntil}
            </dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-white/55">Max stay</dt>
            <dd className="font-mono text-[12px] text-[#F7F2E8] tabular-nums">
              {shelter.maxDurationDays} days
            </dd>
          </div>
        </dl>

        <div className="pt-3 border-t border-white/10">
          <p className="text-[12px] font-semibold text-[#F7F2E8] mb-1">Provided setup</p>
          <p className="text-[13px] text-white/65 leading-relaxed">
            {shelter.amenities.join('  ·  ')}
          </p>
          {shelter.careSupportNote && (
            <p className="text-[12.5px] text-white/85 mt-2 leading-relaxed">
              {shelter.careSupportNote}
            </p>
          )}
        </div>

        {/* Current residents */}
        {residentAnimals.length > 0 && (
          <div className="pt-3 border-t border-white/10 space-y-2">
            <p className="text-[12px] font-semibold text-[#F7F2E8]">Currently sheltered here</p>
            {residentAnimals.map((res) => (
              <button
                key={res.id}
                type="button"
                onClick={() => onSelectAnimal(res.id)}
                className="w-full flex items-center justify-between gap-3 py-1.5 text-left group transition-colors"
              >
                <span className="text-[13px] font-medium text-[#F7F2E8] group-hover:text-[#F5AD28] transition-colors">
                  {res.name} <span className="font-mono text-[11px] text-white/50">{res.code}</span>
                </span>
                <ArrowRight className="w-3.5 h-3.5 text-white/55 group-hover:text-[#F5AD28] transition-colors" />
              </button>
            ))}
          </div>
        )}

        {/* Assign nearby animal */}
        {canManage && openBeds > 0 && shelter.isAccepting && compatible.length > 0 && (
          <div className="pt-3 border-t border-white/10 space-y-2.5">
            <label
              htmlFor="assign-animal-select"
              className="block text-[12.5px] font-semibold text-[#F7F2E8]"
            >
              Match an unsheltered animal
            </label>
            <select
              id="assign-animal-select"
              value={selectedAnimalId}
              onChange={(e) => setSelectedAnimalId(e.target.value)}
              className="w-full px-3 py-2 text-[13px] bg-[#0E1010] border border-white/15 rounded-md text-[#F7F2E8]"
            >
              <option value="">Select animal...</option>
              {compatible.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} ({a.code}) — {a.neighborhood}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={!selectedAnimalId || busy}
              onClick={handleAssign}
              className="w-full py-2.5 px-4 text-[13px] font-bold bg-[#F5AD28] text-[#181A18] rounded-md hover:bg-[#E59D18] disabled:opacity-40 transition-colors"
            >
              {busy ? 'Reserving…' : 'Reserve shelter bed'}
            </button>
            {error && <p role="alert" className="text-sm text-[#E86B5A]">{error}</p>}
          </div>
        )}
      </div>
    </aside>
  );
}
