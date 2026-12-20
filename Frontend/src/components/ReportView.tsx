import { useState } from 'react';
import { Upload, Check, ArrowRight, ArrowLeft } from 'lucide-react';
import type { AnimalProfile, AnimalStatus, CityId, Species } from '../types';
import { CITY_LIST, CITIES, PRESET_REPORT_PHOTOS } from '../data/seed';
import { createLedgerHash, formatCoords, validateReportInput } from '../utils/ledger';
import { MapPicker } from './MapPicker';
import { FallbackImage } from './FallbackImage';

interface ReportViewProps {
  defaultReporterName: string;
  defaultReporterId: string;
  onSubmitReport: (animal: AnimalProfile, offeredPersonalShelter: boolean) => void;
}

const NEED_OPTIONS = [
  'Covered overnight shelter',
  'Heavy woollen blanket',
  'Warm evening meal',
  'Veterinary check',
  'Transport support',
  'Sweater or windbreak',
];

export function ReportView({
  defaultReporterName,
  defaultReporterId,
  onSubmitReport,
}: ReportViewProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [name, setName] = useState('');
  const [species, setSpecies] = useState<Species>('dog');
  const [breedNote, setBreedNote] = useState('Indian Pariah (Indie)');
  const [ageEstimate, setAgeEstimate] = useState('~2 yrs');
  const [status, setStatus] = useState<AnimalStatus>('urgent');
  const [photoUrl, setPhotoUrl] = useState(PRESET_REPORT_PHOTOS[0].url);
  const [conditionSummary, setConditionSummary] = useState('');
  const [immediateNeeds, setImmediateNeeds] = useState<string[]>([
    'Covered overnight shelter',
    'Heavy woollen blanket',
  ]);

  const [city, setCity] = useState<CityId>('delhi');
  const [neighborhood, setNeighborhood] = useState('');
  const [landmark, setLandmark] = useState('');
  const [lat, setLat] = useState(CITIES.delhi.lat);
  const [lng, setLng] = useState(CITIES.delhi.lng);
  const [nightTempC, setNightTempC] = useState(CITIES.delhi.avgNightTempC);

  const [actionChoice, setActionChoice] = useState<'request_help' | 'personal_shelter'>(
    'request_help',
  );
  const [shelterDurationDays, setShelterDurationDays] = useState(7);
  const [reportedBy, setReportedBy] = useState(defaultReporterName);
  const [errors, setErrors] = useState<Record<string, string>>({});

  function handleCityChange(nextCity: CityId) {
    setCity(nextCity);
    setLat(CITIES[nextCity].lat);
    setLng(CITIES[nextCity].lng);
    setNightTempC(CITIES[nextCity].avgNightTempC);
  }

  function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPhotoUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  }

  function toggleNeed(need: string) {
    setImmediateNeeds((prev) =>
      prev.includes(need) ? prev.filter((n) => n !== need) : [...prev, need],
    );
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const validation = validateReportInput({
      name,
      neighborhood,
      conditionSummary,
      reportedBy,
      personalShelter: actionChoice === 'personal_shelter',
      shelterDurationDays,
    });
    if (!validation.valid) {
      setErrors(validation.errors);
      if (validation.errors.name || validation.errors.conditionSummary) setStep(1);
      else if (validation.errors.neighborhood) setStep(2);
      else setStep(3);
      return;
    }
    setErrors({});

    const today = new Date().toISOString().slice(0, 10);
    const cityPrefix = city.slice(0, 2).toUpperCase();
    const suffix = String(Math.floor(20 + Math.random() * 79));
    const code = `WL-${cityPrefix}-0${suffix}`;
    const id = `an-${Date.now()}`;
    const isPersonal = actionChoice === 'personal_shelter';

    const animal: AnimalProfile = {
      id,
      code,
      name: name.trim(),
      species,
      breedNote: breedNote.trim() || (species === 'dog' ? 'Indian Pariah (Indie)' : 'Indian Domestic Cat'),
      ageEstimate: ageEstimate.trim() || 'Unknown',
      status: isPersonal ? 'sheltered' : status,
      city,
      neighborhood: neighborhood.trim(),
      landmark: landmark.trim() || `${neighborhood.trim()} main lane`,
      lat,
      lng,
      photoUrl,
      photoAlt: `${name.trim()}, ${species} reported in ${neighborhood.trim()}`,
      reportedAt: today,
      reportedBy: reportedBy.trim(),
      reportedByUserId: defaultReporterId,
      nightTempC,
      conditionSummary: conditionSummary.trim(),
      immediateNeeds: immediateNeeds.length > 0 ? immediateNeeds : ['Warm bedding'],
      fundingGoalINR: isPersonal ? 2500 : 4000,
      fundingRaisedINR: 0,
      escrowAddress: createLedgerHash(`ESCROW-${code}-${id}`),
      aiEvidenceNote:
        'Report submitted with photograph and pinned coordinates. Nearby hosts notified for verification.',
      history: [
        {
          id: `h-${Date.now()}`,
          date: today,
          title: isPersonal
            ? `Reported & sheltered personally (${shelterDurationDays} days)`
            : 'Winter exposure report submitted',
          actor: reportedBy.trim(),
          note: conditionSummary.trim(),
          kind: isPersonal ? 'shelter' : 'report',
        },
      ],
      updates: [],
    };

    onSubmitReport(animal, isPersonal);
  }

  return (
    <main className="bg-[#0E1010] text-[#F7F2E8] min-h-[calc(100vh-56px)] pb-24 md:pb-14">
      <div className="bg-[#161716] border-b border-white/10">
        <div className="max-w-[1200px] mx-auto px-4 md:px-6 py-8 md:py-10 flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div>
            <p className="text-[12px] font-mono text-[#F5AD28] mb-1.5">Field Intake</p>
            <h1 className="font-display text-3xl md:text-4xl font-extrabold text-white">
              Report a street animal
            </h1>
            <p className="text-[14.5px] text-white/70 mt-2 max-w-2xl">
              Pin an animal’s location, attach a clear photograph, and alert nearby shelter hosts and
              volunteers before temperatures fall tonight.
            </p>
          </div>

          {/* Stepper */}
          <ol className="flex items-center gap-4 text-[12.5px] shrink-0" aria-label="Report steps">
            {(
              [
                { num: 1, label: 'Animal & Photo' },
                { num: 2, label: 'Location Pin' },
                { num: 3, label: 'Action' },
              ] as const
            ).map((s) => (
              <li key={s.num}>
                <button
                  type="button"
                  onClick={() => setStep(s.num)}
                  className={`inline-flex items-center gap-1.5 font-medium whitespace-nowrap transition-colors ${
                    step === s.num
                      ? 'text-[#F5AD28]'
                      : step > s.num
                        ? 'text-white'
                        : 'text-white/50 hover:text-white/80'
                  }`}
                >
                  <span
                    className={`w-5 h-5 rounded-full inline-flex items-center justify-center text-[11px] font-mono font-semibold ${
                      step === s.num
                        ? 'bg-[#F5AD28] text-[#181A18]'
                        : step > s.num
                          ? 'bg-[#1C4B2E] text-white'
                          : 'bg-white/10 text-white/60'
                    }`}
                  >
                    {step > s.num ? <Check className="w-3 h-3" /> : s.num}
                  </span>
                  <span>{s.label}</span>
                </button>
              </li>
            ))}
          </ol>
        </div>
      </div>

      <div className="max-w-[1200px] mx-auto px-4 md:px-6 pt-8">
        <form
          onSubmit={handleSubmit}
          noValidate
          className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start"
        >
          {/* Form column */}
          <div className="lg:col-span-7 bg-[#161816] border border-white/10 rounded-xl p-6 space-y-6">
            {step === 1 && (
              <div className="space-y-5 wl-animate-fade">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="rep-name" className="block text-[12.5px] font-medium text-white/85 mb-1.5">
                      Identifier or name *
                    </label>
                    <input
                      id="rep-name"
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="E.g. Brownie near Metro Gate 3"
                      className="w-full px-3 py-2 text-[13.5px] border border-white/14 rounded-md bg-[#0E1010] text-[#F7F2E8] placeholder:text-white/35 focus:border-[#F5AD28] focus:outline-none"
                    />
                    {errors.name && <p className="mt-1 text-[12px] text-[#E86B5A]">{errors.name}</p>}
                  </div>

                  <div>
                    <label className="block text-[12.5px] font-medium text-white/85 mb-1.5">
                      Species *
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      {(['dog', 'cat'] as const).map((sp) => (
                        <button
                          key={sp}
                          type="button"
                          onClick={() => {
                            setSpecies(sp);
                            setBreedNote(
                              sp === 'dog' ? 'Indian Pariah (Indie)' : 'Indian Domestic Cat',
                            );
                          }}
                          className={`py-2 px-3 text-[13px] font-semibold rounded-md border capitalize transition-colors ${
                            species === sp
                              ? 'bg-[#F5AD28] text-[#181A18] border-[#F5AD28]'
                              : 'bg-[#0E1010] text-white/70 border-white/14 hover:text-white hover:border-white/30'
                          }`}
                        >
                          {sp}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label htmlFor="rep-breed" className="block text-[12.5px] font-medium text-white/85 mb-1.5">
                      Coat / breed note
                    </label>
                    <input
                      id="rep-breed"
                      type="text"
                      value={breedNote}
                      onChange={(e) => setBreedNote(e.target.value)}
                      className="w-full px-3 py-2 text-[13px] border border-white/14 rounded-md bg-[#0E1010] text-[#F7F2E8] focus:border-[#F5AD28] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="rep-age" className="block text-[12.5px] font-medium text-white/85 mb-1.5">
                      Approx. age
                    </label>
                    <input
                      id="rep-age"
                      type="text"
                      value={ageEstimate}
                      onChange={(e) => setAgeEstimate(e.target.value)}
                      placeholder="~2 yrs"
                      className="w-full px-3 py-2 text-[13px] border border-white/14 rounded-md bg-[#0E1010] text-[#F7F2E8] placeholder:text-white/35 focus:border-[#F5AD28] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="rep-status" className="block text-[12.5px] font-medium text-white/85 mb-1.5">
                      Exposure level
                    </label>
                    <select
                      id="rep-status"
                      value={status}
                      onChange={(e) => setStatus(e.target.value as AnimalStatus)}
                      className="w-full px-3 py-2 text-[13px] border border-white/14 rounded-md bg-[#0E1010] text-[#F7F2E8] focus:border-[#F5AD28] focus:outline-none"
                    >
                      <option value="urgent">Urgent exposure</option>
                      <option value="needs_shelter">Needs shelter</option>
                      <option value="sheltered">Already sheltered</option>
                    </select>
                  </div>
                </div>

                {/* Photo upload & sample picker */}
                <div className="space-y-3 pt-3 border-t border-white/10">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[12.5px] font-medium text-white/85">Photograph</span>
                    <label className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#F5AD28] hover:underline cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      <span>Upload from device</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleFileUpload}
                        className="sr-only"
                      />
                    </label>
                  </div>
                  <div className="grid grid-cols-5 gap-2">
                    {PRESET_REPORT_PHOTOS.map((preset) => (
                      <button
                        key={preset.url}
                        type="button"
                        onClick={() => setPhotoUrl(preset.url)}
                        aria-label={`Use sample photo: ${preset.label}`}
                        className={`relative aspect-[4/3] rounded overflow-hidden border-2 transition-all ${
                          photoUrl === preset.url
                            ? 'border-[#F5AD28] ring-1 ring-[#F5AD28]/40'
                            : 'border-white/10 opacity-65 hover:opacity-100'
                        }`}
                      >
                        <FallbackImage
                          src={preset.url}
                          alt={preset.label}
                          className="w-full h-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="rep-condition"
                    className="block text-[12.5px] font-medium text-white/85 mb-1.5"
                  >
                    Condition & shelter notes *
                  </label>
                  <textarea
                    id="rep-condition"
                    rows={3}
                    value={conditionSummary}
                    onChange={(e) => setConditionSummary(e.target.value)}
                    placeholder="Describe shivering, injuries, temperament, existing blankets, or peak evening cold exposure..."
                    className="w-full px-3 py-2 text-[13.5px] border border-white/14 rounded-md bg-[#0E1010] text-[#F7F2E8] placeholder:text-white/35 focus:border-[#F5AD28] focus:outline-none"
                  />
                  {errors.conditionSummary && (
                    <p className="mt-1 text-[12px] text-[#E86B5A]">{errors.conditionSummary}</p>
                  )}
                </div>

                <div>
                  <p className="text-[12.5px] font-medium text-white/85 mb-2">Immediate needs</p>
                  <div className="flex flex-wrap gap-2">
                    {NEED_OPTIONS.map((need) => {
                      const active = immediateNeeds.includes(need);
                      return (
                        <button
                          key={need}
                          type="button"
                          onClick={() => toggleNeed(need)}
                          className={`px-2.5 py-1 text-[12px] font-medium rounded border transition-colors ${
                            active
                              ? 'bg-[#1C4B2E] text-white border-[#48B873]/55'
                              : 'bg-[#0E1010] text-white/65 border-white/12 hover:text-white hover:border-white/30'
                          }`}
                        >
                          {need}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-[13.5px] font-bold bg-[#F5AD28] text-[#181A18] rounded-md hover:bg-[#E59D18] transition-colors"
                  >
                    <span>Continue to location</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-5 wl-animate-fade">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="rep-city" className="block text-[12.5px] font-medium text-white/85 mb-1.5">
                      City
                    </label>
                    <select
                      id="rep-city"
                      value={city}
                      onChange={(e) => handleCityChange(e.target.value as CityId)}
                      className="w-full px-3 py-2 text-[13.5px] border border-white/14 rounded-md bg-[#0E1010] text-[#F7F2E8] focus:border-[#F5AD28] focus:outline-none"
                    >
                      {CITY_LIST.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label}, {c.state}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="rep-temp" className="block text-[12.5px] font-medium text-white/85 mb-1.5">
                      Estimated night low (°C)
                    </label>
                    <input
                      id="rep-temp"
                      type="number"
                      value={nightTempC}
                      onChange={(e) => setNightTempC(Number(e.target.value))}
                      className="w-full px-3 py-2 text-[13.5px] font-mono tabular-nums border border-white/14 rounded-md bg-[#0E1010] text-[#F7F2E8] focus:border-[#F5AD28] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="rep-locality" className="block text-[12.5px] font-medium text-white/85 mb-1.5">
                    Neighborhood / sector *
                  </label>
                  <input
                    id="rep-locality"
                    type="text"
                    value={neighborhood}
                    onChange={(e) => setNeighborhood(e.target.value)}
                    placeholder="E.g. Defence Colony, Sector 17, C-Scheme"
                    className="w-full px-3 py-2 text-[13.5px] border border-white/14 rounded-md bg-[#0E1010] text-[#F7F2E8] placeholder:text-white/35 focus:border-[#F5AD28] focus:outline-none"
                  />
                  {errors.neighborhood && (
                    <p className="mt-1 text-[12px] text-[#E86B5A]">{errors.neighborhood}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="rep-landmark" className="block text-[12.5px] font-medium text-white/85 mb-1.5">
                    Exact street landmark
                  </label>
                  <input
                    id="rep-landmark"
                    type="text"
                    value={landmark}
                    onChange={(e) => setLandmark(e.target.value)}
                    placeholder="E.g. Covered corner behind Sharma Medical Hall"
                    className="w-full px-3 py-2 text-[13.5px] border border-white/14 rounded-md bg-[#0E1010] text-[#F7F2E8] placeholder:text-white/35 focus:border-[#F5AD28] focus:outline-none"
                  />
                </div>

                <div className="h-[300px] lg:hidden">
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

                <p className="text-[12px] font-mono text-white/55 tabular-nums">
                  Pinned coordinates: <span className="text-[#F5AD28]">{formatCoords(lat, lng)}</span> — click or drag the marker on the map.
                </p>

                <div className="flex items-center justify-between pt-2">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-[13px] font-medium text-white/65 hover:text-white"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Back</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setStep(3)}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-[13.5px] font-bold bg-[#F5AD28] text-[#181A18] rounded-md hover:bg-[#E59D18] transition-colors"
                  >
                    <span>Continue to action</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-5 wl-animate-fade">
                <div>
                  <p className="text-[12.5px] font-medium text-white/85 mb-2">
                    How would you like to respond?
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setActionChoice('request_help')}
                      className={`p-4 text-left border rounded-lg transition-colors ${
                        actionChoice === 'request_help'
                          ? 'border-[#F5AD28] bg-[#F5AD28]/10'
                          : 'border-white/12 bg-[#0E1010] hover:border-white/30'
                      }`}
                    >
                      <p className="text-[13.5px] font-semibold text-white">
                        Request community assistance
                      </p>
                      <p className="text-[12px] text-white/60 mt-1 leading-relaxed">
                        Alert nearby shelter hosts, feeders, and volunteers immediately on the map.
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActionChoice('personal_shelter')}
                      className={`p-4 text-left border rounded-lg transition-colors ${
                        actionChoice === 'personal_shelter'
                          ? 'border-[#F5AD28] bg-[#F5AD28]/10'
                          : 'border-white/12 bg-[#0E1010] hover:border-white/30'
                      }`}
                    >
                      <p className="text-[13.5px] font-semibold text-white">
                        Provide shelter personally
                      </p>
                      <p className="text-[12px] text-white/60 mt-1 leading-relaxed">
                        Register the animal under your temporary care and open a verified care log.
                      </p>
                    </button>
                  </div>
                </div>

                {actionChoice === 'personal_shelter' && (
                  <div>
                    <label
                      htmlFor="rep-duration"
                      className="block text-[12.5px] font-medium text-white/85 mb-1.5"
                    >
                      Duration you can shelter (days)
                    </label>
                    <input
                      id="rep-duration"
                      type="number"
                      min={1}
                      max={120}
                      value={shelterDurationDays}
                      onChange={(e) => setShelterDurationDays(Number(e.target.value))}
                      className="w-32 px-3 py-2 text-[13.5px] font-mono tabular-nums border border-white/14 rounded-md bg-[#0E1010] text-[#F7F2E8]"
                    />
                    {errors.shelterDurationDays && (
                      <p className="mt-1 text-[12px] text-[#E86B5A]">{errors.shelterDurationDays}</p>
                    )}
                  </div>
                )}

                <div>
                  <label htmlFor="rep-reporter" className="block text-[12.5px] font-medium text-white/85 mb-1.5">
                    Your name *
                  </label>
                  <input
                    id="rep-reporter"
                    type="text"
                    value={reportedBy}
                    onChange={(e) => setReportedBy(e.target.value)}
                    className="w-full px-3 py-2 text-[13.5px] border border-white/14 rounded-md bg-[#0E1010] text-[#F7F2E8] focus:border-[#F5AD28] focus:outline-none"
                  />
                  {errors.reportedBy && (
                    <p className="mt-1 text-[12px] text-[#E86B5A]">{errors.reportedBy}</p>
                  )}
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-white/10">
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-[13px] font-medium text-white/65 hover:text-white"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Back</span>
                  </button>
                  <button
                    type="submit"
                    className="px-6 py-2.5 text-[13.5px] font-bold bg-[#F5AD28] text-[#181A18] rounded-md hover:bg-[#E59D18] transition-colors"
                  >
                    Publish report to map
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Right side: live preview & map picker */}
          <div className="lg:col-span-5 space-y-5">
            <div className="bg-[#161816] border border-white/10 rounded-xl overflow-hidden">
              <div className="aspect-[4/3] bg-[#1F211E] relative">
                <FallbackImage
                  src={photoUrl}
                  alt={name || 'Report preview'}
                  label="Upload or choose a photo"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-4 space-y-1">
                <p className="text-[11.5px] font-mono text-[#F5AD28]">
                  {CITIES[city].label} · {species === 'dog' ? 'Dog' : 'Cat'} · {nightTempC}°C night low
                </p>
                <p className="font-display text-xl font-bold text-white">
                  {name.trim() || 'Untitled field report'}
                </p>
                <p className="text-[13px] text-white/60">
                  {neighborhood.trim() || 'Select a neighborhood in step 2'}
                </p>
              </div>
            </div>

            <div className="hidden lg:block h-[260px]">
              <p className="text-[12px] font-medium text-white/65 mb-2">
                Location pin (click or drag to refine)
              </p>
              <div className="h-[232px]">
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
      </div>
    </main>
  );
}
