import { ArrowRight } from 'lucide-react';
import type { AnimalProfile, LedgerTransaction, ShelterSpace, ViewId } from '../types';
import { formatINR, getOpenBeds } from '../utils/ledger';
import { PHOTOS } from '../data/seed';
import { FallbackImage } from './FallbackImage';

interface AboutViewProps {
  animals: AnimalProfile[];
  shelters: ShelterSpace[];
  transactions: LedgerTransaction[];
  onNavigate: (view: ViewId) => void;
}

const CHAPTERS = [
  {
    city: 'New Delhi & NCR',
    coordinator: 'Ananya Deshmukh',
    focus: 'CR Park, Hauz Khas, Lodhi Colony, Old Delhi lanes',
    quote:
      'Most residents already leave bowls out at dusk. Mapping who has a spare dry verandah turns informal kindness into reliable overnight shelter.',
  },
  {
    city: 'Chandigarh',
    coordinator: 'Harpreet Kaur Gill',
    focus: 'Sectors 17, 22, and 35 residential corridors',
    quote:
      'Senior Indie dogs struggle most on damp concrete. Once we moved Bholu onto a raised charpai with transparent bill support, four neighbours stepped forward.',
  },
  {
    city: 'Jaipur',
    coordinator: 'Meera Rathore',
    focus: 'C-Scheme, Bapu Nagar, and old courtyard blocks',
    quote:
      'Double-walled jute boxes lined with woollen rugs cost very little, yet they transform survival for street cats through January cold snaps.',
  },
  {
    city: 'Shimla',
    coordinator: 'Devender Thakur',
    focus: 'Lakkar Bazaar, Mall Road alcoves, and ridge slopes',
    quote:
      'When night temperatures slip near zero, shopkeepers become the first line of refuge. Clear coordinates help us move animals indoors before dark.',
  },
];

