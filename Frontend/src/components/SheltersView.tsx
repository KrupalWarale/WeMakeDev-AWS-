import { useState } from 'react';
import { Upload, ArrowUpRight, ShieldCheck } from 'lucide-react';
import type { CityId, ShelterKind, ShelterSpace } from '../types';
import { CITY_LIST, CITIES } from '../data/seed';
import { formatCoords, getOpenBeds, validateShelterInput } from '../utils/ledger';
import { MapPicker } from './MapPicker';
import { FallbackImage } from './FallbackImage';

interface SheltersViewProps {
  shelters: ShelterSpace[];
  defaultHostName: string;
  defaultHostId: string;
  onRegisterShelter: (shelter: ShelterSpace, file: File) => Promise<void>;
  onJumpToMap: (shelterId: string) => void;
}

const SHELTER_KINDS: ShelterKind[] = [
  'Home Verandah',
  'NGO Kennel',
  'Shop Alcove',
  'Community Courtyard',
  'Garage Enclosure',
];

const AMENITY_OPTIONS = [
  'Raised wooden pallets',
  'Jute windbreaks',
  'Woollen blankets',
  'Heated ceramic lamp',
  'Dry food & water bowls',
  'Enclosed grill gate',
];

export function SheltersView({
  shelters,
  defaultHostName,
  defaultHostId,
  onRegisterShelter,
  onJumpToMap,
}: SheltersViewProps) {
  const [mode, setMode] = useState<'register' | 'directory'>('register');
  const [cityFilter, setCityFilter] = useState<CityId | 'all'>('all');

  const [name, setName] = useState('');
  const [kind, setKind] = useState<ShelterKind>('Home Verandah');
  const [hostName, setHostName] = useState(defaultHostName);
  const [city, setCity] = useState<CityId>('delhi');
  const [neighborhood, setNeighborhood] = useState('');
  const [addressHint, setAddressHint] = useState('');
  const [lat, setLat] = useState(28.567);
  const [lng, setLng] = useState(77.211);
  const [totalCapacity, setTotalCapacity] = useState(3);
  const [acceptsSpecies, setAcceptsSpecies] = useState<('dog' | 'cat')[]>(['dog', 'cat']);
  const [availableFrom, setAvailableFrom] = useState(new Date().toISOString().slice(0, 10));
  const [availableUntil, setAvailableUntil] = useState(new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10));
  const [maxDurationDays, setMaxDurationDays] = useState(21);
  const [amenities, setAmenities] = useState<string[]>([
    'Raised wooden pallets',
    'Woollen blankets',
  ]);
  const [careSupportNote, setCareSupportNote] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  function handleCityChange(next: CityId) {
    setCity(next);
    setLat(CITIES[next].lat);
    setLng(CITIES[next].lng);
  }

  function toggleSpecies(sp: 'dog' | 'cat') {
    setAcceptsSpecies((prev) =>
      prev.includes(sp) ? prev.filter((item) => item !== sp) : [...prev, sp],
    );
  }

  function toggleAmenity(am: string) {
    setAmenities((prev) =>
      prev.includes(am) ? prev.filter((item) => item !== am) : [...prev, am],
    );
  }

  function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoFile(file);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPhotoUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (!photoFile) { setErrors({ submit: 'Upload a photograph of your shelter space.' }); return; }
    if (addressHint.trim().length < 5) { setErrors({ submit: 'Enter a private shelter address (at least 5 characters).' }); return; }
    const validation = validateShelterInput({
      name,
      hostName,
      neighborhood,
      totalCapacity,
      maxDurationDays,
      availableFrom,
      availableUntil,
      acceptsSpecies,
    });
    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }
    setErrors({});

    const prefix = city.slice(0, 2).toUpperCase();
    const code = `SH-${prefix}-0${Math.floor(10 + Math.random() * 89)}`;

    const newShelter: ShelterSpace = {
      id: `sh-${Date.now()}`,
      code,
      name: name.trim(),
      kind,
      hostName: hostName.trim(),
      hostUserId: defaultHostId,
      city,
      neighborhood: neighborhood.trim(),
      addressHint: addressHint.trim() || `${neighborhood.trim()} entrance`,
      lat,
      lng,
      photoUrl,
      photoAlt: `${name.trim()} winter shelter space in ${neighborhood.trim()}`,
      totalCapacity,
      occupied: 0,
      acceptsSpecies,
      availableFrom,
      availableUntil,
      maxDurationDays,
      amenities: amenities.length > 0 ? amenities : ['Dry sheltered corner'],
      careSupportNote: careSupportNote.trim(),
      isAccepting: true,
      verified: false,
    };

    setBusy(true);
    try { await onRegisterShelter(newShelter, photoFile); }
    catch (error) { setErrors({ submit: error instanceof Error ? error.message : 'Could not register shelter.' }); return; }
    finally { setBusy(false); }
    setName('');
    setNeighborhood('');
    setAddressHint('');
    setCareSupportNote('');
    setMode('directory');
  }

  const visibleShelters = shelters.filter((s) =>
    cityFilter === 'all' ? true : s.city === cityFilter,
  );
  const totalOpenBeds = shelters.reduce((sum, s) => sum + getOpenBeds(s), 0);

  return (
    <main className="bg-[#0E1010] text-[#F7F2E8] min-h-[calc(100vh-56px)] pb-24 md:pb-14">
      {errors.submit && <p role="alert" className="max-w-6xl mx-auto p-4 text-sm text-[#E86B5A]">{errors.submit}</p>}
      <div className="bg-[#161716] border-b border-white/10">
        <div className="max-w-[1200px] mx-auto px-4 md:px-6 py-8 md:py-10 flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div>
            <p className="text-[12px] font-mono text-[#F5AD28] mb-1.5 tabular-nums">
              {shelters.length} registered spaces · {totalOpenBeds} beds open tonight
            </p>
            <h1 className="font-display text-3xl md:text-4xl font-extrabold text-white">
              Winter shelter spaces
            </h1>
            <p className="text-[14.5px] text-white/70 mt-2 max-w-2xl">
              Offer a covered verandah, unused garage, shop alcove, or kennel space for dogs and cats
              during cold nights.
            </p>
          </div>

          <div className="inline-flex p-1 bg-[#0E1010] border border-white/12 rounded-md self-start md:self-auto">
            <button
              type="button"
              onClick={() => setMode('register')}
              className={`px-4 py-1.5 text-[13px] font-semibold rounded whitespace-nowrap transition-colors ${
                mode === 'register'
                  ? 'bg-[#F5AD28] text-[#181A18]'
                  : 'text-white/65 hover:text-white'
              }`}
            >
              Register space
            </button>
            <button
              type="button"
              onClick={() => setMode('directory')}
              className={`px-4 py-1.5 text-[13px] font-semibold rounded whitespace-nowrap transition-colors ${
                mode === 'directory'
                  ? 'bg-[#F5AD28] text-[#181A18]'
                  : 'text-white/65 hover:text-white'
              }`}
            >
              Directory ({shelters.length})
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-[1200px] mx-auto px-4 md:px-6 pt-8">
        {mode === 'register' ? (
          <form
            onSubmit={handleSubmit}
            noValidate
            className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start"
          >
            <div className="lg:col-span-7 bg-[#161816] border border-white/10 rounded-xl p-6 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="sh-name" className="block text-[12.5px] font-medium text-white/85 mb-1.5">
                    Shelter space name *
                  </label>
                  <input
                    id="sh-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="E.g. Saket Terrace Alcove"
                    className="w-full px-3 py-2 text-[13.5px] bg-[#0E1010] border border-white/14 rounded-md text-[#F7F2E8] placeholder:text-white/35 focus:border-[#F5AD28] focus:outline-none"
                  />
                  {errors.name && <p className="mt-1 text-[12px] text-[#E86B5A]">{errors.name}</p>}
                </div>

                <div>
                  <label htmlFor="sh-kind" className="block text-[12.5px] font-medium text-white/85 mb-1.5">
                    Space type
                  </label>
                  <select
                    id="sh-kind"
                    value={kind}
                    onChange={(e) => setKind(e.target.value as ShelterKind)}
                    className="w-full px-3 py-2 text-[13.5px] bg-[#0E1010] border border-white/14 rounded-md text-[#F7F2E8] focus:border-[#F5AD28] focus:outline-none"
                  >
                    {SHELTER_KINDS.map((k) => (
                      <option key={k} value={k}>
                        {k}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="sh-host" className="block text-[12.5px] font-medium text-white/85 mb-1.5">
                    Host or NGO name *
                  </label>
                  <input
                    id="sh-host"
                    type="text"
                    value={hostName}
                    onChange={(e) => setHostName(e.target.value)}
                    className="w-full px-3 py-2 text-[13.5px] bg-[#0E1010] border border-white/14 rounded-md text-[#F7F2E8] focus:border-[#F5AD28] focus:outline-none"
                  />
                  {errors.hostName && (
                    <p className="mt-1 text-[12px] text-[#E86B5A]">{errors.hostName}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="sh-city" className="block text-[12.5px] font-medium text-white/85 mb-1.5">
                    City
                  </label>
                  <select
                    id="sh-city"
                    value={city}
                    onChange={(e) => handleCityChange(e.target.value as CityId)}
                    className="w-full px-3 py-2 text-[13.5px] bg-[#0E1010] border border-white/14 rounded-md text-[#F7F2E8] focus:border-[#F5AD28] focus:outline-none"
                  >
                    {CITY_LIST.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="sh-locality" className="block text-[12.5px] font-medium text-white/85 mb-1.5">
                    Neighborhood / sector *
                  </label>
                  <input
                    id="sh-locality"
                    type="text"
                    value={neighborhood}
                    onChange={(e) => setNeighborhood(e.target.value)}
                    placeholder="E.g. Malviya Nagar"
                    className="w-full px-3 py-2 text-[13.5px] bg-[#0E1010] border border-white/14 rounded-md text-[#F7F2E8] placeholder:text-white/35 focus:border-[#F5AD28] focus:outline-none"
                  />
                  {errors.neighborhood && (
                    <p className="mt-1 text-[12px] text-[#E86B5A]">{errors.neighborhood}</p>
                  )}
                </div>
                <div>
                  <label htmlFor="sh-hint" className="block text-[12.5px] font-medium text-white/85 mb-1.5">
                    Entrance / street hint
                  </label>
                  <input
                    id="sh-hint"
                    type="text"
                    value={addressHint}
                    onChange={(e) => setAddressHint(e.target.value)}
                    placeholder="Side gate opposite park bench"
                    className="w-full px-3 py-2 text-[13.5px] bg-[#0E1010] border border-white/14 rounded-md text-[#F7F2E8] placeholder:text-white/35 focus:border-[#F5AD28] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 pt-3 border-t border-white/10">
                <div>
                  <label htmlFor="sh-cap" className="block text-[12.5px] font-medium text-white/85 mb-1.5">
                    Capacity (beds) *
                  </label>
                  <input
                    id="sh-cap"
                    type="number"
                    min={1}
                    max={40}
                    value={totalCapacity}
                    onChange={(e) => setTotalCapacity(Number(e.target.value))}
                    className="w-full px-3 py-2 text-[13.5px] font-mono tabular-nums bg-[#0E1010] border border-white/14 rounded-md text-[#F7F2E8] focus:border-[#F5AD28] focus:outline-none"
                  />
                  {errors.totalCapacity && (
                    <p className="mt-1 text-[12px] text-[#E86B5A]">{errors.totalCapacity}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="sh-dur" className="block text-[12.5px] font-medium text-white/85 mb-1.5">
                    Max stay (days) *
                  </label>
                  <input
                    id="sh-dur"
                    type="number"
                    min={1}
                    max={180}
                    value={maxDurationDays}
                    onChange={(e) => setMaxDurationDays(Number(e.target.value))}
                    className="w-full px-3 py-2 text-[13.5px] font-mono tabular-nums bg-[#0E1010] border border-white/14 rounded-md text-[#F7F2E8] focus:border-[#F5AD28] focus:outline-none"
                  />
                </div>

                <div className="col-span-2 sm:col-span-1">
                  <span className="block text-[12.5px] font-medium text-white/85 mb-1.5">
                    Accepted animals *
                  </span>
                  <div className="flex gap-2">
                    {(['dog', 'cat'] as const).map((sp) => (
                      <button
                        key={sp}
                        type="button"
                        onClick={() => toggleSpecies(sp)}
                        className={`flex-1 py-2 text-[12.5px] font-semibold rounded border capitalize transition-colors ${
                          acceptsSpecies.includes(sp)
                            ? 'bg-[#F5AD28] text-[#181A18] border-[#F5AD28]'
                            : 'bg-[#0E1010] text-white/65 border-white/14 hover:text-white'
                        }`}
                      >
                        {sp}s
                      </button>
                    ))}
                  </div>
                  {errors.acceptsSpecies && (
                    <p className="mt-1 text-[12px] text-[#E86B5A]">{errors.acceptsSpecies}</p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="sh-from" className="block text-[12.5px] font-medium text-white/85 mb-1.5">
                    Available from *
                  </label>
                  <input
                    id="sh-from"
                    type="date"
                    value={availableFrom}
                    onChange={(e) => setAvailableFrom(e.target.value)}
                    className="w-full px-3 py-2 text-[13px] font-mono bg-[#0E1010] border border-white/14 rounded-md text-[#F7F2E8] focus:border-[#F5AD28] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="sh-until" className="block text-[12.5px] font-medium text-white/85 mb-1.5">
                    Available until *
                  </label>
                  <input
                    id="sh-until"
                    type="date"
                    value={availableUntil}
                    onChange={(e) => setAvailableUntil(e.target.value)}
                    className="w-full px-3 py-2 text-[13px] font-mono bg-[#0E1010] border border-white/14 rounded-md text-[#F7F2E8] focus:border-[#F5AD28] focus:outline-none"
                  />
                </div>
                {errors.dates && (
                  <p className="sm:col-span-2 text-[12px] text-[#E86B5A] -mt-2">{errors.dates}</p>
                )}
              </div>

              <div>
                <p className="text-[12.5px] font-medium text-white/85 mb-2">Winter setup & amenities</p>
                <div className="flex flex-wrap gap-2">
                  {AMENITY_OPTIONS.map((am) => {
                    const active = amenities.includes(am);
                    return (
                      <button
                        key={am}
                        type="button"
                        onClick={() => toggleAmenity(am)}
                        className={`px-2.5 py-1 text-[12px] font-medium rounded border transition-colors ${
                          active
                            ? 'bg-[#1C4B2E] text-white border-[#48B873]/55'
                            : 'bg-[#0E1010] text-white/65 border-white/12 hover:text-white hover:border-white/30'
                        }`}
                      >
                        {am}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label htmlFor="sh-note" className="block text-[12.5px] font-medium text-white/85 mb-1.5">
                  Care support or access notes
                </label>
                <textarea
                  id="sh-note"
                  rows={2}
                  value={careSupportNote}
                  onChange={(e) => setCareSupportNote(e.target.value)}
                  placeholder="Feeding hours, preferred animal temperament, or supply assistance needed."
                  className="w-full px-3 py-2 text-[13.5px] bg-[#0E1010] border border-white/14 rounded-md text-[#F7F2E8] placeholder:text-white/35 focus:border-[#F5AD28] focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-between gap-4 pt-3 border-t border-white/10">
                <label className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#F5AD28] hover:underline cursor-pointer">
                  <Upload className="w-4 h-4" />
                  <span>Upload shelter photo</span>
                  <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handleFileUpload} className="sr-only" />
                </label>

                <button
                  type="submit"
                  disabled={busy}
                  className="px-6 py-2.5 text-[13.5px] font-bold bg-[#F5AD28] text-[#181A18] rounded-md hover:bg-[#E59D18] transition-colors"
                >
                  {busy ? 'Uploading and saving…' : 'Register shelter'}
                </button>
              </div>
            </div>

            <div className="lg:col-span-5 space-y-5">
              <div className="bg-[#161816] border border-white/10 rounded-xl overflow-hidden">
                <div className="aspect-[4/3] bg-[#1F211E]">
                  <FallbackImage
                    src={photoUrl}
                    alt="Shelter space preview"
                    label="Shelter photo"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-4">
                  <p className="text-[11.5px] font-mono text-[#F5AD28] tabular-nums">
                    {kind} · {totalCapacity} beds · {formatCoords(lat, lng)}
                  </p>
                  <p className="font-display text-xl font-bold text-white mt-0.5">
                    {name.trim() || 'Untitled shelter space'}
                  </p>
                </div>
              </div>

              <div>
                <p className="text-[12px] font-medium text-white/65 mb-2">
                  Pin shelter entrance on map
                </p>
                <div className="h-[260px]">
                  <MapPicker
                    lat={lat}
                    lng={lng}
                    zoom={CITIES[city].zoom}
                    onChange={(nextLat, nextLng) => {
                      setLat(nextLat);
                      setLng(nextLng);
                    }}
                  />
                </div>
              </div>
            </div>
          </form>
        ) : (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setCityFilter('all')}
                className={`px-3 py-1.5 text-[12.5px] font-semibold rounded border transition-colors ${
                  cityFilter === 'all'
                    ? 'bg-[#F5AD28] text-[#181A18] border-[#F5AD28]'
                    : 'bg-[#161816] text-white/70 border-white/12 hover:text-white'
                }`}
              >
                All cities
              </button>
              {CITY_LIST.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCityFilter(c.id)}
                  className={`px-3 py-1.5 text-[12.5px] font-semibold rounded border transition-colors ${
                    cityFilter === c.id
                      ? 'bg-[#F5AD28] text-[#181A18] border-[#F5AD28]'
                      : 'bg-[#161816] text-white/70 border-white/12 hover:text-white'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>

            <div className="bg-[#161816] border border-white/10 rounded-xl overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[720px]">
                <thead>
                  <tr className="border-b border-white/10 text-[12px] text-white/55">
                    <th className="py-3 px-4 font-medium">Space</th>
                    <th className="py-3 px-4 font-medium">City & Locality</th>
                    <th className="py-3 px-4 font-medium">Host</th>
                    <th className="py-3 px-4 font-medium">Accepts</th>
                    <th className="py-3 px-4 font-medium text-right">Open beds</th>
                    <th className="py-3 px-4 font-medium text-right">Max stay</th>
                    <th className="py-3 px-4 font-medium text-right">Map</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06] text-[13px]">
                  {visibleShelters.map((shelter) => {
                    const open = getOpenBeds(shelter);
                    return (
                      <tr key={shelter.id} className="hover:bg-white/[0.04] transition-colors">
                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-white">{shelter.name}</div>
                          <div className="text-[11.5px] text-white/50 font-mono">
                            {shelter.code} · {shelter.kind}
                          </div>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="text-[#F7F2E8]">{CITIES[shelter.city].label}</div>
                          <div className="text-[12px] text-white/55">{shelter.neighborhood}</div>
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="inline-flex items-center gap-1 text-[#F7F2E8]">
                            <span>{shelter.hostName}</span>
                            {shelter.verified && (
                              <ShieldCheck className="w-3.5 h-3.5 text-[#52C07D]" />
                            )}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-white/65 capitalize">
                          {shelter.acceptsSpecies.join(' & ')}s
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono font-semibold text-[#52C07D] tabular-nums">
                          {open}/{shelter.totalCapacity}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono text-white/80 tabular-nums">
                          {shelter.maxDurationDays}d
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => onJumpToMap(shelter.id)}
                            className="inline-flex items-center gap-1 text-[12.5px] font-medium text-[#F5AD28] hover:underline whitespace-nowrap"
                          >
                            <span>Locate</span>
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
