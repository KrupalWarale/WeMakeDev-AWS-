import { useMemo, useState } from 'react';
import { ShieldCheck, CheckCircle2, X } from 'lucide-react';
import type { AnimalProfile, LedgerTransaction, LedgerTxType } from '../types';
import { computeEscrowSplit, formatINR } from '../utils/ledger';

interface DonateViewProps {
  animals: AnimalProfile[];
  transactions: LedgerTransaction[];
  preselectedAnimalId: string | null;
  initialAmountINR?: number;
  defaultDonorName: string;
  onDonate: (payload: {
    targetType: 'animal' | 'community_fund';
    targetId?: string;
    amountINR: number;
    donorName: string;
    paymentMethod: 'UPI' | 'Card' | 'Net Banking';
    note: string;
  }) => LedgerTransaction;
}

const PRESET_AMOUNTS = [500, 1200, 2500, 5000];

export function DonateView({
  animals,
  transactions,
  preselectedAnimalId,
  initialAmountINR = 1500,
  defaultDonorName,
  onDonate,
}: DonateViewProps) {
  const [targetValue, setTargetValue] = useState<string>(
    preselectedAnimalId ? `animal:${preselectedAnimalId}` : 'community_fund',
  );
  const [amountInput, setAmountInput] = useState<number>(initialAmountINR);
  const [donorName, setDonorName] = useState(defaultDonorName);
  const [paymentMethod, setPaymentMethod] = useState<'UPI' | 'Card' | 'Net Banking'>('UPI');
  const [note, setNote] = useState('');
  const [formError, setFormError] = useState('');
  const [recentTx, setRecentTx] = useState<LedgerTransaction | null>(null);

  const [ledgerFilter, setLedgerFilter] = useState<'all' | LedgerTxType>('all');
  const [inspectedTx, setInspectedTx] = useState<LedgerTransaction | null>(null);

  const split = useMemo(() => computeEscrowSplit(amountInput || 0), [amountInput]);

  const totalDonated = useMemo(
    () =>
      transactions
        .filter((t) => t.type === 'donation')
        .reduce((sum, t) => sum + t.amountINR, 0),
    [transactions],
  );
  const totalReleased = useMemo(
    () =>
      transactions
        .filter((t) => t.type === 'disbursement')
        .reduce((sum, t) => sum + t.amountINR, 0),
    [transactions],
  );
  const escrowBalance = Math.max(0, totalDonated - totalReleased);

  const filteredTx = useMemo(
    () =>
      ledgerFilter === 'all'
        ? transactions
        : transactions.filter((t) => t.type === ledgerFilter),
    [transactions, ledgerFilter],
  );

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!Number.isFinite(amountInput) || amountInput < 100) {
      setFormError('Minimum winter pledge is ₹100.');
      return;
    }
    if (!donorName.trim()) {
      setFormError('Enter your name for the public ledger receipt.');
      return;
    }
    setFormError('');

    const isAnimal = targetValue.startsWith('animal:');
    const tx = onDonate({
      targetType: isAnimal ? 'animal' : 'community_fund',
      targetId: isAnimal ? targetValue.replace('animal:', '') : undefined,
      amountINR: Math.round(amountInput),
      donorName: donorName.trim(),
      paymentMethod,
      note: note.trim() || 'Winter shelter & care escrow contribution.',
    });
    setRecentTx(tx);
    setNote('');
  }

  return (
    <main className="bg-[#0E1010] text-[#F7F2E8] min-h-[calc(100vh-56px)] pb-24 md:pb-16">
      <div className="bg-[#161716] border-b border-white/10">
        <div className="max-w-[1200px] mx-auto px-4 md:px-6 py-8 md:py-10">
          <p className="text-[12px] font-mono text-[#F5AD28] mb-1.5">Smart-Contract Escrow Ledger</p>
          <h1 className="font-display text-3xl md:text-4xl font-extrabold text-white">
            Transparent winter funding
          </h1>
          <p className="text-[14.5px] text-white/70 mt-2 max-w-2xl">
            Every rupee is held in escrow until care evidence, shelter occupancy, and local cost
            benchmarks are verified. Funds release in traceable tranches directly to caregivers.
          </p>

          {/* Clean hairline KPI strip */}
          <dl className="grid grid-cols-2 md:grid-cols-4 gap-6 mt-8 pt-6 border-t border-white/10">
            <div>
              <dt className="text-[12px] text-white/55">Total pledges recorded</dt>
              <dd className="font-mono text-2xl font-semibold text-white tabular-nums mt-1">
                {formatINR(totalDonated)}
              </dd>
            </div>
            <div>
              <dt className="text-[12px] text-white/55">Released to caregivers</dt>
              <dd className="font-mono text-2xl font-semibold text-[#52C07D] tabular-nums mt-1">
                {formatINR(totalReleased)}
              </dd>
            </div>
            <div>
              <dt className="text-[12px] text-white/55">Held in escrow</dt>
              <dd className="font-mono text-2xl font-semibold text-[#F5AD28] tabular-nums mt-1">
                {formatINR(escrowBalance)}
              </dd>
            </div>
            <div>
              <dt className="text-[12px] text-white/55">Verified entries</dt>
              <dd className="font-mono text-2xl font-semibold text-white tabular-nums mt-1">
                {transactions.length}
              </dd>
            </div>
          </dl>
        </div>
      </div>

      <div className="max-w-[1200px] mx-auto px-4 md:px-6 pt-8 space-y-12">
        {/* Donation composer + Escrow split */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <form
            onSubmit={handleSubmit}
            noValidate
            className="lg:col-span-7 bg-[#161816] border border-white/10 rounded-xl p-6 space-y-5"
          >
            <h2 className="font-display text-xl font-bold text-white">Make a pledge</h2>

            <div>
              <label htmlFor="don-target" className="block text-[12.5px] font-medium text-white/85 mb-1.5">
                Direct funds to
              </label>
              <select
                id="don-target"
                value={targetValue}
                onChange={(e) => setTargetValue(e.target.value)}
                className="w-full px-3 py-2 text-[13.5px] border border-white/14 rounded-md bg-[#0E1010] text-[#F7F2E8] focus:border-[#F5AD28] focus:outline-none"
              >
                <option value="community_fund">
                  Winter Community Fund (auto-allocated to urgent alerts)
                </option>
                {animals.map((a) => (
                  <option key={a.id} value={`animal:${a.id}`}>
                    {a.name} ({a.code}) — {a.neighborhood} · {formatINR(a.fundingRaisedINR)} /{' '}
                    {formatINR(a.fundingGoalINR)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <span className="block text-[12.5px] font-medium text-white/85 mb-1.5">
                Amount (INR)
              </span>
              <div className="grid grid-cols-4 gap-2 mb-3">
                {PRESET_AMOUNTS.map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setAmountInput(amt)}
                    className={`py-2 text-[13px] font-mono font-semibold rounded border tabular-nums transition-colors ${
                      amountInput === amt
                        ? 'bg-[#F5AD28] text-[#181A18] border-[#F5AD28]'
                        : 'bg-[#0E1010] text-white/80 border-white/14 hover:border-white/30 hover:text-white'
                    }`}
                  >
                    {formatINR(amt)}
                  </button>
                ))}
              </div>
              <input
                type="number"
                aria-label="Custom INR amount"
                min={100}
                step={50}
                value={amountInput}
                onChange={(e) => setAmountInput(Number(e.target.value))}
                className="w-full px-3 py-2 text-[14px] font-mono tabular-nums border border-white/14 rounded-md bg-[#0E1010] text-[#F7F2E8] focus:border-[#F5AD28] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="don-name" className="block text-[12.5px] font-medium text-white/85 mb-1.5">
                  Contributor name
                </label>
                <input
                  id="don-name"
                  type="text"
                  value={donorName}
                  onChange={(e) => setDonorName(e.target.value)}
                  className="w-full px-3 py-2 text-[13.5px] border border-white/14 rounded-md bg-[#0E1010] text-[#F7F2E8] focus:border-[#F5AD28] focus:outline-none"
                />
              </div>

              <div>
                <span className="block text-[12.5px] font-medium text-white/85 mb-1.5">
                  Payment rail
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['UPI', 'Card', 'Net Banking'] as const).map((method) => (
                    <button
                      key={method}
                      type="button"
                      onClick={() => setPaymentMethod(method)}
                      className={`py-2 px-1 text-[12px] font-medium rounded border whitespace-nowrap transition-colors ${
                        paymentMethod === method
                          ? 'bg-[#1C4B2E] text-white border-[#48B873]/55'
                          : 'bg-[#0E1010] text-white/65 border-white/12 hover:text-white'
                      }`}
                    >
                      {method}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <label htmlFor="don-note" className="block text-[12.5px] font-medium text-white/85 mb-1.5">
                Dedication or care note (optional)
              </label>
              <input
                id="don-note"
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="E.g. For raised bedding or evening meals"
                className="w-full px-3 py-2 text-[13.5px] border border-white/14 rounded-md bg-[#0E1010] text-[#F7F2E8] placeholder:text-white/35 focus:border-[#F5AD28] focus:outline-none"
              />
            </div>

            {formError && <p className="text-[12.5px] text-[#E86B5A]">{formError}</p>}

            <button
              type="submit"
              className="w-full py-2.5 px-4 text-[13.5px] font-bold bg-[#F5AD28] text-[#181A18] rounded-md hover:bg-[#E59D18] transition-colors"
            >
              Confirm escrow pledge of {formatINR(amountInput || 0)}
            </button>

            {recentTx && (
              <div className="pt-4 border-t border-white/10 flex items-start gap-2.5 wl-animate-fade">
                <CheckCircle2 className="w-4 h-4 text-[#52C07D] shrink-0 mt-0.5" />
                <div className="min-w-0 text-[12.5px] space-y-0.5">
                  <p className="font-semibold text-white">
                    Recorded {recentTx.refCode} · {formatINR(recentTx.amountINR)} for{' '}
                    {recentTx.targetLabel}
                  </p>
                  <p className="font-mono text-[11.5px] text-white/55 break-all">
                    Block #{recentTx.blockNumber} · {recentTx.txHash}
                  </p>
                </div>
              </div>
            )}
          </form>

          {/* Escrow allocation explanation */}
          <aside className="lg:col-span-5 bg-[#123821]/55 border border-[#48B873]/25 rounded-xl p-6 space-y-5">
            <div className="flex items-center gap-2 text-[#F5AD28]">
              <ShieldCheck className="w-4 h-4" />
              <h2 className="text-[14px] font-semibold text-white">
                Smart-contract allocation preview
              </h2>
            </div>

            <dl className="space-y-3 text-[13px]">
              <div className="flex items-baseline justify-between gap-4 pb-2.5 border-b border-white/10">
                <div>
                  <dt className="font-medium text-white">Direct care escrow (92%)</dt>
                  <dd className="text-[12px] text-white/60">Bedding, warm meals, vet bills</dd>
                </div>
                <dd className="font-mono font-semibold text-[#F5AD28] tabular-nums">
                  {formatINR(split.directCareINR)}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-4 pb-2.5 border-b border-white/10">
                <div>
                  <dt className="font-medium text-white">Cold-wave reserve (5%)</dt>
                  <dd className="text-[12px] text-white/60">Emergency tarps & sweaters</dd>
                </div>
                <dd className="font-mono font-semibold text-white tabular-nums">
                  {formatINR(split.suppliesReserveINR)}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-4 pb-2.5 border-b border-white/10">
                <div>
                  <dt className="font-medium text-white">Field verification (3%)</dt>
                  <dd className="text-[12px] text-white/60">On-site checks & receipt audit</dd>
                </div>
                <dd className="font-mono font-semibold text-white tabular-nums">
                  {formatINR(split.verificationINR)}
                </dd>
              </div>
            </dl>

            <p className="text-[12.5px] leading-relaxed text-white/70">
              This prototype runs an in-browser deterministic ledger to demonstrate escrow locking,
              hash sealing, and evidence-gated tranche release with zero real-money charges.
            </p>
          </aside>
        </div>

        {/* Immutable Ledger Table */}
        <section aria-label="Public transaction and disbursement ledger" className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="font-display text-2xl font-bold text-white">
              Public donation & release ledger
            </h2>

            <div className="inline-flex p-0.5 bg-[#161816] border border-white/12 rounded-md self-start">
              {(
                [
                  { id: 'all', label: 'All entries' },
                  { id: 'donation', label: 'Donations' },
                  { id: 'disbursement', label: 'Disbursements' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setLedgerFilter(f.id)}
                  className={`px-3 py-1 text-[12px] font-semibold rounded whitespace-nowrap transition-colors ${
                    ledgerFilter === f.id
                      ? 'bg-[#F5AD28] text-[#181A18]'
                      : 'text-white/65 hover:text-white'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <div className="bg-[#161816] border border-white/10 rounded-xl overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[780px]">
              <thead>
                <tr className="border-b border-white/10 text-[12px] text-white/55">
                  <th className="py-3 px-4 font-medium">Date & Ref</th>
                  <th className="py-3 px-4 font-medium">Recipient / Pool</th>
                  <th className="py-3 px-4 font-medium">Party</th>
                  <th className="py-3 px-4 font-medium">Type & Status</th>
                  <th className="py-3 px-4 font-medium text-right">Amount</th>
                  <th className="py-3 px-4 font-medium text-right">Tx Hash</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06] text-[13px]">
                {filteredTx.map((tx) => (
                  <tr
                    key={tx.id}
                    onClick={() => setInspectedTx(tx)}
                    className="hover:bg-white/[0.04] cursor-pointer transition-colors"
                  >
                    <td className="py-3 px-4">
                      <div className="font-mono text-[12px] text-[#F7F2E8] tabular-nums">{tx.date}</div>
                      <div className="font-mono text-[11px] text-white/50">{tx.refCode}</div>
                    </td>
                    <td className="py-3 px-4 font-medium text-white">{tx.targetLabel}</td>
                    <td className="py-3 px-4 text-white/65">{tx.partyName}</td>
                    <td className="py-3 px-4">
                      <span className="text-[12.5px] text-[#F7F2E8] capitalize">{tx.type}</span>
                      <span className="text-white/50"> · {tx.status}</span>
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-medium tabular-nums text-[#F5AD28]">
                      {formatINR(tx.amountINR)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-[11.5px] text-white/50">
                      {tx.txHash.slice(0, 10)}…{tx.txHash.slice(-6)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* Audit Detail Modal */}
      {inspectedTx && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Ledger entry ${inspectedTx.refCode}`}
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setInspectedTx(null)}
        >
          <div
            className="w-full max-w-lg bg-[#161816] border border-white/14 rounded-xl p-6 space-y-4 shadow-2xl wl-animate-fade text-[#F7F2E8]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-3">
              <div>
                <p className="font-mono text-[11.5px] text-[#F5AD28]">
                  {inspectedTx.refCode} · Block #{inspectedTx.blockNumber}
                </p>
                <h3 className="font-display text-xl font-bold text-white mt-0.5">
                  {inspectedTx.targetLabel}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setInspectedTx(null)}
                aria-label="Close ledger entry details"
                className="p-1.5 text-white/60 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <dl className="space-y-2 text-[13px]">
              <div className="flex justify-between gap-4">
                <dt className="text-white/60">Amount</dt>
                <dd className="font-mono font-semibold text-[#F5AD28] tabular-nums">
                  {formatINR(inspectedTx.amountINR)}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-white/60">Party</dt>
                <dd className="text-white">{inspectedTx.partyName}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-white/60">Rail / Status</dt>
                <dd className="text-white">
                  {inspectedTx.paymentMethod} · {inspectedTx.status}
                </dd>
              </div>
              <div>
                <dt className="text-white/60 mb-1">Full transaction hash</dt>
                <dd className="font-mono text-[11.5px] bg-[#0E1010] p-2.5 rounded border border-white/10 break-all text-[#F5AD28]">
                  {inspectedTx.txHash}
                </dd>
              </div>
            </dl>

            <p className="text-[13px] text-white/70 leading-relaxed">{inspectedTx.note}</p>

            {inspectedTx.verification && (
              <div className="pt-3 border-t border-white/10 space-y-2">
                <p className="text-[12.5px] font-semibold text-[#52C07D]">
                  Verification audit breakdown ({inspectedTx.verification.totalScore}/100)
                </p>
                <div className="grid grid-cols-3 gap-2 text-[12px] font-mono tabular-nums">
                  <div className="bg-[#0E1010] border border-white/10 p-2 rounded">
                    <span className="block text-white/55 font-sans text-[11px]">Evidence</span>
                    <span className="text-white">{inspectedTx.verification.evidenceScore}/40</span>
                  </div>
                  <div className="bg-[#0E1010] border border-white/10 p-2 rounded">
                    <span className="block text-white/55 font-sans text-[11px]">History</span>
                    <span className="text-white">{inspectedTx.verification.historyScore}/30</span>
                  </div>
                  <div className="bg-[#0E1010] border border-white/10 p-2 rounded">
                    <span className="block text-white/55 font-sans text-[11px]">Cost check</span>
                    <span className="text-white">{inspectedTx.verification.costReasonableness}/30</span>
                  </div>
                </div>
                <p className="text-[12.5px] text-white/80 leading-relaxed">
                  {inspectedTx.verification.summary}
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </main>
  );
}
