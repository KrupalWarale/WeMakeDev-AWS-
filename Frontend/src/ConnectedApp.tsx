import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { AnimalProfile, AssistanceType, LedgerTransaction, MapFilters, ShelterSpace, ViewId } from './types';
import { useLedger } from './api/useLedger';
import { animalView, shelterView } from './api/adapters';
import { data, post, upload } from './api/client';
import type { CareDTO, PlacementDTO, ReportDTO, ShelterDTO } from './api/types';
import { Navbar } from './components/Navbar';
import { HomeView } from './components/HomeView';
import { MapView } from './components/MapView';
import { ReportView } from './components/ReportView';
import { SheltersView } from './components/SheltersView';
import { AboutView } from './components/AboutView';
import { AuthView } from './components/AuthView';
import { WorkspaceView } from './components/WorkspaceView';

const defaults: MapFilters = { mode: 'all', city: 'all', status: 'all', species: 'all', query: '' };
const noTransactions: LedgerTransaction[] = [];

export default function ConnectedApp() {
  const ledger = useLedger(); const { snapshot } = ledger;
  const [view, setView] = useState<ViewId>('home'); const [filters, setFilters] = useState(defaults);
  const [selectedType, setSelectedType] = useState<'animal' | 'shelter' | null>(null); const [selectedId, setSelectedId] = useState<string | null>(null);
  const [toast, setToast] = useState(''); const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [selfReport, setSelfReport] = useState<{ reportId: string; animalId: string; days: number } | null>(null);
  useEffect(() => { setSelfReport(null); }, [snapshot.user?._id]);
  const [detail, setDetail] = useState<{ animalId: string; care: CareDTO[]; reports: ReportDTO[]; placements: Pick<PlacementDTO, '_id' | 'status' | 'startsAt' | 'endsAt' | 'verifiedAt'>[]; assistance: { _id: string; type: string; note: string; createdAt: string }[] } | null>(null);
  const notify = useCallback((message: string) => { setToast(message); if (timer.current) clearTimeout(timer.current); timer.current = setTimeout(() => setToast(''), 6000); }, []);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  const animals = useMemo(() => snapshot.animals.map(animal => {
    const result = animalView(animal);
    const placement = snapshot.placements.find(p => p._id === animal.activePlacement);
    if (placement) { result.shelterId = placement.shelter; result.shelterName = snapshot.myShelters.find(s => s._id === placement.shelter)?.name ?? snapshot.shelters.find(s => s._id === placement.shelter)?.name; }
    if (detail?.animalId === animal._id) {
      result.updates = detail.care.map(c => ({ id: c._id, date: c.createdAt, author: 'Verified caregiver', role: 'Caregiver', note: c.note, verified: true }));
      result.history = [...detail.placements.map(p => ({ id: p._id, date: p.startsAt, title: `Shelter placement: ${p.status}`, actor: 'Community caregiver', note: `Placement through ${new Date(p.endsAt).toLocaleDateString()}`, kind: 'shelter' as const })), ...detail.reports.map(r => ({ id: r._id, date: r.createdAt, title: 'Rescue report', actor: 'Community reporter', note: r.condition, kind: 'report' as const })), ...(detail.assistance ?? []).map(a => ({ id: a._id, date: a.createdAt, title: `${a.type.replaceAll('_', ' ')} pledged`, actor: 'Community volunteer', note: a.note, kind: 'assistance' as const }))].sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
    }
    return result;
  }), [snapshot.animals, snapshot.placements, snapshot.myShelters, snapshot.shelters, detail]);
  const shelters = useMemo(() => {
    const merged = new Map(snapshot.shelters.map(s => [s._id, s])); snapshot.myShelters.forEach(s => merged.set(s._id, s));
    return [...merged.values()].filter(s => s.accepting && Date.parse(s.availableFrom) <= Date.now() && Date.parse(s.availableUntil) > Date.now()).map(shelterView);
  }, [snapshot.shelters, snapshot.myShelters]);
  useEffect(() => {
    if (selectedType !== 'animal' || !selectedId) { setDetail(null); return; }
    let active = true;
    data<{ care: CareDTO[]; reports: ReportDTO[]; placements: PlacementDTO[]; assistance: { _id: string; type: string; note: string; createdAt: string }[] }>(`/animals/${selectedId}`).then(value => { if (active) setDetail({ animalId: selectedId, ...value }); }).catch(error => { if (active) notify(error.message); });
    return () => { active = false; };
  }, [selectedType, selectedId, snapshot.animals, notify]);
  function navigate(next: ViewId) { setView(next); window.scrollTo({ top: 0, behavior: 'smooth' }); }
  function select(type: 'animal' | 'shelter', id: string | null) { setSelectedType(id ? type : null); setSelectedId(id); }
  function jumpAnimal(id: string) { const animal = animals.find(a => a.id === id); if (animal) { setFilters({ ...defaults, city: animal.city }); select('animal', id); setView('map'); } }
  function jumpShelter(id: string) { const shelter = shelters.find(s => s.id === id); if (shelter) { setFilters({ ...defaults, city: shelter.city }); select('shelter', id); setView('map'); } }
  function requireLogin() { if (!snapshot.user) { navigate('profile'); throw new Error('Sign in to continue.'); } }
  async function submitReport(animal: AnimalProfile, personal: boolean, file: File, days: number) {
    requireLogin(); const photo = await upload(file, 'animal');
    const result = await post<{ animal: { _id: string }; report: ReportDTO }>('/reports', {
      name: animal.name, species: animal.species, breedNote: animal.breedNote, ageEstimate: animal.ageEstimate,
      photoId: photo.id, location: { type: 'Point', coordinates: [animal.lng, animal.lat] }, city: animal.city,
      neighborhood: animal.neighborhood, condition: animal.conditionSummary, needs: animal.immediateNeeds, urgent: animal.status === 'urgent',
      landmark: animal.landmark, ...(Number.isFinite(animal.nightTempC) ? { estimatedNightTempC: animal.nightTempC } : {}),
    });
    await ledger.reload();
    if (personal) { setSelfReport({ reportId: result.report._id, animalId: result.animal._id, days }); navigate('shelters'); notify('Report saved. Register your shelter space below to continue with personal care.'); }
    else { setFilters({ ...defaults, city: animal.city }); select('animal', result.animal._id); setView('map'); notify('Report saved. Nearby opted-in users have been notified.'); }
  }
  async function registerShelter(shelter: ShelterSpace, file: File) {
    requireLogin(); const photo = await upload(file, 'shelter');
    const saved = await post<ShelterDTO>('/shelters', {
      name: shelter.name, kind: shelter.kind, city: shelter.city, neighborhood: shelter.neighborhood, address: shelter.addressHint,
      location: { type: 'Point', coordinates: [shelter.lng, shelter.lat] }, photoId: photo.id, capacity: shelter.totalCapacity,
      species: shelter.acceptsSpecies, availableFrom: new Date(`${shelter.availableFrom}T00:00:00`).toISOString(), availableUntil: new Date(`${shelter.availableUntil}T23:59:59`).toISOString(),
      amenities: shelter.amenities, careSupportNote: shelter.careSupportNote, maxDurationDays: shelter.maxDurationDays,
    });
    if (selfReport) {
      const until = Math.min(Date.now() + Math.min(selfReport.days, saved.maxDurationDays ?? 21) * 86400000, Date.parse(saved.availableUntil));
      try {
        await post('/placements', { reportId: selfReport.reportId, shelterId: saved._id, endsAt: new Date(until).toISOString() });
        setSelfReport(null); await ledger.reload(); navigate('profile'); notify('Shelter registered and placement reserved. Submit arrival evidence from your workspace.');
      } catch (error) {
        await ledger.reload(); setSelfReport(null); navigate('profile'); notify(`Shelter saved. Placement still needs acceptance: ${error instanceof Error ? error.message : 'Try from the map.'}`);
      }
    } else { await ledger.reload(); notify('Shelter registered. You can now accept an animal from the map.'); }
  }
  async function assign(animalId: string, shelterId: string) {
    requireLogin(); const animal = animals.find(a => a.id === animalId); const shelter = snapshot.myShelters.find(s => s._id === shelterId);
    if (!animal?.reportId || !shelter) throw new Error('Choose one of your own shelter spaces.');
    if (animal.activePlacementId) throw new Error('This animal already has a caregiver reservation.');
    await post('/placements', { reportId: animal.reportId, shelterId, endsAt: new Date(Math.min(Date.now() + Math.min(7, shelter.maxDurationDays ?? 21) * 86400000, Date.parse(shelter.availableUntil))).toISOString() });
    await ledger.reload(); navigate('profile'); notify('Placement reserved. Upload arrival evidence for independent verification.');
  }
  async function assist(animalId: string, payload: { type: AssistanceType; note: string; shelterId?: string }) {
    requireLogin(); const animal = animals.find(a => a.id === animalId); if (!animal?.reportId) throw new Error('No open report is available.');
    if (payload.type === 'shelter') {
      if (payload.shelterId) await assign(animalId, payload.shelterId);
      else { setSelfReport({ reportId: animal.reportId, animalId, days: 7 }); navigate('shelters'); notify('Register the location and photograph of your shelter space to accept this animal.'); }
    } else {
      await post(`/reports/${animal.reportId}/assistance`, { type: payload.type, note: payload.note }); await ledger.reload(); notify('Your assistance pledge has been saved and the reporter notified.');
    }
  }
  async function addCare(animalId: string, payload: { note: string; file?: File }) {
    requireLogin(); const placement = snapshot.placements.find(p => p.animal === animalId && p.caregiver === snapshot.user!._id && p.status === 'verified');
    if (!placement) throw new Error('Care updates require your own verified placement.');
    if (!payload.file) throw new Error('Attach a current care photograph.');
    const photo = await upload(payload.file, 'care'); await post(`/placements/${placement._id}/care`, { note: payload.note, photoIds: [photo.id] }); await ledger.reload(); notify('Care update submitted for independent review.');
  }
  const gated = ['report', 'shelters', 'profile'].includes(view) && !snapshot.user;
  const unread = snapshot.notifications.filter(n => !n.readAt).length;
  return <div className="min-h-screen flex flex-col bg-[#0E1010] text-[#F7F2E8]">
    <Navbar activeView={view} onNavigate={navigate} authenticated={Boolean(snapshot.user)} unread={unread} />
    {(ledger.loading || ledger.error) && <div className="px-5 py-3 text-center text-sm bg-[#1f211e]" role={ledger.error ? 'alert' : 'status'}>{ledger.error || 'Connecting to Winter Ledger…'}{ledger.error && <button className="ml-4 text-[#F5AD28] underline" onClick={() => void ledger.reload()}>Retry</button>}</div>}
    <div className="flex-1">
      {gated ? ledger.loading && ledger.authenticated ? <p className="text-center p-12">Loading your workspace…</p> : <AuthView onSuccess={ledger.signIn} /> : <>
        {view === 'home' && <HomeView animals={animals} shelters={shelters} transactions={noTransactions} onNavigate={navigate} onJumpToAnimal={jumpAnimal} onJumpToCity={city => { setFilters({ ...defaults, city }); setView('map'); }} onDonatePreset={() => navigate('donate')} />}
        {view === 'map' && <MapView animals={animals} shelters={shelters} filters={filters} onFiltersChange={setFilters} selectedType={selectedType} selectedId={selectedId} onSelectAnimal={id => select('animal', id)} onSelectShelter={id => select('shelter', id)} onDonateForAnimal={() => navigate('donate')} onOfferAssistance={assist} onAddCareUpdate={addCare} onAssignAnimalToShelter={assign} onOpenReport={() => navigate('report')} currentUserId={snapshot.user?._id} />}
        {view === 'report' && snapshot.user && <ReportView defaultReporterName={snapshot.user.name} defaultReporterId={snapshot.user._id} onSubmitReport={submitReport} />}
        {view === 'shelters' && snapshot.user && <>{selfReport && <div className="max-w-6xl mx-auto p-4 text-sm border-b border-white/10">Continue personal sheltering: register a space to reserve this animal. <button className="text-[#F5AD28] ml-2" onClick={() => setSelfReport(null)}>Cancel placement setup</button></div>}<SheltersView shelters={shelters} defaultHostName={snapshot.user.name} defaultHostId={snapshot.user._id} onRegisterShelter={registerShelter} onJumpToMap={jumpShelter} /></>}
        {view === 'profile' && snapshot.user && <WorkspaceView key={snapshot.user._id} snapshot={snapshot} live={ledger.live} refresh={ledger.reload} signOut={() => { ledger.signOut(); setSelfReport(null); setDetail(null); }} jumpToAnimal={jumpAnimal} openShelters={() => navigate('shelters')} />}
        {view === 'about' && <AboutView animals={animals} shelters={shelters} transactions={noTransactions} onNavigate={navigate} />}
        {view === 'donate' && <main className="max-w-2xl mx-auto px-5 py-16 pb-28"><p className="text-[#F5AD28] font-mono text-sm mb-3">Community funding</p><h1 className="text-3xl font-bold">Donation payments are not available yet</h1><p className="text-white/65 mt-5 leading-relaxed">Payment processing and blockchain settlement are still being connected. You can help now by reporting an animal, offering shelter, or pledging food, blankets, and transport from the map.</p><button className="wl-button mt-6" onClick={() => navigate('map')}>Find an animal to help</button></main>}
      </>}
    </div>
    {toast && <div role="status" aria-live="polite" className="fixed top-16 left-1/2 -translate-x-1/2 z-50 px-4 py-3 bg-[#1C1D1C] text-sm rounded-md shadow-xl border border-[#F5AD28]/40 max-w-[92vw]">{toast}</div>}
  </div>;
}
