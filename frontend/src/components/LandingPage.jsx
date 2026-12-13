import {
  AlertTriangle,
  ArrowDown,
  CalendarClock,
  Check,
  Compass,
  Crown,
  Eye,
  Flame,
  Heart,
  Lightbulb,
  MapPin,
  Music,
  Palette,
  Radar,
  Share2,
  ShieldCheck,
  Sparkles,
  Trophy,
  Users,
  Utensils,
} from "lucide-react";
import WelcomeBanner from "./WelcomeBanner";
import AuthSection from "./AuthSection";
import { formatRadiusLabel } from "../constants/events";
import { useAppConfig } from "../contexts/AppConfigContext";

const CATEGORY_SHOWCASE = [
  { name: "Cultural & Religious", desc: "Ganpati mandals, Garba nights & festivals", icon: Flame },
  { name: "Music & Concerts", desc: "Live gigs, terrace jams & acoustic nights", icon: Music },
  { name: "Sports & Outdoors", desc: "Cricket matches, morning runs & treks", icon: Trophy },
  { name: "Workshops & Talks", desc: "Hands-on classes, seminars & tech talks", icon: Lightbulb },
  { name: "Food & Drink", desc: "Pop-up tastings, cafes & supper clubs", icon: Utensils },
  { name: "Arts & Theater", desc: "Exhibitions, stand-up & open-mic shows", icon: Palette },
  { name: "Community", desc: "Neighborhood drives, book clubs & meetups", icon: Users },
  { name: "Parties & Social", desc: "Mixers, board-game nights & celebrations", icon: Sparkles },
];

const SAMPLE_LIVE_EVENTS = [
  {
    category: "Music & Concerts",
    title: "Acoustic Rooftop Jam Session",
    venue: "Terrace Studio, FC Road",
    distance: "140m",
    status: "LIVE",
    statusClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
    dotClass: "bg-emerald-500 animate-pulse",
    views: 128,
    interested: 42,
    shares: 19,
  },
  {
    category: "Sports & Outdoors",
    title: "Evening Box Cricket Friendly",
    venue: "Riverside Turf Arena",
    distance: "360m",
    status: "In 30m",
    statusClass: "bg-amber-50 text-amber-800 border-amber-200",
    dotClass: "bg-[#f4a340]",
    views: 94,
    interested: 26,
    shares: 11,
  },
  {
    category: "Cultural & Religious",
    title: "Community Garba & Dandiya Night",
    venue: "Shastri Maidan Grounds",
    distance: "640m",
    status: "In 2h",
    statusClass: "bg-[#e8f2f8] text-[#24577a] border-[#c8dfed]",
    dotClass: "bg-[#2f6f96]",
    views: 312,
    interested: 118,
    shares: 54,
  },
];