export function AboutView({ animals, shelters, transactions, onNavigate }: AboutViewProps) {
  const shelteredCount = animals.filter((a) => a.status === 'sheltered').length;
  const openBeds = shelters.reduce((sum, s) => sum + getOpenBeds(s), 0);
  const totalRaised = transactions
    .filter((t) => t.type === 'donation')
    .reduce((sum, t) => sum + t.amountINR, 0);

  return (
    <main className="bg-[#0E1010] text-[#F7F2E8] pb-20 md:pb-0">
      {/* Editorial Header & Mission — matches HomeView dark hero */}
      <section className="bg-[#0E1010] border-b border-white/10">
        <div className="max-w-[1160px] mx-auto px-4 md:px-6 py-12 md:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <p className="text-[12px] font-mono text-[#F5AD28]">
                Winter Season 2026–27 · North India Civic Animal Network
              </p>
              <h1 className="font-display text-4xl md:text-5xl font-extrabold text-white leading-[1.1]">
                Warmth, shelter, and an open ledger for every winter night.
              </h1>
              <p className="text-[15.5px] leading-[1.75] text-white/75 max-w-prose first-letter:text-5xl first-letter:font-display first-letter:font-extrabold first-letter:text-[#F5AD28] first-letter:float-left first-letter:mr-3 first-letter:mt-1">
                Across northern India, thousands of community dogs and cats endure December and
                January nights below 6°C without windbreaks or dry bedding. At the same time, nearby
                homes, shopfronts, and NGOs often hold quiet covered spaces that go unused simply
                because no shared map connects them. Winter Ledger pairs real-time neighborhood
                reporting with verified care funding so help arrives the same evening.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => onNavigate('map')}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-[13.5px] font-bold bg-[#F5AD28] text-[#181A18] rounded-md hover:bg-[#E59D18] transition-colors"
              >
                <span>Open live map</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('shelters')}
                className="px-5 py-2.5 text-[13.5px] font-semibold bg-transparent text-[#F5AD28] border border-[#F5AD28]/60 rounded-md hover:bg-[#F5AD28]/10 transition-colors"
              >
                Register a shelter space
              </button>
            </div>
          </div>

          <figure className="lg:col-span-5 flex flex-col">
            <div className="flex-1 min-h-[280px] bg-[#1A1C1A] rounded-xl overflow-hidden border border-white/10">
              <FallbackImage
                src={PHOTOS.communityShelterVerandah}
                alt="Raised wooden pallets lined with woollen blankets inside a covered New Delhi verandah shelter"
                className="w-full h-full object-cover"
              />
            </div>
            <figcaption className="text-[12px] text-white/55 italic mt-2.5">
              Fig. 1 — Temporary verandah setup in Chittaranjan Park, New Delhi using raised pallets
              and hessian windbreaks.
            </figcaption>
          </figure>
        </div>
      </section>

      {/* Olive-Charcoal 4-Column Impact Strip — echoes HomeView Band 2 */}
      <section aria-label="Current network metrics" className="bg-[#37362C] text-white">
        <div className="max-w-[1160px] mx-auto px-4 md:px-6 py-12">
          <dl className="grid grid-cols-2 md:grid-cols-4 gap-8">
            <div className="space-y-1">
              <dt className="text-[12.5px] text-white/70">Active animal records</dt>
              <dd className="font-mono text-3xl font-semibold text-white tabular-nums">
                {animals.length}
              </dd>
              <p className="text-[12px] text-white/60">4 northern winter chapters</p>
            </div>
            <div className="space-y-1">
              <dt className="text-[12.5px] text-white/70">Currently sheltered</dt>
              <dd className="font-mono text-3xl font-semibold text-[#52C07D] tabular-nums">
                {shelteredCount}
              </dd>
              <p className="text-[12px] text-white/60">Dry bedding & evening care</p>
            </div>
            <div className="space-y-1">
              <dt className="text-[12.5px] text-white/70">Open beds tonight</dt>
              <dd className="font-mono text-3xl font-semibold text-[#F5AD28] tabular-nums">
                {openBeds}
              </dd>
              <p className="text-[12px] text-white/60">Across {shelters.length} host spaces</p>
            </div>
            <div className="space-y-1">
              <dt className="text-[12.5px] text-white/70">Payment processing</dt>
              <dd className="font-mono text-3xl font-semibold text-white tabular-nums">
                Not enabled
              </dd>
              <p className="text-[12px] text-white/60">Care requests can be submitted for independent review</p>
            </div>
          </dl>
        </div>
      </section>

      {/* Operating Mechanism — pure black band echoing HomeView Band 4 */}
      <section className="bg-[#070807] text-white py-16 md:py-20">
        <div className="max-w-[1160px] mx-auto px-4 md:px-6 space-y-10">
          <div>
            <h2 className="font-display text-3xl font-extrabold text-white">
              How the ledger works
            </h2>
            <p className="text-[15px] text-white/65 mt-2 max-w-2xl">
              Every placement moves through four auditable stages designed around speed on cold
              nights and accountability for every rupee.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            {[
              {
                index: '01. Report',
                body: 'A passer-by photographs an exposed dog or cat, pins the exact street coordinate, and notes immediate needs like blankets or urgent indoor shelter.',
              },
              {
                index: '02. Match',
                body: 'Nearby registered hosts receive a map alert. Spaces are filtered by species, open capacity, and maximum stay duration to prevent overcrowding.',
              },
              {
                index: '03. Verify',
                body: 'When a shelter requests financial help for bedding, rations, or vet bills, evidence completeness, care history, and local cost benchmarks are scored.',
              },
              {
                index: '04. Review',
                body: 'Independent reviewers authorize eligible care amounts. Payment settlement will be added separately; reporter points follow verified shelter placement.',
              },
            ].map((step) => (
              <div
                key={step.index}
                className="bg-[#141614] border border-white/10 rounded-xl p-6 space-y-2.5"
              >
                <h3 className="font-display text-lg font-bold text-[#F5AD28]">{step.index}</h3>
                <p className="text-[13.5px] leading-relaxed text-white/70">{step.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Regional Chapters & Voices — deep forest green echoing HomeView Band 5 */}
      <section className="bg-[#1C4B2E] text-white py-16 md:py-20">
        <div className="max-w-[1160px] mx-auto px-4 md:px-6 space-y-8">
          <h2 className="font-display text-3xl font-extrabold text-white">
            Active winter chapters
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-8">
            {CHAPTERS.map((ch) => (
              <article key={ch.city} className="border-t border-white/20 pt-5 space-y-2">
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="font-display text-xl font-bold text-white">{ch.city}</h3>
                  <span className="text-[12px] text-[#F5AD28] font-medium">{ch.coordinator}</span>
                </div>
                <p className="text-[12px] font-mono text-white/70">{ch.focus}</p>
                <blockquote className="text-[14.5px] leading-relaxed text-white/90 italic pt-1">
                  “{ch.quote}”
                </blockquote>
              </article>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
