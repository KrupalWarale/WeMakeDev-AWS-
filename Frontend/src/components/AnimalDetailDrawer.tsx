import { useState } from 'react';
import { X, HeartHandshake, Send, Home, ShieldCheck } from 'lucide-react';
import type { AnimalProfile, AssistanceType, ShelterSpace } from '../types';
import {
  formatCoords,
  formatINR,
  getOpenBeds,
  getStatusColor,
  getStatusLabel,
} from '../utils/ledger';
import { FallbackImage } from './FallbackImage';

interface AnimalDetailDrawerProps {
  animal: AnimalProfile;
  nearbyShelters: ShelterSpace[];
  onClose: () => void;
  onDonate: (animalId: string) => void;
  onOfferAssistance: (
    animalId: string,
    payload: { type: AssistanceType; note: string; shelterId?: string },
  ) => Promise<void>;
  onAddCareUpdate: (animalId: string, payload: { note: string; file?: File }) => Promise<void>;
  onSelectShelter: (shelterId: string) => void;
}

type DrawerTab = 'overview' | 'history' | 'ledger';

export function AnimalDetailDrawer({
  animal,
  nearbyShelters,
  onClose,
  onDonate,
  onOfferAssistance,
  onAddCareUpdate,
  onSelectShelter,
}: AnimalDetailDrawerProps) {
  const [tab, setTab] = useState<DrawerTab>('overview');
  const [showAssistForm, setShowAssistForm] = useState(false);
  const [assistType, setAssistType] = useState<AssistanceType>('shelter');
  const [assistNote, setAssistNote] = useState('');
  const [chosenShelterId, setChosenShelterId] = useState(
    nearbyShelters.find((s) => s.acceptsSpecies.includes(animal.species) && getOpenBeds(s) > 0)?.id ??
      '',
  );
  const [assistError, setAssistError] = useState('');

  const [updateNote, setUpdateNote] = useState('');
  const [carePhoto, setCarePhoto] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [updateError, setUpdateError] = useState('');

  const eligibleShelters = nearbyShelters.filter(
    (s) => s.acceptsSpecies.includes(animal.species) && getOpenBeds(s) > 0 && s.isAccepting,
  );

  const progressPct = Math.min(
    100,
    animal.fundingGoalINR > 0
      ? Math.round((animal.fundingRaisedINR / animal.fundingGoalINR) * 100)
      : 0,
  );

  const statusColor = getStatusColor(animal.status);

  async function handleAssistSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (assistNote.trim().length < 10) {
      setAssistError('Add a short coordination note (at least 10 characters).');
      return;
    }
    setAssistError('');
    setBusy(true);
    try { await onOfferAssistance(animal.id, {
      type: assistType,
      note: assistNote.trim(),
      shelterId: assistType === 'shelter' && chosenShelterId ? chosenShelterId : undefined,
    });
    setAssistNote('');
    setShowAssistForm(false);
    } catch (error) { setAssistError(error instanceof Error ? error.message : 'Could not save assistance.'); }
    finally { setBusy(false); }
  }

  async function handleUpdateSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (updateNote.trim().length < 10) {
      setUpdateError('Describe the current condition in at least 10 characters.');
      return;
    }
    setUpdateError('');
    if (!carePhoto) { setUpdateError('Attach a current care photograph.'); return; }
    setBusy(true);
    try { await onAddCareUpdate(animal.id, {
      note: updateNote.trim(),
      file: carePhoto,
    });
    setUpdateNote('');
    setCarePhoto(null);
    } catch (error) { setUpdateError(error instanceof Error ? error.message : 'Could not submit update.'); }
    finally { setBusy(false); }
  }

  return (
    <aside
      aria-label={`Details for ${animal.name}`}
      className="wl-animate-drawer fixed md:absolute bottom-14 md:bottom-4 right-0 md:right-4 left-0 md:left-auto md:top-4 z-30 md:w-[410px] max-h-[78vh] md:max-h-[calc(100%-2rem)] bg-[#141614] border-t md:border border-white/12 md:rounded-md shadow-2xl flex flex-col overflow-hidden text-[#F7F2E8]"
    >
      {/* Photo header */}
      <div className="relative h-48 md:h-52 shrink-0 bg-[#1F211E]">
        <FallbackImage
          src={animal.photoUrl}
          alt={animal.photoAlt}
          label={animal.name}
          className="w-full h-full object-cover"
        />
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#141614] via-[#141614]/55 to-transparent"
        />
        <button
          type="button"
          onClick={onClose}
          aria-label="Close animal details"
          className="absolute top-3 right-3 w-8 h-8 rounded-md bg-[#0E1010]/85 text-[#F7F2E8] flex items-center justify-center border border-white/15 hover:bg-[#1C1D1C] hover:text-[#F5AD28] transition-colors"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="absolute bottom-3 left-4 right-4 text-white">
          <div className="flex items-center gap-2 text-[11px] font-mono tracking-wide text-white/80">
            <span>{animal.code}</span>
            <span aria-hidden="true">·</span>
            <span>{animal.species === 'dog' ? 'Dog' : 'Cat'}</span>
            <span aria-hidden="true">·</span>
            <span>{animal.ageEstimate}</span>
          </div>
          <div className="flex items-baseline justify-between gap-3 mt-0.5">
            <h2 className="font-display text-2xl font-bold leading-tight text-white">
              {animal.name}
            </h2>
            <span
              className="text-[11px] font-semibold tracking-wide px-2 py-0.5 rounded bg-[#0E1010]/90 border border-white/10 whitespace-nowrap shrink-0"
              style={{ color: statusColor }}
            >
              {getStatusLabel(animal.status)}
            </span>
          </div>
        </div>
      </div>

      {/* Sub-navigation tabs */}
      <div
        role="tablist"
        aria-label="Animal profile sections"
        className="flex border-b border-white/10 px-4 shrink-0 bg-[#141614]"
      >
        {(
          [
            { id: 'overview', label: 'Overview' },
            { id: 'history', label: `History & Updates (${animal.history.length + animal.updates.length})` },
            { id: 'ledger', label: 'Care Ledger' },
          ] as { id: DrawerTab; label: string }[]
        ).map((item) => (
          <button
            key={item.id}
            role="tab"
            type="button"
            aria-selected={tab === item.id}
            onClick={() => setTab(item.id)}
            className={`relative py-2.5 mr-5 text-[12.5px] font-medium whitespace-nowrap transition-colors ${
              tab === item.id
                ? 'text-[#F5AD28]'
                : 'text-white/60 hover:text-white'
            }`}
          >
            {item.label}
            {tab === item.id && (
              <span
                aria-hidden="true"
                className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#F5AD28]"
              />
            )}
          </button>
        ))}
      </div>

      {/* Scrollable body */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
        {tab === 'overview' && (
          <>
            <div className="space-y-1">
              <p className="text-[13px] font-semibold text-[#F7F2E8]">{animal.neighborhood}</p>
              <p className="text-[12.5px] text-white/65">{animal.landmark}</p>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11.5px] font-mono text-white/55 pt-0.5 tabular-nums">
                <span>{formatCoords(animal.lat, animal.lng)}</span>
                <span aria-hidden="true">·</span>
                <span className="text-[#F5AD28]">{Number.isFinite(animal.nightTempC) ? `Estimated low ${animal.nightTempC}°C` : 'Forecast not available'}</span>
                <span aria-hidden="true">·</span>
                <span>Reported {animal.reportedAt}</span>
              </div>
            </div>

            <p className="text-[13.5px] leading-relaxed text-white/85">
              {animal.conditionSummary}
            </p>

            {/* Immediate needs as unboxed editorial list */}
            <div className="pt-3 border-t border-white/10">
              <p className="text-[12px] font-semibold text-[#F7F2E8] mb-1.5">Immediate needs</p>
              <p className="text-[13px] text-white/65 leading-relaxed">
                {animal.immediateNeeds.join('  ·  ')}
              </p>
            </div>

            {/* Active shelter assignment if sheltered */}
            {animal.shelterId && animal.shelterName && (
              <div className="pt-3 border-t border-white/10 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[12px] text-white/55">Currently sheltered at</p>
                  <p className="text-[13.5px] font-medium text-[#F7F2E8] truncate">
                    {animal.shelterName}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onSelectShelter(animal.shelterId!)}
                  className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#F5AD28] hover:underline whitespace-nowrap shrink-0"
                >
                  <Home className="w-3.5 h-3.5" />
                  <span>View shelter</span>
                </button>
              </div>
            )}

            {/* Funding summary */}
            <div className="pt-3 border-t border-white/10 space-y-2">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-[12.5px] text-white/65">Winter care escrow</span>
                <span className="text-[12.5px] font-mono font-medium text-[#F7F2E8] tabular-nums">
                  {formatINR(animal.fundingRaisedINR)} / {formatINR(animal.fundingGoalINR)}
                </span>
              </div>
              <div className="h-1.5 w-full bg-white/12 rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#F5AD28] transition-all duration-300"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              <p className="text-[11.5px] text-white/55">
                Reported by <span className="text-[#F7F2E8] font-medium">{animal.reportedBy}</span>
                <span aria-hidden="true"> · </span>
                <span>{animal.breedNote}</span>
              </p>
            </div>

            {/* Inline offer assistance form */}
            {showAssistForm && (
              <form
                onSubmit={handleAssistSubmit}
                className="pt-3 border-t border-white/10 space-y-3 wl-animate-fade"
              >
                <div className="flex items-center justify-between">
                  <p className="text-[13px] font-semibold text-[#F7F2E8]">Offer immediate help</p>
                  <button
                    type="button"
                    onClick={() => setShowAssistForm(false)}
                    className="text-[12px] text-white/60 hover:text-white"
                  >
                    Cancel
                  </button>
                </div>
                <div>
                  <label htmlFor="assist-type" className="block text-[12px] text-white/65 mb-1">
                    Type of assistance
                  </label>
                  <select
                    id="assist-type"
                    value={assistType}
                    onChange={(e) => setAssistType(e.target.value as AssistanceType)}
                    className="w-full px-3 py-2 text-[13px] bg-[#0E1010] border border-white/15 rounded-md text-[#F7F2E8]"
                  >
                    <option value="shelter">Offer shelter / transfer to bed</option>
                    <option value="food_blankets">Deliver food & woollen blankets</option>
                    <option value="vet_visit">Arrange veterinary visit</option>
                    <option value="transport">Assist with evening transport</option>
                  </select>
                </div>

                {assistType === 'shelter' && eligibleShelters.length > 0 && (
                  <div>
                    <label htmlFor="assist-shelter" className="block text-[12px] text-white/65 mb-1">
                      Assign to open shelter space
                    </label>
                    <select
                      id="assist-shelter"
                      value={chosenShelterId}
                      onChange={(e) => setChosenShelterId(e.target.value)}
                      className="w-full px-3 py-2 text-[13px] bg-[#0E1010] border border-white/15 rounded-md text-[#F7F2E8]"
                    >
                      <option value="">Personal temporary shelter</option>
                      {eligibleShelters.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} ({getOpenBeds(s)} open)
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <label htmlFor="assist-note" className="block text-[12px] text-white/65 mb-1">
                    Coordination note
                  </label>
                  <textarea
                    id="assist-note"
                    rows={2}
                    value={assistNote}
                    onChange={(e) => setAssistNote(e.target.value)}
                    placeholder="E.g. Can reach by 19:30 with two folded blankets and warm rice."
                    className="w-full px-3 py-2 text-[13px] bg-[#0E1010] border border-white/15 rounded-md text-[#F7F2E8] placeholder:text-white/40"
                  />
                  {assistError && (
                    <p className="mt-1 text-[12px] text-[#E86B5A]">{assistError}</p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full py-2 px-4 text-[13px] font-bold bg-[#F5AD28] text-[#181A18] rounded-md hover:bg-[#E59D18] transition-colors"
                >
                  {busy ? 'Saving…' : 'Confirm commitment'}
                </button>
              </form>
            )}
          </>
        )}

        {tab === 'history' && (
          <div className="space-y-4">
            {/* Post a care update */}
            <form onSubmit={handleUpdateSubmit} className="space-y-2.5 pb-4 border-b border-white/10">
              <p className="text-[12.5px] font-semibold text-[#F7F2E8]">Log field care update</p>
              <textarea
                aria-label="Care update note"
                rows={2}
                value={updateNote}
                onChange={(e) => setUpdateNote(e.target.value)}
                placeholder="Record feeding, shelter check-in, or weather exposure observation..."
                className="w-full px-3 py-2 text-[13px] bg-[#0E1010] border border-white/15 rounded-md text-[#F7F2E8] placeholder:text-white/40"
              />
              <div className="flex items-center gap-2">
                <label className="text-[12px] text-white/65" htmlFor="update-photo">
                  Care photo
                </label>
                <input
                  id="update-photo"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => setCarePhoto(e.target.files?.[0] ?? null)}
                  className="min-w-0 w-36 text-xs"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="ml-auto inline-flex items-center gap-1.5 px-3 py-1.5 text-[12.5px] font-bold bg-[#F5AD28] text-[#181A18] rounded-md hover:bg-[#E59D18] transition-colors whitespace-nowrap"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{busy ? 'Saving…' : 'Post update'}</span>
                </button>
              </div>
              {updateError && <p className="text-[12px] text-[#E86B5A]">{updateError}</p>}
            </form>

            {/* Updates list */}
            {animal.updates.length > 0 && (
              <div className="space-y-3">
                <p className="text-[12px] font-semibold text-[#F7F2E8]">Recent care updates</p>
                {animal.updates.map((upd) => (
                  <div key={upd.id} className="pb-3 border-b border-white/[0.06] last:border-b-0">
                    <div className="flex items-center gap-1.5 text-[11.5px] text-white/55">
                      <span className="font-medium text-[#F7F2E8]">{upd.author}</span>
                      <span aria-hidden="true">·</span>
                      <span>{upd.role}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{upd.date}</span>
                      {typeof upd.tempC === 'number' && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums text-[#F5AD28]">{upd.tempC}°C</span>
                        </>
                      )}
                    </div>
                    <p className="text-[13px] text-white/85 mt-1 leading-relaxed">{upd.note}</p>
                  </div>
                ))}
              </div>
            )}

            {/* Rescue history */}
            <div className="space-y-3 pt-1">
              <p className="text-[12px] font-semibold text-[#F7F2E8]">Rescue & shelter timeline</p>
              {animal.history.map((entry) => (
                <div key={entry.id} className="pb-3 border-b border-white/[0.06] last:border-b-0">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="text-[13px] font-medium text-[#F7F2E8]">{entry.title}</p>
                    <span className="text-[11px] font-mono text-white/50 tabular-nums shrink-0">
                      {entry.date}
                    </span>
                  </div>
                  <p className="text-[12px] text-white/55 mt-0.5">{entry.actor}</p>
                  <p className="text-[12.5px] text-white/80 mt-1 leading-relaxed">{entry.note}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'ledger' && (
          <div className="space-y-4">
            <div className="pb-3 border-b border-white/10">
              <div className="flex items-center gap-1.5 text-[12px] font-semibold text-[#52C07D] mb-1">
                <ShieldCheck className="w-4 h-4" />
                <span>Verification assessment</span>
              </div>
              <p className="text-[13px] text-white/85 leading-relaxed">{animal.aiEvidenceNote}</p>
            </div>

            <dl className="space-y-2.5 text-[12.5px]">
              <div className="flex items-baseline justify-between gap-4 pb-2 border-b border-white/[0.06]">
                <dt className="text-white/60">Escrow contract</dt>
                <dd className="font-mono text-[11.5px] text-[#F5AD28] truncate max-w-[200px]">
                  {animal.escrowAddress}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-4 pb-2 border-b border-white/[0.06]">
                <dt className="text-white/60">Raised to date</dt>
                <dd className="font-mono font-medium text-[#F7F2E8] tabular-nums">
                  {formatINR(animal.fundingRaisedINR)}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-4 pb-2 border-b border-white/[0.06]">
                <dt className="text-white/60">Winter goal</dt>
                <dd className="font-mono text-[#F7F2E8] tabular-nums">
                  {formatINR(animal.fundingGoalINR)}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-4 pb-2 border-b border-white/[0.06]">
                <dt className="text-white/60">Direct care share</dt>
                <dd className="font-mono text-[#F7F2E8] tabular-nums">92%</dd>
              </div>
              <div className="flex items-baseline justify-between gap-4">
                <dt className="text-white/60">Remaining need</dt>
                <dd className="font-mono font-medium text-[#52C07D] tabular-nums">
                  {formatINR(Math.max(0, animal.fundingGoalINR - animal.fundingRaisedINR))}
                </dd>
              </div>
            </dl>
          </div>
        )}
      </div>

      {/* Footer primary actions */}
      <div className="p-4 border-t border-white/10 bg-[#101210] flex items-center gap-2.5 shrink-0">
        <button
          type="button"
          onClick={() => {
            setTab('overview');
            setShowAssistForm(true);
          }}
          className="flex-1 py-2.5 px-3 text-[13px] font-bold bg-[#F5AD28] text-[#181A18] rounded-md hover:bg-[#E59D18] transition-colors whitespace-nowrap"
        >
          Offer assistance
        </button>
        <button
          type="button"
          onClick={() => onDonate(animal.id)}
          className="inline-flex items-center justify-center gap-1.5 py-2.5 px-4 text-[13px] font-semibold bg-transparent text-[#F5AD28] border border-[#F5AD28]/55 rounded-md hover:bg-[#F5AD28]/10 transition-colors whitespace-nowrap"
        >
          <HeartHandshake className="w-4 h-4" />
          <span>Donate</span>
        </button>
      </div>
    </aside>
  );
}
