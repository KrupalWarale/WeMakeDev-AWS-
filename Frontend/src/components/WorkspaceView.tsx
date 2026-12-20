import { useEffect, useState } from 'react';
import { data, patch, post, upload } from '../api/client';
import type { LedgerSnapshot } from '../api/useLedger';
import { agentNames, type AgentName, type AssessmentDTO, type CareDTO, type FundingDTO, type PlacementDTO } from '../api/types';
import { formatINR } from '../utils/ledger';

type Run = (label: string, work: () => Promise<unknown>) => Promise<boolean>;
const nice = (value: string) => value.replaceAll('_', ' ');

export function WorkspaceView({ snapshot, live, refresh, signOut, jumpToAnimal, openShelters }: {
  snapshot: LedgerSnapshot; live: boolean; refresh: () => Promise<void>; signOut: () => void;
  jumpToAnimal: (id: string) => void; openShelters: () => void;
}) {
  const user = snapshot.user!;
  const [busy, setBusy] = useState(''); const [error, setError] = useState(''); const [message, setMessage] = useState('');
  const [revision, setRevision] = useState(0); const [assessment, setAssessment] = useState<AssessmentDTO | null>(null);
  const [latitude, setLatitude] = useState(user.location?.coordinates[1]?.toString() ?? '');
  const [longitude, setLongitude] = useState(user.location?.coordinates[0]?.toString() ?? '');
  const reviewer = user.roles.some(role => ['reviewer', 'admin'].includes(role));
  const active = snapshot.placements.filter(p => p.caregiver === user._id && p.status === 'verified' && Date.parse(p.endsAt) > Date.now());
  async function run(label: string, work: () => Promise<unknown>) {
    if (busy) return false; setBusy(label); setError(''); setMessage('');
    try { await work(); await refresh(); setRevision(v => v + 1); setMessage(label); return true; }
    catch (error) { setError(error instanceof Error ? error.message : 'Action failed.'); return false; }
    finally { setBusy(''); }
  }
  const runAgent = (agent: AgentName, entityType: string, entityId: string) => run('Assessment recorded for independent review', async () => {
    setAssessment(null);
    setAssessment(await post<AssessmentDTO>('/agents/assessments', { agent, entityType, entityId }));
  });
  async function saveProfile(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); const form = new FormData(event.currentTarget);
    await run('Profile saved', async () => {
      const nearbyNotifications = form.get('nearby') === 'on';
      if (nearbyNotifications && (!latitude || !longitude)) throw new Error('Set your location to receive nearby alerts.');
      const location = latitude && longitude ? { type: 'Point', coordinates: [Number(longitude), Number(latitude)] } : undefined;
      await patch('/auth/me', { name: form.get('name'), city: form.get('city'), bio: form.get('bio'), nearbyNotifications, ...(location ? { location } : {}) });
    });
  }
  async function submitFunding(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); const element = event.currentTarget; const form = new FormData(element);
    const success = await run('Expense request submitted for independent review', async () => {
      const file = form.get('receipt'); if (!(file instanceof File) || !file.size) throw new Error('Attach a receipt image.');
      const receipt = await upload(file, 'receipt');
      await post('/funding', { placementId: form.get('placement'), category: form.get('category'), amountINR: Number(form.get('amount')), description: form.get('description'), expenseKey: form.get('expenseKey'), incurredAt: new Date(String(form.get('incurredAt'))).toISOString(), receiptId: receipt.id });
    });
    if (success) element.reset();
  }
  function locate() {
    if (!navigator.geolocation) { setError('Location access is unavailable. Enter your coordinates below.'); return; }
    navigator.geolocation.getCurrentPosition(position => { setLatitude(String(position.coords.latitude)); setLongitude(String(position.coords.longitude)); }, () => setError('Location access failed. Enter your coordinates below.'), { timeout: 10000 });
  }
  return <main className="max-w-6xl mx-auto px-4 md:px-6 py-8 pb-28 space-y-7">
    <div className="flex flex-wrap justify-between items-start gap-4">
      <div><p className="text-[#F5AD28] text-sm font-mono">Your community workspace</p><h1 className="text-3xl font-bold mt-2">{user.name}</h1><p className="text-white/60 text-sm mt-2">{user.email} · {user.rewardPoints} verified contribution points</p></div>
      <div className="flex items-center gap-3"><span className="text-xs text-white/60">{live ? '● Live alerts connected' : 'Inbox available · live alerts reconnecting'}</span><button className="wl-secondary" onClick={signOut}>Sign out</button></div>
    </div>
    {(error || message || busy) && <div role={error ? 'alert' : 'status'} className={`border rounded-lg p-4 text-sm ${error ? 'border-[#E86B5A]/50 text-[#E86B5A]' : 'border-white/15 text-white/80'}`}>{error || busy || message}</div>}
    <section className="grid md:grid-cols-2 gap-6">
      <form onSubmit={saveProfile} className="bg-[#161816] border border-white/10 rounded-xl p-5 space-y-4">
        <h2 className="text-xl font-bold">Profile and nearby alerts</h2>
        <label className="block text-sm">Name<input className="wl-input mt-1" name="name" defaultValue={user.name} required minLength={2} maxLength={80} /></label>
        <label className="block text-sm">City<input className="wl-input mt-1" name="city" defaultValue={user.city} maxLength={100} /></label>
        <label className="block text-sm">About you<textarea className="wl-input mt-1" name="bio" defaultValue={user.bio} maxLength={1000} /></label>
        <div className="grid grid-cols-2 gap-3"><label className="text-sm">Latitude<input className="wl-input mt-1" type="number" step="any" min="-90" max="90" value={latitude} onChange={e => setLatitude(e.target.value)} /></label><label className="text-sm">Longitude<input className="wl-input mt-1" type="number" step="any" min="-180" max="180" value={longitude} onChange={e => setLongitude(e.target.value)} /></label></div>
        <button type="button" className="text-[#F5AD28] text-sm" onClick={locate}>Use my current location</button>
        <label className="flex gap-2 text-sm"><input type="checkbox" name="nearby" defaultChecked={user.nearbyNotifications} />Notify me about animals near my saved location</label>
        <button className="wl-button" disabled={Boolean(busy)}>Save profile</button>
      </form>
      <section className="bg-[#161816] border border-white/10 rounded-xl p-5">
        <h2 className="text-xl font-bold mb-4">Notifications</h2>
        {!snapshot.notifications.length && <p className="text-sm text-white/55">Your rescue and care updates will appear here. Enable nearby alerts to hear about local reports.</p>}
        <div className="space-y-3 max-h-[470px] overflow-auto">{snapshot.notifications.map(n => <div key={n._id} className="border-b border-white/10 pb-3">
          <p className={`text-sm ${n.readAt ? 'text-white/50' : 'text-white'}`}>{n.message}</p><p className="text-xs text-white/40 mt-1">{new Date(n.createdAt).toLocaleString()}</p>
          <div className="flex gap-4 mt-2">{n.type === 'animal_reported' && <button className="text-xs text-[#F5AD28]" onClick={() => { const animal = snapshot.animals.find(a => a.report?._id === n.entityId); if (animal) jumpToAnimal(animal._id); }}>View animal</button>}
          {!n.readAt && <button className="text-xs text-[#F5AD28]" disabled={Boolean(busy)} onClick={() => void run('Notification marked read', () => patch(`/notifications/${n._id}/read`, {}))}>Mark read</button>}</div>
        </div>)}</div>
      </section>
    </section>
    <section><div className="flex items-center justify-between gap-4 mb-4"><h2 className="text-2xl font-bold">Your shelter spaces</h2><button className="wl-button" onClick={openShelters}>Register a space</button></div>
      {!snapshot.myShelters.length && <p className="text-white/55 text-sm">Register a shelter in advance or when you accept an animal.</p>}
      <div className="grid md:grid-cols-2 gap-4">{snapshot.myShelters.map(shelter => <div className="border border-white/10 rounded-xl p-5" key={shelter._id}>
        <h3 className="font-bold">{shelter.name}</h3><p className="text-white/60 text-sm mt-2">{shelter.occupied}/{shelter.capacity} beds occupied · {shelter.address}</p>
        <button className="wl-secondary mt-4" disabled={Boolean(busy)} onClick={() => void run('Shelter availability updated', () => patch(`/shelters/${shelter._id}`, { accepting: !shelter.accepting }))}>{shelter.accepting ? 'Pause new placements' : 'Accept new placements'}</button>
      </div>)}</div>
    </section>
    <section><h2 className="text-2xl font-bold mb-4">{reviewer ? 'Placements and verification queue' : 'Your care placements'}</h2>
      {!snapshot.placements.length && <p className="text-sm text-white/55">Accept an animal into your shelter from the map to start a placement.</p>}
      <div className="grid md:grid-cols-2 gap-5">{snapshot.placements.map(p => <PlacementCard key={p._id} placement={p} snapshot={snapshot} run={run} busy={Boolean(busy)} revision={revision} onAgent={runAgent} />)}</div>
    </section>
    <section className="grid md:grid-cols-2 gap-6">
      <form onSubmit={submitFunding} className="border border-white/10 rounded-xl p-5 space-y-4">
        <h2 className="text-xl font-bold">Request care funding</h2>
        <p className="text-xs text-white/55">Requests require an active verified placement, recent verified photographic care, and the minimum shelter duration. Approval does not execute a payment.</p>
        <label className="block text-sm">Placement<select className="wl-input mt-1" name="placement" required><option value="">Choose your verified placement</option>{active.map(p => <option key={p._id} value={p._id}>{snapshot.animals.find(a => a._id === p.animal)?.name ?? p.animal}</option>)}</select></label>
        <label className="block text-sm">Expense category<select className="wl-input mt-1" name="category">{['bedding', 'food', 'medical', 'transport'].map(category => <option key={category}>{category}</option>)}</select></label>
        <div className="grid grid-cols-2 gap-3"><label className="text-sm">Amount (INR)<input className="wl-input mt-1" name="amount" type="number" min="1" step="1" required /></label><label className="text-sm">Expense date<input className="wl-input mt-1" name="incurredAt" type="datetime-local" required /></label></div>
        <label className="block text-sm">Vendor and invoice reference<input className="wl-input mt-1" name="expenseKey" required minLength={5} maxLength={150} placeholder="vendor-invoice-001" /></label>
        <label className="block text-sm">Expense details<textarea className="wl-input mt-1" name="description" required minLength={15} maxLength={2000} /></label>
        <label className="block text-sm">Receipt image<input className="wl-input mt-1" name="receipt" type="file" accept="image/jpeg,image/png,image/webp" required /></label>
        <button className="wl-button" disabled={Boolean(busy) || !active.length}>Submit for review</button>
      </form>
      <section className="space-y-4"><h2 className="text-xl font-bold">{reviewer ? 'Funding review queue' : 'Your funding requests'}</h2>
        {!snapshot.funding.length && <p className="text-sm text-white/55">No expense requests yet.</p>}
        {snapshot.funding.map(f => <FundingCard key={f._id} request={f} reviewer={reviewer && f.requester !== user._id && snapshot.animals.find(a => a._id === f.animal)?.report?.reporter !== user._id && !f.reviews.some(r => r.reviewer === user._id)} run={run} busy={Boolean(busy)} onAgent={runAgent} />)}
      </section>
    </section>
    <section className="border border-white/10 rounded-xl p-5 space-y-4"><h2 className="text-xl font-bold">AI assessments</h2>
      <p className="text-sm text-white/55">Assessments inform independent review. They do not verify care or authorize payments.</p>
      <AgentForm snapshot={snapshot} onAgent={runAgent} busy={Boolean(busy)} />
      {assessment && <div role="status" className="bg-[#161816] rounded-lg p-4 space-y-2"><p className="text-[#F5AD28] capitalize">{nice(assessment.agent)}</p><p>{assessment.result.summary}</p><p className="text-sm text-white/60">Confidence: {Math.round(assessment.result.confidence * 100)}% · Risk: {assessment.result.risk}</p><ul className="list-disc pl-5 text-sm text-white/70">{assessment.result.reasons.map((reason, i) => <li key={i}>{reason}</li>)}</ul>{assessment.result.recommendedAmountINR !== null && <p>Suggested amount: {formatINR(assessment.result.recommendedAmountINR)}</p>}</div>}
    </section>
  </main>;
}

