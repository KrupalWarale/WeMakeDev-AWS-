import { useState } from 'react';
import { ArrowUpRight, ShieldCheck, Upload, Award } from 'lucide-react';
import type {
  AnimalProfile,
  ExpenseCategory,
  FundingRequest,
  LedgerTransaction,
  ShelterSpace,
  UserProfile,
} from '../types';
import { evaluateFundingRequest, formatINR, getOpenBeds, getStatusLabel } from '../utils/ledger';

interface ProfileViewProps {
  user: UserProfile;
  animals: AnimalProfile[];
  shelters: ShelterSpace[];
  transactions: LedgerTransaction[];
  fundingRequests: FundingRequest[];
  onJumpToAnimal: (id: string) => void;
  onJumpToShelter: (id: string) => void;
  onToggleShelterAccepting: (shelterId: string) => void;
  onAdjustShelterOccupied: (shelterId: string, delta: number) => void;
  onSubmitFundingRequest: (request: FundingRequest) => void;
}

type ProfileTab = 'reports' | 'shelters' | 'funding' | 'rewards';

const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'Warm bedding & insulation',
  'Daily winter rations',
  'Veterinary & deworming',
  'Post-injury shelter care',
  'Transport & rescue gear',
];

export function ProfileView({
  user,
  animals,
  shelters,
  transactions,
  fundingRequests,
  onJumpToAnimal,
  onJumpToShelter,
  onToggleShelterAccepting,
  onAdjustShelterOccupied,
  onSubmitFundingRequest,
}: ProfileViewProps) {
  const [tab, setTab] = useState<ProfileTab>('reports');

  const reportedByMe = animals.filter((a) => a.reportedByUserId === user.id);
  const myShelters = shelters.filter((s) => s.hostUserId === user.id);
  const myDonations = transactions.filter(
    (t) => t.type === 'donation' && t.partyName.toLowerCase() === user.name.toLowerCase(),
  );
  const totalRewardPoints = user.rewards.reduce((sum, r) => sum + r.points, 0);
  const totalContributed = myDonations.reduce((sum, d) => sum + d.amountINR, 0);

  // Funding request form state
  const [shelterId, setShelterId] = useState(myShelters[0]?.id ?? shelters[0]?.id ?? '');
  const [animalId, setAnimalId] = useState(reportedByMe[0]?.id ?? animals[0]?.id ?? '');
  const [category, setCategory] = useState<ExpenseCategory>('Warm bedding & insulation');
  const [amountRequestedINR, setAmountRequestedINR] = useState(2600);
  const [evidenceSummary, setEvidenceSummary] = useState('');
  const [receiptName, setReceiptName] = useState('');
  const [formError, setFormError] = useState('');

  function handleReceiptPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) setReceiptName(file.name);
  }

  function handleRequestSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!Number.isFinite(amountRequestedINR) || amountRequestedINR < 200) {
      setFormError('Enter a valid expense amount (minimum ₹200).');
      return;
    }
    if (evidenceSummary.trim().length < 15) {
      setFormError('Summarize the care expense and bill details (at least 15 characters).');
      return;
    }
    setFormError('');

    const shelter = shelters.find((s) => s.id === shelterId) ?? shelters[0];
    const animal = animals.find((a) => a.id === animalId);
    const priorLogsCount = animal ? animal.history.length + animal.updates.length : 1;

    const evaluation = evaluateFundingRequest({
      category,
      amountRequestedINR,
      evidenceSummary,
      receiptAttached: Boolean(receiptName),
      priorCareLogsCount: priorLogsCount,
    });

    const newReq: FundingRequest = {
      id: `fr-${Date.now()}`,
      refCode: `REQ-2026-0${Math.floor(90 + Math.random() * 9)}`,
      date: new Date().toISOString().slice(0, 10),
      requesterName: user.name,
      shelterId: shelter.id,
      shelterName: shelter.name,
      animalId: animal?.id,
      animalLabel: animal ? `${animal.name} (${animal.code})` : 'General shelter care',
      category,
      amountRequestedINR: Math.round(amountRequestedINR),
      evidenceSummary: evidenceSummary.trim(),
      receiptAttached: Boolean(receiptName),
      receiptName: receiptName || undefined,
      priorCareLogsCount: priorLogsCount,
      status: evaluation.verdict,
      evaluation,
    };

    onSubmitFundingRequest(newReq);
    setEvidenceSummary('');
    setReceiptName('');
  }

  return (
    <main className="bg-[#0E1010] text-[#F7F2E8] min-h-[calc(100vh-56px)] pb-24 md:pb-14">
      {/* Header identity */}
      <div className="bg-[#161716] border-b border-white/10">
        <div className="max-w-[1160px] mx-auto px-4 md:px-6 pt-8 pb-0 space-y-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="space-y-1.5">
              <p className="text-[12px] font-mono text-white/60 flex items-center gap-1.5">
                <span>Member since {user.memberSince}</span>
                {user.verifiedHost && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 text-[#52C07D]">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>Verified host</span>
                    </span>
                  </>
                )}
              </p>
              <h1 className="font-display text-3xl md:text-4xl font-extrabold text-white">
                {user.name}
              </h1>
              <p className="text-[14px] text-white/70 max-w-2xl">{user.bio}</p>
            </div>

            <dl className="flex flex-wrap gap-6 shrink-0">
              <div>
                <dt className="text-[11.5px] text-white/55">Reported</dt>
                <dd className="font-mono text-xl font-semibold text-white tabular-nums">
                  {reportedByMe.length}
                </dd>
              </div>
              <div>
                <dt className="text-[11.5px] text-white/55">Placement credits</dt>
                <dd className="font-mono text-xl font-semibold text-[#F5AD28] tabular-nums">
                  {totalRewardPoints}
                </dd>
              </div>
              <div>
                <dt className="text-[11.5px] text-white/55">Contributed</dt>
                <dd className="font-mono text-xl font-semibold text-white tabular-nums">
                  {formatINR(totalContributed)}
                </dd>
              </div>
            </dl>
          </div>

          {/* Tabs */}
          <div
            role="tablist"
            aria-label="Profile sections"
            className="flex overflow-x-auto gap-6"
          >
            {(
              [
                { id: 'reports', label: `Reported animals (${reportedByMe.length})` },
                { id: 'shelters', label: `Shelter spaces (${myShelters.length})` },
                { id: 'funding', label: `Funding requests (${fundingRequests.length})` },
                { id: 'rewards', label: 'Rewards & donations' },
              ] as { id: ProfileTab; label: string }[]
            ).map((t) => (
              <button
                key={t.id}
                role="tab"
                type="button"
                aria-selected={tab === t.id}
                onClick={() => setTab(t.id)}
                className={`relative pb-3 text-[13.5px] font-medium whitespace-nowrap transition-colors ${
                  tab === t.id ? 'text-[#F5AD28]' : 'text-white/60 hover:text-white'
                }`}
              >
                {t.label}
                {tab === t.id && (
                  <span
                    aria-hidden="true"
                    className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#F5AD28]"
                  />
                )}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="max-w-[1160px] mx-auto px-4 md:px-6 pt-8">
        {/* Reported animals */}
        {tab === 'reports' && (
          <div className="bg-[#161816] border border-white/10 rounded-xl overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[640px]">
              <thead>
                <tr className="border-b border-white/10 text-[12px] text-white/55">
                  <th className="py-3 px-4 font-medium">Animal</th>
                  <th className="py-3 px-4 font-medium">Locality</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium text-right">Escrow raised</th>
                  <th className="py-3 px-4 font-medium text-right">Map</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06] text-[13px]">
                {reportedByMe.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-8 px-4 text-center text-white/55">
                      You haven’t reported any animals yet.
                    </td>
                  </tr>
                )}
                {reportedByMe.map((a) => (
                  <tr key={a.id} className="hover:bg-white/[0.04] transition-colors">
                    <td className="py-3.5 px-4">
                      <span className="font-semibold text-white">{a.name}</span>
                      <span className="text-white/50 font-mono text-[11.5px] ml-2">{a.code}</span>
                    </td>
                    <td className="py-3.5 px-4 text-white/65">{a.neighborhood}</td>
                    <td className="py-3.5 px-4 text-[#F7F2E8]">{getStatusLabel(a.status)}</td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-white/85">
                      {formatINR(a.fundingRaisedINR)} / {formatINR(a.fundingGoalINR)}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => onJumpToAnimal(a.id)}
                        className="inline-flex items-center gap-1 text-[12.5px] font-medium text-[#F5AD28] hover:underline"
                      >
                        <span>Open</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Shelter spaces */}
        {tab === 'shelters' && (
          <div className="space-y-4">
            {myShelters.length === 0 && (
              <p className="text-[13.5px] text-white/55">No shelter spaces registered under your profile yet.</p>
            )}
            {myShelters.map((s) => {
              const open = getOpenBeds(s);
              return (
                <div
                  key={s.id}
                  className="bg-[#161816] border border-white/10 rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-[12px] font-mono text-white/55">
                      <span>{s.code}</span>
                      <span aria-hidden="true">·</span>
                      <span>{s.kind}</span>
                      <span aria-hidden="true">·</span>
                      <span className={s.isAccepting ? 'text-[#52C07D]' : 'text-[#E86B5A]'}>
                        {s.isAccepting ? 'Accepting arrivals' : 'Paused'}
                      </span>
                    </div>
                    <h3 className="font-display text-xl font-bold text-white">{s.name}</h3>
                    <p className="text-[13px] text-white/60">
                      {s.neighborhood} · {s.availableFrom} to {s.availableUntil}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <div className="inline-flex items-center border border-white/14 bg-[#0E1010] rounded-md overflow-hidden">
                      <button
                        type="button"
                        onClick={() => onAdjustShelterOccupied(s.id, -1)}
                        disabled={s.occupied <= 0}
                        aria-label={`Free one bed at ${s.name}`}
                        className="px-2.5 py-1.5 text-[13px] font-mono text-white hover:bg-white/10 disabled:opacity-35"
                      >
                        −
                      </button>
                      <span className="px-3 py-1.5 text-[12.5px] font-mono tabular-nums border-x border-white/14 text-[#52C07D]">
                        {open}/{s.totalCapacity} open
                      </span>
                      <button
                        type="button"
                        onClick={() => onAdjustShelterOccupied(s.id, 1)}
                        disabled={s.occupied >= s.totalCapacity}
                        aria-label={`Occupy one bed at ${s.name}`}
                        className="px-2.5 py-1.5 text-[13px] font-mono text-white hover:bg-white/10 disabled:opacity-35"
                      >
                        +
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => onToggleShelterAccepting(s.id)}
                      className="px-3 py-1.5 text-[12.5px] font-medium border border-white/15 bg-[#0E1010] text-white/85 rounded-md hover:border-[#F5AD28] hover:text-[#F5AD28] transition-colors"
                    >
                      {s.isAccepting ? 'Pause intake' : 'Resume intake'}
                    </button>

                    <button
                      type="button"
                      onClick={() => onJumpToShelter(s.id)}
                      className="inline-flex items-center gap-1 text-[12.5px] font-medium text-[#F5AD28] hover:underline"
                    >
                      <span>Map</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Funding Requests with AI evidence verification */}
        {tab === 'funding' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <form
              onSubmit={handleRequestSubmit}
              className="lg:col-span-5 bg-[#161816] border border-white/10 rounded-xl p-5 space-y-4"
            >
              <div>
                <h2 className="font-display text-xl font-bold text-white">
                  Request care assistance
                </h2>
                <p className="text-[12.5px] text-white/60 mt-1">
                  Submissions are checked against receipt evidence, care history, and winter cost
                  benchmarks for tranche release.
                </p>
              </div>

              <div>
                <label htmlFor="fr-shelter" className="block text-[12px] font-medium text-white/85 mb-1">
                  Shelter space
                </label>
                <select
                  id="fr-shelter"
                  value={shelterId}
                  onChange={(e) => setShelterId(e.target.value)}
                  className="w-full px-3 py-2 text-[13px] border border-white/14 rounded-md bg-[#0E1010] text-[#F7F2E8] focus:border-[#F5AD28] focus:outline-none"
                >
                  {shelters.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.code})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="fr-animal" className="block text-[12px] font-medium text-white/85 mb-1">
                  Animal profile
                </label>
                <select
                  id="fr-animal"
                  value={animalId}
                  onChange={(e) => setAnimalId(e.target.value)}
                  className="w-full px-3 py-2 text-[13px] border border-white/14 rounded-md bg-[#0E1010] text-[#F7F2E8] focus:border-[#F5AD28] focus:outline-none"
                >
                  {animals.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({a.code})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="fr-cat" className="block text-[12px] font-medium text-white/85 mb-1">
                    Expense category
                  </label>
                  <select
                    id="fr-cat"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
                    className="w-full px-3 py-2 text-[12.5px] border border-white/14 rounded-md bg-[#0E1010] text-[#F7F2E8] focus:border-[#F5AD28] focus:outline-none"
                  >
                    {EXPENSE_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="fr-amt" className="block text-[12px] font-medium text-white/85 mb-1">
                    Amount (INR)
                  </label>
                  <input
                    id="fr-amt"
                    type="number"
                    min={200}
                    value={amountRequestedINR}
                    onChange={(e) => setAmountRequestedINR(Number(e.target.value))}
                    className="w-full px-3 py-2 text-[13px] font-mono tabular-nums border border-white/14 rounded-md bg-[#0E1010] text-[#F7F2E8] focus:border-[#F5AD28] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="fr-ev" className="block text-[12px] font-medium text-white/85 mb-1">
                  Care evidence & bill summary *
                </label>
                <textarea
                  id="fr-ev"
                  rows={3}
                  value={evidenceSummary}
                  onChange={(e) => setEvidenceSummary(e.target.value)}
                  placeholder="Include invoice number, item quantities (e.g. 4 woollen blankets), and date..."
                  className="w-full px-3 py-2 text-[13px] border border-white/14 rounded-md bg-[#0E1010] text-[#F7F2E8] placeholder:text-white/35 focus:border-[#F5AD28] focus:outline-none"
                />
              </div>

              <label className="flex items-center gap-2 text-[12.5px] text-[#F5AD28] hover:underline cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>{receiptName ? `Attached: ${receiptName}` : 'Attach bill / clinic receipt'}</span>
                <input type="file" onChange={handleReceiptPick} className="sr-only" />
              </label>

              {formError && <p className="text-[12px] text-[#E86B5A]">{formError}</p>}

              <button
                type="submit"
                className="w-full py-2.5 px-4 text-[13px] font-bold bg-[#F5AD28] text-[#181A18] rounded-md hover:bg-[#E59D18] transition-colors"
              >
                Submit & run verification check
              </button>
            </form>

            <div className="lg:col-span-7 space-y-4">
              {fundingRequests.map((req) => (
                <article
                  key={req.id}
                  className="bg-[#161816] border border-white/10 rounded-xl p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div>
                      <p className="font-mono text-[11.5px] text-white/50">
                        {req.refCode} · {req.date} · {req.category}
                      </p>
                      <h3 className="font-display text-lg font-bold text-white mt-0.5">
                        {req.animalLabel} — {req.shelterName}
                      </h3>
                    </div>
                    <span className="font-mono text-[15px] font-semibold text-[#F5AD28] tabular-nums">
                      {formatINR(req.amountRequestedINR)}
                    </span>
                  </div>

                  <p className="text-[13px] text-white/70 leading-relaxed">{req.evidenceSummary}</p>

                  <div className="pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-3 text-[12.5px]">
                    <span className="font-medium text-[#52C07D]">{req.status}</span>
                    <span className="font-mono text-[12px] text-white/60 tabular-nums">
                      Score {req.evaluation.totalScore}/100 · Release{' '}
                      {formatINR(req.evaluation.recommendedTrancheINR)}
                    </span>
                  </div>
                  <p className="text-[12px] text-white/55">{req.evaluation.summary}</p>
                </article>
              ))}
            </div>
          </div>
        )}

        {/* Rewards & Contributions */}
        {tab === 'rewards' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
            <div className="bg-[#161816] border border-white/10 rounded-xl p-5 space-y-4">
              <div className="flex items-center gap-2">
                <Award className="w-4 h-4 text-[#F5AD28]" />
                <h2 className="font-display text-xl font-bold text-white">
                  Reporter recognition log
                </h2>
              </div>
              <div className="divide-y divide-white/[0.06]">
                {user.rewards.map((rw) => (
                  <div key={rw.id} className="py-3 flex items-start justify-between gap-4">
                    <div className="space-y-0.5">
                      <p className="text-[13.5px] font-semibold text-white">{rw.title}</p>
                      <p className="text-[12px] text-white/60">{rw.detail}</p>
                      <p className="font-mono text-[11px] text-white/50">
                        {rw.date} · {rw.animalCode}
                      </p>
                    </div>
                    <span className="font-mono text-[13px] font-semibold text-[#F5AD28] tabular-nums shrink-0">
                      +{rw.points} pts
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-[#161816] border border-white/10 rounded-xl p-5 space-y-4">
              <h2 className="font-display text-xl font-bold text-white">
                Your pledge history
              </h2>
              {myDonations.length === 0 ? (
                <p className="text-[13px] text-white/55">No donations recorded yet.</p>
              ) : (
                <div className="divide-y divide-white/[0.06]">
                  {myDonations.map((tx) => (
                    <div key={tx.id} className="py-3 flex items-baseline justify-between gap-4">
                      <div>
                        <p className="text-[13.5px] font-medium text-white">{tx.targetLabel}</p>
                        <p className="font-mono text-[11px] text-white/50">
                          {tx.date} · {tx.refCode} · {tx.paymentMethod}
                        </p>
                      </div>
                      <span className="font-mono text-[13.5px] font-semibold text-[#52C07D] tabular-nums">
                        {formatINR(tx.amountINR)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