export default function LandingPage({ onAuthSuccess }) {
  const config = useAppConfig();
  const freeRadiusLabel = formatRadiusLabel(config.free_tier_radius_meters);
  const proRadiusLabel = formatRadiusLabel(config.pro_tier_radius_meters);

  return (
    <div className="w-full">
      {/* 1. ORIGINAL HORIZONTAL WELCOME BANNER */}
      <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-8">
        <WelcomeBanner />
      </div>

      {/* 2. COMPACT SPLIT: Short & Effective Pitch (Left) + Sign-In Window (Right) */}
      <section className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          {/* LEFT SIDE (7 cols): Short, punchy & easy to scan at a glance */}
          <div className="lg:col-span-7 space-y-6">
            <div>
              <p className="text-[11px] font-bold tracking-[1.4px] text-[#2f6f96] uppercase">
                HYPERLOCAL EVENT DISCOVERY
              </p>
              <h2 className="mt-1.5 text-2xl sm:text-3xl lg:text-[34px] font-extrabold text-[#17324d] leading-[1.15] tracking-tight">
                See what’s happening nearby - or put your own plan on the map.
              </h2>
              <p className="mt-3 text-sm sm:text-[15px] text-[#556575] leading-relaxed max-w-xl">
                AttendMyEvent turns your neighborhood into a live event map. Spot local
                gatherings around you in real time, host in seconds, and share clean invite
                cards with friends.
              </p>
            </div>

            {/* 3 Concise Core Points */}
            <div className="space-y-3.5 max-w-xl">
              <div className="flex items-start gap-3.5">
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[#e8f2f8] text-[#2f6f96]">
                  <Radar className="size-4" />
                </span>
                <div>
                  <h3 className="text-sm font-bold text-[#17324d]">
                    Live Map & Real-Time Status
                  </h3>
                  <p className="text-xs text-[#657384] leading-relaxed">
                    Browse events sorted by exact distance with clear LIVE, Starting Soon, and Upcoming pins.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3.5">
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[#fff3df] text-[#b66a0b]">
                  <MapPin className="size-4" />
                </span>
                <div>
                  <h3 className="text-sm font-bold text-[#17324d]">
                    Pin a Spot & Host in 60 Seconds
                  </h3>
                  <p className="text-xs text-[#657384] leading-relaxed">
                    Search venues or drop a map pin, upload a cover banner, and publish straight to the neighborhood radar.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3.5">
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-700">
                  <Share2 className="size-4" />
                </span>
                <div>
                  <h3 className="text-sm font-bold text-[#17324d]">
                    Shareable WhatsApp & Instagram Cards
                  </h3>
                  <p className="text-xs text-[#657384] leading-relaxed">
                    Every event gets a predesigned invitation card, draft message, and public views, interest & share counts.
                  </p>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 pt-1">
              <a
                href="#platform-details"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#2f6f96] hover:text-[#17324d] transition-colors"
              >
                <span>Explore features & live preview</span>
                <ArrowDown className="size-3.5" />
              </a>
              <span className="text-[#cbd5e1]">•</span>
              <span className="text-xs font-medium text-[#657384]">
                Free {freeRadiusLabel} radar · Pro {proRadiusLabel} at{" "}
                <span className="line-through text-[#94a3b8]">₹{config.pro_original_price_inr}</span>{" "}
                <strong className="text-[#17324d]">₹{config.pro_offer_price_inr}</strong> launch offer
              </span>
            </div>
          </div>

          {/* RIGHT SIDE (5 cols): Sign In / Create Account Window */}
          <div className="lg:col-span-5">
            <AuthSection onAuthSuccess={onAuthSuccess} />
          </div>
        </div>
      </section>

      {/* 3. DETAILED PLATFORM OVERVIEW SECTION (Live Radar Preview + Key Guarantees) */}
      <section
        id="platform-details"
        className="border-t border-[#dce3ea] bg-white py-12 sm:py-14"
      >
        <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            {/* Left: Live Neighborhood Radar Preview */}
            <div className="lg:col-span-7">
              <div className="overflow-hidden rounded-2xl border border-[#dce3ea] bg-white shadow-sm">
                <div className="flex items-center justify-between border-b border-[#eef2f6] bg-[#f8fafc] px-4 py-3">
                  <div className="flex items-center gap-2">
                    <span className="grid size-6 place-items-center rounded-md bg-[#e8f2f8] text-[#2f6f96]">
                      <Radar className="size-3.5" />
                    </span>
                    <span className="text-xs font-bold text-[#17324d]">
                      Live Neighborhood Radar Preview
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700">
                    <span className="size-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    Auto-sorted by distance
                  </span>
                </div>

                <div className="divide-y divide-[#eef2f6]">
                  {SAMPLE_LIVE_EVENTS.map((ev) => (
                    <div
                      key={ev.title}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-3.5 hover:bg-[#fafcfe] transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 mb-0.5">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-[#2f6f96]">
                            {ev.category}
                          </span>
                          <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-1.5 py-0.2 rounded">
                            {ev.distance}
                          </span>
                        </div>
                        <p className="text-xs sm:text-sm font-bold text-[#17324d] truncate">
                          {ev.title}
                        </p>
                        <p className="mt-0.5 flex items-center gap-1 text-[11px] text-[#657384] truncate">
                          <MapPin className="size-3 shrink-0 text-[#f4a340]" />
                          <span>{ev.venue}</span>
                        </p>
                      </div>

                      <div className="flex sm:flex-col items-center sm:items-end justify-between gap-1.5 shrink-0">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${ev.statusClass}`}
                        >
                          <span className={`size-1.5 rounded-full ${ev.dotClass}`} />
                          {ev.status}
                        </span>
                        <div className="flex items-center gap-2.5 text-[10px] font-semibold text-[#788898]">
                          <span className="inline-flex items-center gap-0.5">
                            <Eye className="size-3 text-[#8b98a6]" /> {ev.views}
                          </span>
                          <span className="inline-flex items-center gap-0.5">
                            <Heart className="size-3 text-rose-500" /> {ev.interested}
                          </span>
                          <span className="inline-flex items-center gap-0.5">
                            <Share2 className="size-3 text-[#2f6f96]" /> {ev.shares}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Right: Detailed Platform Guarantees */}
            <div className="lg:col-span-5 space-y-4">
              <div>
                <p className="text-[11px] font-bold tracking-[1.4px] text-[#2f6f96] uppercase">
                  DESIGNED FOR REAL LOCAL DISCOVERY
                </p>
                <h2 className="mt-1 text-xl sm:text-2xl font-bold text-[#17324d] tracking-tight">
                  Clean maps, accurate status, and transparent community engagement.
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3">
                <div className="flex items-start gap-3 rounded-xl border border-[#e5ecf2] bg-[#f8fafc] p-3.5">
                  <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-[#e8f2f8] text-[#2f6f96]">
                    <MapPin className="size-4" />
                  </span>
                  <div>
                    <h3 className="text-xs font-bold text-[#17324d]">
                      {freeRadiusLabel} Free Radar · {proRadiusLabel} Pro Area Explorer
                    </h3>
                    <p className="mt-0.5 text-[11px] text-[#657384] leading-snug">
                      Always see your own hosted events on any plan, and upgrade to Pro to search or pin any spot directly on the map.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3 rounded-xl border border-[#e5ecf2] bg-[#f8fafc] p-3.5">
                  <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-emerald-50 text-emerald-700">
                    <CalendarClock className="size-4" />
                  </span>
                  <div>
                    <h3 className="text-xs font-bold text-[#17324d]">
                      Always Fresh - Auto-Clears After {config.ended_event_grace_hours} Hours
                    </h3>
                    <p className="mt-0.5 text-[11px] text-[#657384] leading-snug">
                      Past events automatically fade off your nearby list {config.ended_event_grace_hours} hours after ending so your feed stays relevant.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3 rounded-xl border border-[#e5ecf2] bg-[#f8fafc] p-3.5">
                  <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-[#eef2f6] text-[#17324d]">
                    <ShieldCheck className="size-4" />
                  </span>
                  <div>
                    <h3 className="text-xs font-bold text-[#17324d]">
                      Spam-Protected Pins ({config.max_events_in_area_cluster} Max / {config.area_cluster_diameter_meters}m)
                    </h3>
                    <p className="mt-0.5 text-[11px] text-[#657384] leading-snug">
                      Strict spatial limits and unique per-user view, share, and interest counts keep listings authentic.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. HOW IT WORKS */}
      <section
        id="how-it-works"
        className="border-t border-[#dce3ea] bg-[#f6f8fb] py-12 sm:py-14"
      >
        <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-8">
            <p className="text-[11px] font-bold tracking-[1.4px] text-[#2f6f96] uppercase">
              HOW ATTENDMYEVENT WORKS
            </p>
            <h2 className="mt-1.5 text-2xl sm:text-3xl font-bold text-[#17324d] tracking-tight">
              From discovering a meetup to filling seats - in three effortless steps.
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {[
              {
                step: "01",
                icon: Compass,
                title: "Open Your Live Event Radar",
                body: "Sign in to see color-coded category markers around your location. Tap any pin or sidebar card to inspect full details, directions, views, and live interest counts.",
              },
              {
                step: "02",
                icon: MapPin,
                title: "Host in Under 60 Seconds",
                body: "Search your venue with autocomplete or drop an exact pin on the map, upload a cover banner, add links or contact details, and publish immediately.",
              },
              {
                step: "03",
                icon: Share2,
                title: "Share Designed Invite Cards",
                body: "Every hosted event comes with a predesigned invitation card ready for WhatsApp messages, Instagram DMs, and 9:16 Instagram Stories - with live share tracking.",
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.step}
                  className="relative rounded-2xl border border-[#dce3ea] bg-white p-6 hover:border-[#a9c6d7] transition-all shadow-2xs"
                >
                  <div className="flex items-center justify-between mb-4">
                    <span className="grid size-11 place-items-center rounded-xl bg-[#e8f2f8] text-[#2f6f96]">
                      <Icon className="size-5" />
                    </span>
                    <span className="text-xs font-extrabold tracking-widest text-[#cbd5e1]">
                      STEP {item.step}
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-[#17324d] mb-2">{item.title}</h3>
                  <p className="text-xs sm:text-sm text-[#657384] leading-relaxed">{item.body}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 5. CATEGORIES */}
      <section
        id="categories"
        className="border-t border-[#dce3ea] bg-white py-12 sm:py-14"
      >
        <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <p className="text-[11px] font-bold tracking-[1.4px] text-[#2f6f96] uppercase">
                BUILT FOR EVERY GATHERING
              </p>
              <h2 className="mt-1 text-2xl sm:text-3xl font-bold text-[#17324d] tracking-tight">
                Whatever brings people together, it belongs on the map.
              </h2>
            </div>
            <a
              href="#auth-section"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#2f6f96] hover:underline shrink-0"
            >
              Sign in to explore live map →
            </a>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {CATEGORY_SHOWCASE.map((cat) => {
              const Icon = cat.icon;
              return (
                <div
                  key={cat.name}
                  className="flex items-start gap-3.5 rounded-xl border border-[#e5ecf2] bg-[#f8fafc] p-4 hover:border-[#2f6f96]/50 hover:bg-white transition-all"
                >
                  <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[#e8f2f8] text-[#2f6f96]">
                    <Icon className="size-4" />
                  </span>
                  <div>
                    <h3 className="text-xs sm:text-sm font-bold text-[#17324d]">{cat.name}</h3>
                    <p className="mt-0.5 text-[11px] text-[#657384] leading-snug">{cat.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 6. SUBSCRIPTION PREVIEW */}
      <section
        id="plans-preview"
        className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-8 py-12 sm:py-14"
      >
        <div className="rounded-2xl bg-[#17324d] p-7 sm:p-10 text-white shadow-lg">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-6 space-y-3">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#f4a340]/20 border border-[#f4a340]/40 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#ffc46f]">
                <Crown className="size-3.5" /> Limited Launch Offer
              </span>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
                Start Free, or unlock Pro {proRadiusLabel} Radar for ₹{config.pro_offer_price_inr} today.
              </h2>
              <p className="text-xs sm:text-sm text-[#cbd8e6] leading-relaxed">
                Every member starts with a {freeRadiusLabel} live discovery radius for free
                (plus full access to your own hosted events). Upgrade to Pro anytime to expand
                your radar to {proRadiusLabel}, pin or search any area on the map, and host
                unlimited events - free during our launch offer!
              </p>
            </div>

            <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="rounded-xl border border-white/15 bg-white/6 p-5">
                <p className="text-xs font-bold uppercase tracking-wider text-[#bfd0e0]">Free</p>
                <p className="mt-2 text-2xl font-extrabold text-white">
                  ₹0<span className="text-xs font-medium text-[#bfd0e0]"> / month</span>
                </p>
                <ul className="mt-3 space-y-2 text-xs text-[#d6e2ed]">
                  <li className="flex items-center gap-2">
                    <Check className="size-3.5 text-emerald-400 shrink-0" /> {freeRadiusLabel} live nearby radar
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="size-3.5 text-emerald-400 shrink-0" /> Up to {config.free_tier_max_active_events} active hosted events
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="size-3.5 text-emerald-400 shrink-0" /> WhatsApp & Card sharing
                  </li>
                </ul>
              </div>

              <div className="rounded-xl border-2 border-[#f4a340] bg-white text-[#17324d] p-5 shadow-md">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold uppercase tracking-wider text-[#2f6f96]">Pro</p>
                  <span className="rounded-full bg-[#fff3df] px-2 py-0.5 text-[10px] font-bold text-[#b66a0b]">
                    100% OFF
                  </span>
                </div>
                <div className="mt-2 flex items-baseline gap-2">
                  <span className="text-sm font-semibold text-[#8b98a6] line-through decoration-[#c43d4b] decoration-2">
                    ₹{config.pro_original_price_inr}/mo
                  </span>
                  <span className="text-2xl font-extrabold text-[#17324d]">
                    ₹{config.pro_offer_price_inr}
                    <span className="text-xs font-medium text-[#657384]"> / month</span>
                  </span>
                </div>
                <ul className="mt-3 space-y-2 text-xs text-[#3e5368]">
                  <li className="flex items-center gap-2">
                    <Check className="size-3.5 text-emerald-600 shrink-0" /> {proRadiusLabel} radius + search or pin any area
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="size-3.5 text-emerald-600 shrink-0" /> Unlimited hosted events + Pro pin
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="size-3.5 text-emerald-600 shrink-0" /> Full analytics & Story cards
                  </li>
                </ul>
                <a
                  href="#auth-section"
                  className="mt-4 block w-full rounded-lg bg-[#2f6f96] py-2 text-center text-xs font-bold text-white hover:bg-[#24577a] transition-colors"
                >
                  Sign Up & Claim ₹{config.pro_offer_price_inr} Pro
                </a>
              </div>
            </div>
          </div>
        </div>

        {/* Public Platform Disclaimer Banner */}
        <div
          role="note"
          className="mt-6 flex items-start gap-3 rounded-2xl border border-amber-300/80 bg-amber-50 px-5 py-4 text-xs leading-relaxed text-amber-950"
        >
          <AlertTriangle className="size-4 shrink-0 text-amber-600 mt-0.5" />
          <p>
            <strong>Platform Notice:</strong> AttendMyEvent is purely a medium for connecting
            people with local events and communities. Any event cancellation, entry fee,
            payment, or refund is directly between attendees and the event host - please
            coordinate directly with the host for all payment or refund inquiries.
          </p>
        </div>
      </section>
    </div>
  );
}