function Evidence({ ids, run }: { ids: string[]; run: Run }) {
  const [links, setLinks] = useState<{ id: string; url: string }[]>([]);
  return <div className="flex flex-wrap gap-3 text-xs mt-3">
    {ids.length > 0 && <button type="button" className="text-[#F5AD28]" onClick={() => void run('Evidence links ready below (valid for five minutes)', async () => {
      const values = await Promise.all(ids.map(async id => ({ id, url: (await data<{ url: string }>(`/media/${id}/url`)).url }))); setLinks(values);
    })}>Load evidence ({ids.length})</button>}
    {links.map((link, i) => <a key={link.id} href={link.url} target="_blank" rel="noreferrer" className="underline">Open image {i + 1}</a>)}
  </div>;
}

function PlacementCard({ placement: p, snapshot, run, busy, revision, onAgent }: { placement: PlacementDTO; snapshot: LedgerSnapshot; run: Run; busy: boolean; revision: number; onAgent: (agent: AgentName, type: string, id: string) => Promise<boolean> }) {
  const user = snapshot.user!; const own = p.caregiver === user._id;
  const animal = snapshot.animals.find(a => a._id === p.animal);
  const reviewer = user.roles.some(r => ['reviewer', 'admin'].includes(r)) && !own && animal?.report?.reporter !== user._id;
  const [expanded, setExpanded] = useState(false); const [care, setCare] = useState<CareDTO[]>([]); const [careError, setCareError] = useState('');
  useEffect(() => { if (!expanded) return; let active = true; data<CareDTO[]>(`/placements/${p._id}/care?limit=100`).then(value => { if (active) { setCare(value); setCareError(''); } }).catch(error => { if (active) setCareError(error.message); }); return () => { active = false; }; }, [expanded, p._id, revision]);
  async function submitEvidence(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); const form = new FormData(event.currentTarget); const element = event.currentTarget;
    if (await run('Arrival evidence submitted', async () => {
      const file = form.get('file'); if (!(file instanceof File) || !file.size) throw new Error('Choose a photo.');
      const photo = await upload(file, 'care'); await post(`/placements/${p._id}/evidence`, { photoIds: [photo.id] });
    })) element.reset();
  }
  async function submitCare(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); const form = new FormData(event.currentTarget); const element = event.currentTarget;
    if (await run('Care update submitted for review', async () => {
      const file = form.get('file'); if (!(file instanceof File) || !file.size) throw new Error('Choose a care photo.');
      const photo = await upload(file, 'care'); await post(`/placements/${p._id}/care`, { note: form.get('note'), photoIds: [photo.id] });
    })) element.reset();
  }
  return <article className="bg-[#161816] border border-white/10 rounded-xl p-5 space-y-3">
    <h3 className="font-bold text-lg">{animal?.name ?? `Animal ${p.animal.slice(-6)}`}</h3><p className="text-sm capitalize text-[#F5AD28]">{p.status}{p.selfSheltering ? ' · self-sheltering' : ''}</p>
    <p className="text-xs text-white/55">{new Date(p.startsAt).toLocaleString()} — {new Date(p.endsAt).toLocaleString()} · {p.reviews.filter(r => r.decision === 'approve').length} approval(s)</p>
    <Evidence ids={p.evidence} run={run} />
    {own && p.status === 'pending' && !p.reviews.length && <form onSubmit={submitEvidence} className="space-y-2"><label className="block text-sm">Arrival photograph<input className="wl-input mt-1" type="file" name="file" accept="image/jpeg,image/png,image/webp" required /></label><button className="wl-button" disabled={busy}>Submit arrival evidence</button></form>}
    {reviewer && p.status === 'pending' && !p.reviews.some(r => r.reviewer === user._id) && <ReviewForm busy={busy} submit={(decision, note) => run('Placement review recorded', () => post(`/placements/${p._id}/reviews`, { decision, note }))} />}
    {p.evidence.length > 0 && <button className="wl-secondary" disabled={busy} onClick={() => void onAgent('care_verification', 'placement', p._id)}>Assess arrival evidence</button>}
    {own && p.status === 'verified' && Date.parse(p.endsAt) > Date.now() && <form onSubmit={submitCare} className="border-t border-white/10 pt-3 space-y-2"><label className="block text-sm">Care update<textarea className="wl-input mt-1" name="note" required minLength={10} maxLength={2000} /></label><label className="block text-sm">Care photograph<input className="wl-input mt-1" name="file" type="file" accept="image/jpeg,image/png,image/webp" required /></label><button className="wl-button" disabled={busy}>Submit care update</button></form>}
    <div className="flex flex-wrap gap-3"><button className="wl-secondary" onClick={() => setExpanded(!expanded)}>{expanded ? 'Hide care history' : 'View care history'}</button>{own && ['pending', 'verified'].includes(p.status) && <button className="wl-secondary" disabled={busy} onClick={() => void run('Placement ended and bed released', () => post(`/placements/${p._id}/checkout`, {}))}>End placement</button>}</div>
    {expanded && <div className="space-y-4">{careError && <p role="alert" className="text-[#E86B5A] text-sm">{careError}</p>}{!care.length && !careError && <p className="text-sm text-white/50">No care updates yet.</p>}{care.map(c => <div key={c._id} className="border-t border-white/10 pt-3"><p className="text-sm">{c.note}</p><p className="text-xs text-white/50 mt-1">{nice(c.status)} · {new Date(c.createdAt).toLocaleString()}</p><Evidence ids={c.photos} run={run} />{reviewer && c.status === 'pending' && <ReviewForm busy={busy} submit={(decision, note) => run('Care review recorded', () => post(`/care/${c._id}/reviews`, { decision, note }))} />}<button className="text-xs text-[#F5AD28] mt-2" disabled={busy} onClick={() => void onAgent('care_verification', 'care', c._id)}>Assess care evidence</button></div>)}</div>}
  </article>;
}

