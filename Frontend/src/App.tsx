import { useEffect, useRef, useState } from 'react';
import type {
  AnimalProfile,
  AppState,
  AssistanceType,
  CityId,
  FundingRequest,
  LedgerTransaction,
  MapFilters,
  ShelterSpace,
  ViewId,
} from './types';
import { loadState, saveState } from './utils/storage';
import { createLedgerHash, formatINR } from './utils/ledger';
import { Navbar } from './components/Navbar';
import { HomeView } from './components/HomeView';
import { MapView } from './components/MapView';
import { ReportView } from './components/ReportView';
import { SheltersView } from './components/SheltersView';
import { DonateView } from './components/DonateView';
import { AboutView } from './components/AboutView';
import { ProfileView } from './components/ProfileView';

const DEFAULT_FILTERS: MapFilters = {
  mode: 'all',
  city: 'delhi',
  status: 'all',
  species: 'all',
  query: '',
};

export default function App() {
  const [state, setState] = useState<AppState>(() => loadState());
  const [activeView, setActiveView] = useState<ViewId>('home');
  const [filters, setFilters] = useState<MapFilters>(DEFAULT_FILTERS);
  const [selectedType, setSelectedType] = useState<'animal' | 'shelter' | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [donateTargetAnimalId, setDonateTargetAnimalId] = useState<string | null>(null);
  const [donateInitialAmount, setDonateInitialAmount] = useState<number>(1500);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    saveState(state);
  }, [state]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  function showToast(message: string) {
    setToast(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 4200);
  }

  function handleNavigate(view: ViewId) {
    if (view !== 'donate') {
      setDonateTargetAnimalId(null);
    }
    setActiveView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleSelectAnimal(id: string | null) {
    if (!id) {
      setSelectedType(null);
      setSelectedId(null);
      return;
    }
    setSelectedType('animal');
    setSelectedId(id);
  }

  function handleSelectShelter(id: string | null) {
    if (!id) {
      setSelectedType(null);
      setSelectedId(null);
      return;
    }
    setSelectedType('shelter');
    setSelectedId(id);
  }

  function handleJumpToAnimal(id: string) {
    const animal = state.animals.find((a) => a.id === id);
    if (animal) {
      setFilters({ ...DEFAULT_FILTERS, city: animal.city });
      setSelectedType('animal');
      setSelectedId(animal.id);
      setActiveView('map');
    }
  }

  function handleJumpToShelter(id: string) {
    const shelter = state.shelters.find((s) => s.id === id);
    if (shelter) {
      setFilters({ ...DEFAULT_FILTERS, city: shelter.city });
      setSelectedType('shelter');
      setSelectedId(shelter.id);
      setActiveView('map');
    }
  }

  function handleJumpToCity(city: CityId) {
    setFilters({ ...DEFAULT_FILTERS, city });
    setSelectedType(null);
    setSelectedId(null);
    setActiveView('map');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleSubmitReport(animal: AnimalProfile, offeredPersonalShelter: boolean) {
    const today = new Date().toISOString().slice(0, 10);
    setState((prev) => ({
      ...prev,
      animals: [animal, ...prev.animals],
      user: {
        ...prev.user,
        rewards: [
          {
            id: `rw-${Date.now()}`,
            date: today,
            title: offeredPersonalShelter
              ? 'Direct Shelter Placement Credit'
              : 'Field Exposure Report Logged',
            animalCode: animal.code,
            detail: offeredPersonalShelter
              ? `Provided immediate personal shelter for ${animal.name} in ${animal.neighborhood}.`
              : `Pinned ${animal.name} and alerted nearby hosts in ${animal.neighborhood}.`,
            points: offeredPersonalShelter ? 160 : 60,
          },
          ...prev.user.rewards,
        ],
      },
    }));

    setFilters({ ...DEFAULT_FILTERS, city: animal.city });
    setSelectedType('animal');
    setSelectedId(animal.id);
    setActiveView('map');
    showToast(`${animal.name} (${animal.code}) published to the live map.`);
  }

  function handleRegisterShelter(shelter: ShelterSpace) {
    setState((prev) => ({
      ...prev,
      shelters: [shelter, ...prev.shelters],
    }));
    showToast(`${shelter.name} is now listed with ${shelter.totalCapacity} open winter beds.`);
  }

  function handleAssignAnimalToShelter(animalId: string, shelterId: string) {
    const today = new Date().toISOString().slice(0, 10);
    setState((prev) => {
      const shelter = prev.shelters.find((s) => s.id === shelterId);
      const animal = prev.animals.find((a) => a.id === animalId);
      if (!shelter || !animal) return prev;
      if (shelter.occupied >= shelter.totalCapacity) return prev;

      return {
        ...prev,
        shelters: prev.shelters.map((s) =>
          s.id === shelterId ? { ...s, occupied: s.occupied + 1 } : s,
        ),
        animals: prev.animals.map((a) =>
          a.id === animalId
            ? {
                ...a,
                status: 'sheltered',
                shelterId: shelter.id,
                shelterName: shelter.name,
                history: [
                  {
                    id: `h-${Date.now()}`,
                    date: today,
                    title: `Admitted to ${shelter.name}`,
                    actor: prev.user.name,
                    note: `Assigned an open bed (${shelter.totalCapacity - shelter.occupied - 1} remaining).`,
                    kind: 'shelter',
                  },
                  ...a.history,
                ],
              }
            : a,
        ),
        user: {
          ...prev.user,
          rewards: [
            {
              id: `rw-${Date.now()}`,
              date: today,
              title: 'Shelter Match Confirmed',
              animalCode: animal.code,
              detail: `Matched ${animal.name} into ${shelter.name}.`,
              points: 140,
            },
            ...prev.user.rewards,
          ],
        },
      };
    });
    showToast('Shelter bed assigned and animal profile updated.');
  }

  function handleOfferAssistance(
    animalId: string,
    payload: { type: AssistanceType; note: string; shelterId?: string },
  ) {
    if (payload.type === 'shelter' && payload.shelterId) {
      handleAssignAnimalToShelter(animalId, payload.shelterId);
      return;
    }

    const today = new Date().toISOString().slice(0, 10);
    const labelMap: Record<AssistanceType, string> = {
      shelter: 'Personal shelter offer logged',
      food_blankets: 'Food & blankets pledged',
      vet_visit: 'Veterinary check offered',
      transport: 'Evening transport offered',
    };

    setState((prev) => ({
      ...prev,
      animals: prev.animals.map((a) =>
        a.id === animalId
          ? {
              ...a,
              status: payload.type === 'shelter' ? 'sheltered' : a.status,
              history: [
                {
                  id: `h-${Date.now()}`,
                  date: today,
                  title: labelMap[payload.type],
                  actor: prev.user.name,
                  note: payload.note,
                  kind: payload.type === 'shelter' ? 'shelter' : 'assistance',
                },
                ...a.history,
              ],
            }
          : a,
      ),
    }));
    showToast(`${labelMap[payload.type]}.`);
  }

  function handleAddCareUpdate(animalId: string, payload: { note: string; tempC?: number }) {
    const today = new Date().toISOString().slice(0, 10);
    setState((prev) => ({
      ...prev,
      animals: prev.animals.map((a) =>
        a.id === animalId
          ? {
              ...a,
              updates: [
                {
                  id: `u-${Date.now()}`,
                  date: today,
                  author: prev.user.name,
                  role: 'Coordinator',
                  note: payload.note,
                  tempC: payload.tempC,
                  verified: true,
                },
                ...a.updates,
              ],
            }
          : a,
      ),
    }));
    showToast('Care update recorded on the animal profile.');
  }

  function handleDonate(payload: {
    targetType: 'animal' | 'community_fund';
    targetId?: string;
    amountINR: number;
    donorName: string;
    paymentMethod: 'UPI' | 'Card' | 'Net Banking';
    note: string;
  }): LedgerTransaction {
    const today = new Date().toISOString().slice(0, 10);
    const seq = 1049 + state.transactions.length;
    const refCode = `WL-TX-${seq}`;
    const targetAnimal =
      payload.targetType === 'animal' && payload.targetId
        ? state.animals.find((a) => a.id === payload.targetId)
        : undefined;

    const tx: LedgerTransaction = {
      id: `tx-${Date.now()}`,
      date: today,
      refCode,
      type: 'donation',
      targetType: targetAnimal ? 'animal' : 'community_fund',
      targetId: targetAnimal?.id,
      targetLabel: targetAnimal ? `${targetAnimal.name} (${targetAnimal.code})` : 'Winter Community Fund',
      partyName: payload.donorName,
      amountINR: payload.amountINR,
      paymentMethod: payload.paymentMethod,
      txHash: createLedgerHash(`${refCode}-${payload.donorName}-${payload.amountINR}-${Date.now()}`),
      blockNumber: 412900 + state.transactions.length * 14,
      status: targetAnimal ? 'Escrowed' : 'Confirmed',
      note: payload.note,
    };

    setState((prev) => ({
      ...prev,
      transactions: [tx, ...prev.transactions],
      animals: targetAnimal
        ? prev.animals.map((a) =>
            a.id === targetAnimal.id
              ? { ...a, fundingRaisedINR: a.fundingRaisedINR + payload.amountINR }
              : a,
          )
        : prev.animals,
    }));

    showToast(`Recorded ${formatINR(payload.amountINR)} pledge (${refCode}).`);
    return tx;
  }

  function handleToggleShelterAccepting(shelterId: string) {
    setState((prev) => ({
      ...prev,
      shelters: prev.shelters.map((s) =>
        s.id === shelterId ? { ...s, isAccepting: !s.isAccepting } : s,
      ),
    }));
  }

  function handleAdjustShelterOccupied(shelterId: string, delta: number) {
    setState((prev) => ({
      ...prev,
      shelters: prev.shelters.map((s) => {
        if (s.id !== shelterId) return s;
        const nextOccupied = Math.max(0, Math.min(s.totalCapacity, s.occupied + delta));
        return { ...s, occupied: nextOccupied };
      }),
    }));
  }

  function handleSubmitFundingRequest(request: FundingRequest) {
    const newTx: LedgerTransaction | null =
      request.evaluation.recommendedTrancheINR > 0
        ? {
            id: `tx-${Date.now()}-rel`,
            date: request.date,
            refCode: `WL-TX-${1050 + state.transactions.length}`,
            type: 'disbursement',
            targetType: request.animalId ? 'animal' : 'shelter',
            targetId: request.animalId ?? request.shelterId,
            targetLabel: request.animalLabel,
            partyName: request.requesterName,
            amountINR: request.evaluation.recommendedTrancheINR,
            paymentMethod: 'Smart Contract',
            txHash: createLedgerHash(`${request.refCode}-${request.amountRequestedINR}-${Date.now()}`),
            blockNumber: 412950 + state.transactions.length * 11,
            status: 'Released',
            note: `${request.category}: ${request.evidenceSummary}`,
            verification: request.evaluation,
          }
        : null;

    setState((prev) => ({
      ...prev,
      fundingRequests: [request, ...prev.fundingRequests],
      transactions: newTx ? [newTx, ...prev.transactions] : prev.transactions,
    }));

    showToast(
      newTx
        ? `${request.refCode}: ${formatINR(newTx.amountINR)} approved for release.`
        : `${request.refCode}: additional bill evidence requested before payout.`,
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#0E1010] text-[#F7F2E8]">
      <Navbar activeView={activeView} onNavigate={handleNavigate} />

      <div className="flex-1">
        {activeView === 'home' && (
          <HomeView
            animals={state.animals}
            shelters={state.shelters}
            transactions={state.transactions}
            onNavigate={handleNavigate}
            onJumpToAnimal={handleJumpToAnimal}
            onJumpToCity={handleJumpToCity}
            onDonatePreset={(amountINR, animalId) => {
              setDonateInitialAmount(amountINR);
              setDonateTargetAnimalId(animalId ?? null);
              setActiveView('donate');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}

        {activeView === 'map' && (
          <MapView
            animals={state.animals}
            shelters={state.shelters}
            filters={filters}
            onFiltersChange={setFilters}
            selectedType={selectedType}
            selectedId={selectedId}
            onSelectAnimal={handleSelectAnimal}
            onSelectShelter={handleSelectShelter}
            onDonateForAnimal={(animalId) => {
              setDonateInitialAmount(1500);
              setDonateTargetAnimalId(animalId);
              setActiveView('donate');
            }}
            onOfferAssistance={handleOfferAssistance}
            onAddCareUpdate={handleAddCareUpdate}
            onAssignAnimalToShelter={handleAssignAnimalToShelter}
            onOpenReport={() => handleNavigate('report')}
          />
        )}

        {activeView === 'report' && (
          <ReportView
            defaultReporterName={state.user.name}
            defaultReporterId={state.user.id}
            onSubmitReport={handleSubmitReport}
          />
        )}

        {activeView === 'shelters' && (
          <SheltersView
            shelters={state.shelters}
            defaultHostName={state.user.name}
            defaultHostId={state.user.id}
            onRegisterShelter={handleRegisterShelter}
            onJumpToMap={handleJumpToShelter}
          />
        )}

        {activeView === 'donate' && (
          <DonateView
            animals={state.animals}
            transactions={state.transactions}
            preselectedAnimalId={donateTargetAnimalId}
            initialAmountINR={donateInitialAmount}
            defaultDonorName={state.user.name}
            onDonate={handleDonate}
          />
        )}

        {activeView === 'about' && (
          <AboutView
            animals={state.animals}
            shelters={state.shelters}
            transactions={state.transactions}
            onNavigate={handleNavigate}
          />
        )}

        {activeView === 'profile' && (
          <ProfileView
            user={state.user}
            animals={state.animals}
            shelters={state.shelters}
            transactions={state.transactions}
            fundingRequests={state.fundingRequests}
            onJumpToAnimal={handleJumpToAnimal}
            onJumpToShelter={handleJumpToShelter}
            onToggleShelterAccepting={handleToggleShelterAccepting}
            onAdjustShelterOccupied={handleAdjustShelterOccupied}
            onSubmitFundingRequest={handleSubmitFundingRequest}
          />
        )}
      </div>

      {/* Subtle accessible toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-[68px] left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 bg-[#1C1D1C] text-[#F7F2E8] text-[13px] font-medium rounded-md shadow-xl whitespace-nowrap border border-[#F5AD28]/40 wl-animate-fade"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
