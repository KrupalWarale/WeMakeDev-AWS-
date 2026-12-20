import { useState } from 'react';
import {
  MapPin,
  ShieldCheck,
  Home,
  ArrowRight,
  Heart,
  Clock,
  Camera,
  CheckCircle2,
  Coins,
  Award,
  Lock,
  ThermometerSnowflake,
} from 'lucide-react';
import type {
  AnimalProfile,
  CityId,
  LedgerTransaction,
  ShelterSpace,
  ViewId,
} from '../types';
import { HERO_PHOTOS, CITIES } from '../data/seed';
import { formatINR, getOpenBeds, getStatusLabel } from '../utils/ledger';
import { FallbackImage } from './FallbackImage';

interface HomeViewProps {
  animals: AnimalProfile[];
  shelters: ShelterSpace[];
  transactions?: LedgerTransaction[];
  onNavigate: (view: ViewId) => void;
  onJumpToAnimal: (animalId: string) => void;
  onJumpToCity?: (city: CityId) => void;
  onDonatePreset: (amountINR: number, animalId?: string) => void;
}

interface ImpactTier {
  id: string;
  amount: number;
  label: string;
  shortTitle: string;
  outcome: string;
  detail: string;
  sizeClass: string;
  bgClass: string;
  offsetClass: string;
}

const IMPACT_TIERS: ImpactTier[] = [
  {
    id: 'tier-10000',
    amount: 10000,
    label: '₹10,000+',
    shortTitle: 'Winter refuge month',
    outcome: 'Keeps a small community verandah heated and stocked for an entire month.',
    detail: 'Covers raised pallets, jute windbreaks, blankets, and daily rations for 4–5 animals.',
    sizeClass: 'w-[280px] h-[280px] sm:w-[320px] sm:h-[320px]',
    bgClass: 'bg-[#123821]',
    offsetClass: 'items-start pt-6',
  },
  {
    id: 'tier-3500',
    amount: 3500,
    label: '₹3,500',
    shortTitle: 'Clinic & recovery kit',
    outcome: 'Funds vet check-ups, deworming, and warm recovery care for 3 rescues.',
    detail: 'Released directly against itemized clinic invoices inside the open escrow ledger.',
    sizeClass: 'w-[216px] h-[216px] sm:w-[244px] sm:h-[244px]',
    bgClass: 'bg-[#194A2B]',
    offsetClass: 'items-start pt-6',
  },
  {
    id: 'tier-1200',
    amount: 1200,
    label: '₹1,200',
    shortTitle: 'Warmth bundle',
    outcome: 'Delivers 2 heavy woollen blankets and 4 hot evening meals tonight.',
    detail: 'Enough to pull one shivering dog or cat off bare concrete through a cold wave.',
    sizeClass: 'w-[152px] h-[152px] sm:w-[172px] sm:h-[172px]',
    bgClass: 'bg-[#216138]',
    offsetClass: 'items-start pt-5',
  },
  {
    id: 'tier-250',
    amount: 250,
    label: '₹250',
    shortTitle: 'Hot evening meals',
    outcome: 'Feeds 5 street dogs or cats with warm rice, broth, and kibble.',
    detail: 'Small recurring pledges accumulate in the regional cold-wave reserve.',
    sizeClass: 'w-[92px] h-[92px] sm:w-[104px] sm:h-[104px]',
    bgClass: 'bg-[#2B7A47]',
    offsetClass: 'items-center',
  },
];