function ReviewForm({ submit, busy }: { submit: (decision: string, note: string) => Promise<boolean>; busy: boolean }) {
  return <form className="space-y-2 mt-3" onSubmit={event => { event.preventDefault(); const form = new FormData(event.currentTarget); void submit(String(form.get('decision')), String(form.get('note'))); }}>
    <label className="block text-sm">Review decision<select className="wl-input mt-1" name="decision"><option value="approve">Approve</option><option value="reject">Reject</option></select></label>
    <label className="block text-sm">Independent review note<textarea className="wl-input mt-1" name="note" required minLength={10} maxLength={1500} /></label><button className="wl-button" disabled={busy}>Record review</button>
  </form>;
}
function FundingCard({ request: f, reviewer, run, busy, onAgent }: { request: FundingDTO; reviewer: boolean; run: Run; busy: boolean; onAgent: (agent: AgentName, type: string, id: string) => Promise<boolean> }) {
  return <article className="border border-white/10 rounded-xl p-4 space-y-2"><h3 className="font-bold">{formatINR(f.amountINR)} · {f.category}</h3><p className="text-sm text-white/70">{f.description}</p><p className="text-sm capitalize text-[#F5AD28]">{nice(f.status)}{f.approvedAmountINR ? ` · ${formatINR(f.approvedAmountINR)} approved` : ''}</p><p className="text-xs text-white/50">{f.reviews.length} review(s) · {f.expenseKey}</p><Evidence ids={[f.receipt]} run={run} />
    <div className="flex flex-wrap gap-2">{(['expense_verification', 'fraud_risk', 'fund_allocation'] as const).map(agent => <button key={agent} className="wl-secondary capitalize" disabled={busy} onClick={() => void onAgent(agent, 'funding', f._id)}>{nice(agent)}</button>)}</div>
    {reviewer && f.status === 'pending_review' && <form className="space-y-2" onSubmit={event => { event.preventDefault(); const form = new FormData(event.currentTarget); const decision = String(form.get('decision')); void run('Funding review recorded', () => post(`/funding/${f._id}/reviews`, { decision, note: form.get('note'), ...(decision === 'approve' ? { amountINR: Number(form.get('amount')) } : {}) })); }}>
      <label className="block text-sm">Decision<select className="wl-input mt-1" name="decision"><option value="approve">Approve</option><option value="reject">Reject</option></select></label>
      <label className="block text-sm">Approved amount (INR)<input className="wl-input mt-1" name="amount" type="number" min="1" max={f.amountINR} step="1" defaultValue={f.reviews.find(r => r.decision === 'approve')?.amountINR ?? f.amountINR} required /></label>
      <label className="block text-sm">Review note<textarea className="wl-input mt-1" name="note" required minLength={10} maxLength={1500} /></label><button className="wl-button" disabled={busy}>Record financial review</button>
    </form>}
  </article>;
}
function AgentForm({ snapshot, onAgent, busy }: { snapshot: LedgerSnapshot; onAgent: (agent: AgentName, type: string, id: string) => Promise<boolean>; busy: boolean }) {
  const [agent, setAgent] = useState<AgentName>('animal_identity');
  const type = ['animal_identity', 'shelter_matching', 'weather_risk'].includes(agent) ? 'report' : agent === 'care_verification' ? 'placement' : 'funding';
  const reviewer = snapshot.user!.roles.some(r => ['reviewer', 'admin'].includes(r));
  const options = type === 'report' ? snapshot.animals.filter(a => a.report && (reviewer || a.report.reporter === snapshot.user!._id)).map(a => ({ id: a.report!._id, label: a.name })) : type === 'placement' ? snapshot.placements.map(p => ({ id: p._id, label: `${snapshot.animals.find(a => a._id === p.animal)?.name ?? p.animal} · ${p.status}` })) : snapshot.funding.map(f => ({ id: f._id, label: `${f.category} · ${formatINR(f.amountINR)}` }));
  return <form className="flex flex-wrap gap-3" onSubmit={event => { event.preventDefault(); const form = new FormData(event.currentTarget); void onAgent(agent, type, String(form.get('entity'))); }}>
    <label className="text-sm flex-1 min-w-48">Agent<select className="wl-input mt-1 capitalize" value={agent} onChange={e => setAgent(e.target.value as AgentName)}>{agentNames.map(name => <option value={name} key={name}>{nice(name)}</option>)}</select></label>
    <label className="text-sm flex-1 min-w-48">Record<select key={agent} className="wl-input mt-1" name="entity" required><option value="">Choose a record</option>{options.map(option => <option key={option.id} value={option.id}>{option.label}</option>)}</select></label><button className="wl-button self-end" disabled={busy || !options.length}>Run assessment</button>
  </form>;
}