export function HomeView({
  animals,
  shelters,
  onNavigate,
  onJumpToAnimal,
  onDonatePreset,
}: HomeViewProps) {
  const [roleTab, setRoleTab] = useState<'helper' | 'host'>('helper');
  const [activeTierId, setActiveTierId] = useState<string>('tier-1200');
  const [spotlightIndex, setSpotlightIndex] = useState<number>(0);

  const urgentShowcase = ['delhi', 'shimla', 'jaipur']
    .map((cityId) => animals.find((a) => a.city === cityId))
    .filter((a): a is AnimalProfile => Boolean(a));
  if (urgentShowcase.length < 3) {
    for (const a of animals) {
      if (!urgentShowcase.some((x) => x.id === a.id)) urgentShowcase.push(a);
      if (urgentShowcase.length === 3) break;
    }
  }
  const spotlightAnimal = urgentShowcase[spotlightIndex] ?? animals[0];
  const activeTier = IMPACT_TIERS.find((t) => t.id === activeTierId) ?? IMPACT_TIERS[2];
  const totalOpenBeds = shelters.reduce((sum, s) => sum + getOpenBeds(s), 0);

  const steps =
    roleTab === 'helper'
      ? [
          {
            index: 'STEP 1',
            title: 'Spot & pin an animal in cold weather',
            body: 'Snap one photo, drop the exact lane pin, and mark urgency in under 30 seconds.',
            icon: Camera,
          },
          {
            index: 'STEP 2',
            title: 'Alert nearby hosts automatically',
            body: 'Neighbors and shelters with open beds in your sector see the call immediately.',
            icon: MapPin,
          },
          {
            index: 'STEP 3',
            title: 'Track shelter & earn credit',
            body: 'Follow live care logs, verify every rupee released, and earn placement recognition.',
            icon: Award,
          },
        ]
      : [
          {
            index: 'STEP 1',
            title: 'List a dry covered space',
            body: 'Register a verandah, shop alcove, garage corner, or kennel with bed count and dates.',
            icon: Home,
          },
          {
            index: 'STEP 2',
            title: 'Accept matched animals',
            body: 'Review nearby dogs or cats filtered strictly by your capacity and species preference.',
            icon: CheckCircle2,
          },
          {
            index: 'STEP 3',
            title: 'Unlock verified care funds',
            body: 'Upload bedding or vet bills for instant AI evidence scoring and escrow release.',
            icon: Coins,
          },
        ];

  const spotlightPct = spotlightAnimal
    ? Math.min(
        100,
        Math.round((spotlightAnimal.fundingRaisedINR / Math.max(1, spotlightAnimal.fundingGoalINR)) * 100),
      )
    : 0;

  return (
    <div className="bg-[#FFF5E4] text-[#181A18]">
      {/* BAND 1: Dramatic Charcoal Hero with Seamless Indie Dog Portrait */}
      <section className="relative bg-[#0E1010] text-white overflow-hidden">
        <div className="max-w-[1440px] mx-auto grid grid-cols-1 lg:grid-cols-12 min-h-[600px] lg:min-h-[680px] items-center">
          <div className="lg:col-span-6 px-6 md:px-12 lg:pl-16 lg:pr-6 py-16 lg:py-20 z-10 space-y-6">
            <h1 className="text-[40px] sm:text-[52px] lg:text-[62px] font-extrabold leading-[1.06] tracking-[-0.03em] text-white">
              Streets turn cold.
              <br />
              Neighbors respond.
              <br />
              Animals stay warm.
            </h1>

            <p className="text-[15.5px] sm:text-[17px] leading-[1.6] text-white/75 max-w-[500px]">
              One shared map connecting Indian street dogs and cats with nearby winter shelter,
              community care, and verified INR funding—every cold night.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => onNavigate('map')}
                className="px-6 py-3 text-[14px] font-bold bg-[#F5AD28] text-[#181A18] rounded-md hover:bg-[#E59D18] transition-colors whitespace-nowrap"
              >
                Explore live map
              </button>
              <button
                type="button"
                onClick={() => onNavigate('report')}
                className="px-6 py-3 text-[14px] font-semibold text-[#F5AD28] border border-[#F5AD28]/60 rounded-md hover:bg-[#F5AD28]/10 transition-colors whitespace-nowrap"
              >
                Report an animal
              </button>
            </div>
          </div>

          <div className="lg:col-span-6 relative h-[360px] sm:h-[460px] lg:h-[680px] flex items-end justify-center lg:justify-end">
            <FallbackImage
              src={HERO_PHOTOS.heroDogDark}
              alt="Soulful golden-brown Indian Indie dog portrait bathed in warm golden light against dark charcoal"
              className="w-full h-full object-cover object-center wl-hero-portrait-mask"
            />
          </div>
        </div>
      </section>

      {/* BAND 2: Olive-Charcoal 3-Column Promise Strip */}
      <section className="bg-[#37362C] text-white">
        <div className="max-w-[1280px] mx-auto px-6 md:px-10 py-14 grid grid-cols-1 md:grid-cols-3 gap-10">
          {[
            {
              icon: Clock,
              title: 'Help arrives the same night',
              body: `Report exposed animals fast. ${totalOpenBeds} registered winter beds stand open right now.`,
            },
            {
              icon: ShieldCheck,
              title: 'Every rupee stays traceable',
              body: 'Smart-contract escrow locks INR donations until real shelter care evidence is verified.',
            },
            {
              icon: Heart,
              title: 'Open doors in your lane',
              body: 'Turn quiet verandahs, shop alcoves, and courtyards into safe warmth until spring.',
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="space-y-3">
                <Icon className="w-7 h-7 text-[#F5AD28]" strokeWidth={1.8} />
                <h3 className="text-[19px] font-bold tracking-tight text-white">{item.title}</h3>
                <p className="text-[14.5px] leading-relaxed text-white/75 max-w-[340px]">
                  {item.body}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* BAND 3: Warm Ivory Interactive How-It-Works */}
      <section className="bg-[#FFF5E4] py-20 md:py-24">
        <div className="max-w-[1280px] mx-auto px-6 md:px-10 space-y-10">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="space-y-5 max-w-xl">
              <h2 className="text-[32px] md:text-[42px] font-extrabold leading-[1.12] text-[#181A18]">
                How Winter Ledger connects warmth & care
              </h2>

              <div
                role="tablist"
                aria-label="Choose your perspective"
                className="inline-flex p-1 bg-[#FFFFFF] border border-[#E8DFCE] rounded-lg"
              >
                <button
                  role="tab"
                  type="button"
                  aria-selected={roleTab === 'helper'}
                  onClick={() => setRoleTab('helper')}
                  className={`px-4 py-2 text-[13.5px] font-semibold rounded-md whitespace-nowrap transition-colors ${
                    roleTab === 'helper'
                      ? 'bg-[#F5EBD9] text-[#181A18]'
                      : 'text-[#525651] hover:text-[#181A18]'
                  }`}
                >
                  I want to help
                </button>
                <button
                  role="tab"
                  type="button"
                  aria-selected={roleTab === 'host'}
                  onClick={() => setRoleTab('host')}
                  className={`px-4 py-2 text-[13.5px] font-semibold rounded-md whitespace-nowrap transition-colors ${
                    roleTab === 'host'
                      ? 'bg-[#F5EBD9] text-[#181A18]'
                      : 'text-[#525651] hover:text-[#181A18]'
                  }`}
                >
                  I have shelter space
                </button>
              </div>
            </div>

            <div className="hidden md:flex items-center gap-4 text-right shrink-0">
              <div>
                <p className="font-mono text-2xl font-semibold text-[#1C4B2E] tabular-nums">
                  {animals.length} active
                </p>
                <p className="text-[12.5px] text-[#525651]">verified street profiles</p>
              </div>
              <span aria-hidden="true" className="h-10 w-px bg-[#E8DFCE]" />
              <div>
                <p className="font-mono text-2xl font-semibold text-[#181A18] tabular-nums">
                  {shelters.length} shelters
                </p>
                <p className="text-[12.5px] text-[#525651]">across 4 Indian cities</p>
              </div>
            </div>
          </div>

          <div
            key={roleTab}
            className="grid grid-cols-1 md:grid-cols-3 gap-6 wl-animate-fade"
          >
            {steps.map((step) => {
              const Icon = step.icon;
              return (
                <article
                  key={step.index}
                  className="bg-[#FFFFFF] border border-[#E8DFCE] rounded-xl p-7 space-y-4 transition-transform duration-200 hover:-translate-y-1"
                >
                  <Icon className="w-6 h-6 text-[#F5AD28]" strokeWidth={2} />
                  <p className="font-mono text-[11px] font-semibold tracking-wider text-[#B57B0D]">
                    {step.index}
                  </p>
                  <h3 className="text-[20px] font-bold leading-snug text-[#181A18]">
                    {step.title}
                  </h3>
                  <p className="text-[14.5px] leading-relaxed text-[#525651]">{step.body}</p>
                </article>
              );
            })}
          </div>

          <div className="pt-1">
            <button
              type="button"
              onClick={() => onNavigate(roleTab === 'helper' ? 'map' : 'shelters')}
              className="inline-flex items-center gap-2 text-[14.5px] font-bold text-[#9A6500] hover:text-[#181A18] transition-colors"
            >
              <span>{roleTab === 'helper' ? 'Open the live map' : 'Register your shelter space'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>

      {/* BAND 4: Pure Black Interactive Concentric INR Impact Rings */}
      <section className="relative bg-[#070807] text-white overflow-hidden">
        <div className="max-w-[1440px] mx-auto px-6 md:px-10 lg:pl-16 py-20 md:py-24 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-7 space-y-8 z-10">
            <div className="space-y-3 max-w-xl">
              <h2 className="text-[32px] md:text-[42px] font-extrabold leading-[1.12] text-white">
                How we make every rupee count
              </h2>
              <p className="text-[15.5px] text-white/70">
                Select a ring to see what your contribution unlocks directly inside winter escrow.
              </p>
            </div>

            <div className="flex flex-col md:flex-row items-center gap-10">
              {/* Interactive concentric green circles */}
              <div
                role="group"
                aria-label="Interactive INR impact tiers"
                className="relative w-[280px] h-[280px] sm:w-[320px] sm:h-[320px] shrink-0 flex items-end justify-center"
              >
                {IMPACT_TIERS.map((tier) => {
                  const isActive = activeTierId === tier.id;
                  return (
                    <button
                      key={tier.id}
                      type="button"
                      onClick={() => setActiveTierId(tier.id)}
                      onMouseEnter={() => setActiveTierId(tier.id)}
                      aria-pressed={isActive}
                      aria-label={`${tier.label}: ${tier.shortTitle}`}
                      className={`absolute bottom-0 rounded-full flex justify-center transition-all duration-200 border ${tier.sizeClass} ${tier.bgClass} ${tier.offsetClass} ${
                        isActive
                          ? 'border-[#F5AD28] ring-2 ring-[#F5AD28]/35'
                          : 'border-white/10 hover:border-white/35'
                      }`}
                    >
                      <span
                        className={`font-mono text-[13px] sm:text-[14px] font-semibold tabular-nums transition-colors ${
                          isActive ? 'text-[#F5AD28]' : 'text-white'
                        }`}
                      >
                        {tier.label}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Active ring detail panel */}
              <div
                key={activeTier.id}
                className="space-y-4 max-w-xs wl-animate-fade text-center md:text-left"
              >
                <p className="font-mono text-[12px] text-[#F5AD28] tracking-wide">
                  {activeTier.label} · {activeTier.shortTitle}
                </p>
                <h3 className="text-[22px] font-bold leading-snug text-white">
                  {activeTier.outcome}
                </h3>
                <p className="text-[14px] leading-relaxed text-white/70">{activeTier.detail}</p>
                <div className="flex flex-wrap justify-center md:justify-start gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => onDonatePreset(activeTier.amount)}
                    className="px-5 py-2.5 text-[13.5px] font-bold bg-[#F5AD28] text-[#181A18] rounded-md hover:bg-[#E59D18] transition-colors whitespace-nowrap"
                  >
                    Pledge {formatINR(activeTier.amount)}
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('donate')}
                    className="px-5 py-2.5 text-[13.5px] font-semibold text-[#F5AD28] border border-[#F5AD28]/50 rounded-md hover:bg-[#F5AD28]/10 transition-colors whitespace-nowrap"
                  >
                    View ledger
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 relative h-[320px] sm:h-[400px] lg:h-[460px] flex items-center justify-center overflow-hidden">
            <FallbackImage
              src={HERO_PHOTOS.impactCatDark}
              alt="Indian tabby street cat looking gently upward into warm amber light against a black background"
              className="w-full h-full object-cover object-center wl-cat-portrait-mask"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  'radial-gradient(ellipse 80% 80% at 50% 50%, transparent 45%, #070807 98%)',
              }}
            />
          </div>
        </div>
      </section>

      {/* BAND 5: Deep Forest Green Live Animal Story Spotlight */}
      {spotlightAnimal && (
        <section className="relative bg-[#1C4B2E] text-white overflow-hidden">
          <div className="max-w-[1440px] mx-auto grid grid-cols-1 lg:grid-cols-12 items-stretch min-h-[500px]">
            <div className="lg:col-span-6 px-6 md:px-12 lg:pl-16 py-16 md:py-20 flex flex-col justify-center space-y-6 z-10">
              <div className="space-y-2.5">
                <h2 className="text-[32px] md:text-[42px] font-extrabold leading-[1.12] text-white">
                  Someone near you needs warmth tonight
                </h2>
                <p className="text-[15.5px] text-white/80 max-w-md">
                  Switch between active profiles waiting for bedding or overnight shelter right now.
                </p>
              </div>

              {/* Minimal animal story tabs */}
              <div className="flex flex-wrap gap-2">
                {urgentShowcase.map((animal, idx) => {
                  const active = idx === spotlightIndex;
                  return (
                    <button
                      key={animal.id}
                      type="button"
                      onClick={() => setSpotlightIndex(idx)}
                      className={`px-3.5 py-1.5 text-[13px] font-semibold rounded-md transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-[#F5AD28] text-[#181A18]'
                          : 'bg-white/10 text-white/85 hover:bg-white/20'
                      }`}
                    >
                      {animal.name} · {CITIES[animal.city].label}
                    </button>
                  );
                })}
              </div>

              <div
                key={spotlightAnimal.id}
                className="space-y-4 pt-2 border-t border-white/15 max-w-lg wl-animate-fade"
              >
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[12.5px] font-mono text-white/85 tabular-nums">
                  <span className="inline-flex items-center gap-1 text-[#F5AD28]">
                    <ThermometerSnowflake className="w-3.5 h-3.5" />
                    {Number.isFinite(spotlightAnimal.nightTempC) ? `${spotlightAnimal.nightTempC}°C estimated low` : 'Forecast not available'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{spotlightAnimal.neighborhood}</span>
                  <span aria-hidden="true">·</span>
                  <span>{getStatusLabel(spotlightAnimal.status)}</span>
                </div>

                <p className="text-[15px] leading-relaxed text-white/90">
                  {spotlightAnimal.conditionSummary}
                </p>

                <div className="space-y-1.5">
                  <div className="flex justify-between text-[12.5px] font-mono text-white/85 tabular-nums">
                    <span>Winter care escrow</span>
                    <span>
                      {formatINR(spotlightAnimal.fundingRaisedINR)} /{' '}
                      {formatINR(spotlightAnimal.fundingGoalINR)}
                    </span>
                  </div>
                  <div className="h-1.5 w-full bg-white/15 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#F5AD28] transition-all duration-300"
                      style={{ width: `${spotlightPct}%` }}
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => onJumpToAnimal(spotlightAnimal.id)}
                    className="px-5 py-2.5 text-[13.5px] font-bold bg-[#F5AD28] text-[#181A18] rounded-md hover:bg-[#E59D18] transition-colors whitespace-nowrap"
                  >
                    Meet {spotlightAnimal.name} on map
                  </button>
                  <button
                    type="button"
                    onClick={() => onDonatePreset(1200, spotlightAnimal.id)}
                    className="px-5 py-2.5 text-[13.5px] font-semibold text-white border border-white/35 rounded-md hover:bg-white/10 transition-colors whitespace-nowrap"
                  >
                    Support {spotlightAnimal.name}
                  </button>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6 relative min-h-[340px] lg:min-h-full">
              <FallbackImage
                src={HERO_PHOTOS.shelterDogGreen}
                alt="Warm Indian Indie dog peeking peacefully out of a folded woollen blanket against deep forest green"
                className="w-full h-full object-cover object-center wl-green-portrait-mask"
              />
            </div>
          </div>
        </section>
      )}

      {/* BAND 6: Warm Ivory Trust Cards */}
      <section className="bg-[#FFF5E4] py-20 md:py-24">
        <div className="max-w-[1280px] mx-auto px-6 md:px-10 space-y-10">
          <div className="space-y-2.5">
            <h2 className="text-[32px] md:text-[40px] font-extrabold leading-[1.12] text-[#181A18]">
              Why trust us? Evidence ensures fairness
            </h2>
            <p className="text-[15.5px] text-[#525651]">
              Real bills, transparent escrows, zero guesswork.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                icon: ShieldCheck,
                title: 'AI verifies care evidence before release',
                body: 'Every bedding, ration, and vet claim is checked against invoices, care logs, and regional winter cost benchmarks.',
              },
              {
                icon: Lock,
                title: 'Smart contracts lock every rupee',
                body: 'Donations stay held in escrow with traceable hash receipts until shelter delivery is confirmed.',
              },
              {
                icon: Award,
                title: 'Reporters get lasting recognition',
                body: 'Every successful shelter placement awards verified credits tied to the animal’s permanent winter record.',
              },
            ].map((card) => {
              const Icon = card.icon;
              return (
                <article
                  key={card.title}
                  className="bg-[#FFFFFF] border border-[#E8DFCE] rounded-xl p-7 space-y-4 transition-transform duration-200 hover:-translate-y-1"
                >
                  <Icon className="w-6 h-6 text-[#F5AD28]" strokeWidth={2} />
                  <h3 className="text-[19px] font-bold leading-snug text-[#181A18]">
                    {card.title}
                  </h3>
                  <p className="text-[14.5px] leading-relaxed text-[#525651]">{card.body}</p>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* BAND 7: Olive CTA Strip */}
      <section className="bg-[#3B392E] text-white">
        <div className="max-w-[1280px] mx-auto px-6 md:px-10 py-14 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-lg">
            <h2 className="text-[30px] md:text-[36px] font-extrabold text-white">
              Join the winter effort
            </h2>
            <p className="text-[15px] text-white/75">
              Help one dog or cat spend tonight warm, dry, and safe off the concrete.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('donate')}
              className="px-6 py-2.5 text-[14px] font-semibold text-[#F5AD28] border border-[#F5AD28]/60 rounded-md hover:bg-[#F5AD28]/10 transition-colors whitespace-nowrap"
            >
              Donate now
            </button>
            <button
              type="button"
              onClick={() => onNavigate('shelters')}
              className="px-6 py-2.5 text-[14px] font-bold bg-[#F5AD28] text-[#181A18] rounded-md hover:bg-[#E59D18] transition-colors whitespace-nowrap"
            >
              Register a shelter
            </button>
          </div>
        </div>
      </section>

      {/* Minimal Dark Charcoal Footer */}
      <footer className="bg-[#161716] text-white/75 pb-20 md:pb-10">
        <div className="max-w-[1280px] mx-auto px-6 md:px-10 py-10 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="text-[17px] font-extrabold text-white hover:text-[#F5AD28] transition-colors"
            >
              Winter Ledger
            </button>
            <p className="text-[12.5px] text-white/55">
              © 2026 Winter Ledger · Community Winter Animal Network
            </p>
          </div>

          <nav aria-label="Footer navigation" className="flex flex-wrap gap-6 text-[13.5px]">
            {(
              [
                ['home', 'Home'],
                ['map', 'Map'],
                ['report', 'Report'],
                ['shelters', 'Shelters'],
                ['donate', 'Donate'],
                ['about', 'About'],
              ] as [ViewId, string][]
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => onNavigate(id)}
                className="hover:text-[#F5AD28] transition-colors whitespace-nowrap"
              >
                {label}
              </button>
            ))}
          </nav>
        </div>
      </footer>
    </div>
  );
}
