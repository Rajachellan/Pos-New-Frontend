"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  FiArrowRight,
  FiCheck,
  FiStar,
  FiX,
  FiChevronLeft,
  FiChevronRight,
  FiMaximize2,
  FiMapPin,
} from "react-icons/fi";
import {
  MdOutlineKingBed,
  MdOutlinePool,
  MdOutlineRestaurantMenu,
  MdOutlineApartment,
} from "react-icons/md";

/* ========================================================================= */
/* DATA FOR EXTRA SECTION 1: HOSPITALITY FORMATS SHOWCASE                    */
/* ========================================================================= */
const hospitalityFormats = [
  {
    id: "boutique",
    index: "01",
    label: "Boutique Hotels",
    tagline: "Curated Urban Stays",
    title: "Signature Service for Design-Forward Boutique Hotels",
    description:
      "Deliver effortless arrivals, bespoke guest preferences, and instant housekeeping coordination without overwhelming lean front-desk teams.",
    image: "/images/showcase-boutique.jpg",
    metric: "42% Faster Check-In",
    secondaryMetric: "Zero Double Bookings",
    highlights: [
      "Digital registration cards & instant room assignment",
      "Guest preference profiles & VIP arrival alerts",
      "Real-time housekeeping mobile status sync",
      "Automated GST invoices & corporate folio billing",
    ],
    icon: <MdOutlineKingBed size={20} aria-hidden="true" />,
  },
  {
    id: "resorts",
    index: "02",
    label: "Luxury Resorts",
    tagline: "Villas, Pools & Wellness",
    title: "Unified Control Across Villas, Spa & Poolside Dining",
    description:
      "Connect sprawling resort estates into one live ledger—allowing guests to charge poolside cocktails, spa rituals, and excursions directly to their villa folio.",
    image: "/images/showcase-resort.jpg",
    metric: "3.2x Faster Folio Settlement",
    secondaryMetric: "All Outlets Unified",
    highlights: [
      "Multi-outlet room-charge posting from pool, bar & spa",
      "Villa & suite category inventory with seasonal rates",
      "Package & activity itinerary bundling",
      "Dedicated concierge & guest request tracking",
    ],
    icon: <MdOutlinePool size={20} aria-hidden="true" />,
  },
  {
    id: "dining",
    index: "03",
    label: "Fine Dining & Bars",
    tagline: "Table Service & Kitchen KDS",
    title: "Synchronized Dining Rooms, Lounges & Culinary Passes",
    description:
      "Keep every course timed to perfection with visual floor plans, instant KOT dispatch to kitchen displays, and split-table checkout.",
    image: "/images/showcase-dining.jpg",
    metric: "+28% Table Turnover",
    secondaryMetric: "Live KDS Routing",
    highlights: [
      "Interactive table maps for dining room, bar & terrace",
      "Instant kitchen display routing with prep timers",
      "Split bills, happy-hour rules & digital menus",
      "Direct posting to hotel guest room folios",
    ],
    icon: <MdOutlineRestaurantMenu size={20} aria-hidden="true" />,
  },
  {
    id: "chains",
    index: "04",
    label: "Multi-Branch Chains",
    tagline: "Enterprise Hospitality Groups",
    title: "Centralized Visibility Across Every Property & City",
    description:
      "Monitor live occupancy, RevPAR, restaurant revenue, and staff shifts across your entire portfolio from a single executive command center.",
    image: "/images/login-hotel.jpg",
    metric: "100% Portfolio Sync",
    secondaryMetric: "Role-Based Controls",
    highlights: [
      "Cross-property analytics & consolidated revenue reports",
      "Centralized menu, rate plan & tax configuration",
      "Branch-level permissions & audit trails",
      "Unified guest loyalty history across all locations",
    ],
    icon: <MdOutlineApartment size={20} aria-hidden="true" />,
  },
];

/* ========================================================================= */
/* DATA FOR EXTRA SECTION 2: 3-STEP OPERATIONAL WORKFLOW                     */
/* ========================================================================= */
const workflowSteps = [
  {
    step: "01",
    phase: "Day 1 Onboarding",
    title: "Configure Rooms, Rates & Menus",
    description:
      "Import your room categories, floor plans, seasonal rate plans, and restaurant menus in minutes with guided templates tailored to hospitality.",
    image: "/images/workflow-concierge.jpg",
    alt: "Luxury marble hotel concierge desk with POS terminal and leather key-card folio",
    points: [
      "Custom room tiers & dynamic pricing",
      "Digital restaurant & room-service menus",
      "Staff roles & branch permissions",
    ],
  },
  {
    step: "02",
    phase: "Live Floor Operations",
    title: "Unify Front Desk, POS & Kitchen",
    description:
      "Every reservation, housekeeping update, table order, and kitchen ticket flows in real time—eliminating manual handoffs and billing errors.",
    image: "/images/workflow-kitchen.jpg",
    alt: "Upscale hotel chef kitchen pass with brass heat lamps and plated gourmet dishes",
    points: [
      "One-click check-in & live room status",
      "Instant POS-to-kitchen display sync",
      "Automatic dining-to-room folio posting",
    ],
  },
  {
    step: "03",
    phase: "Growth & Intelligence",
    title: "Track Revenue & Scale Effortlessly",
    description:
      "Review real-time occupancy, RevPAR, food cost trends, and multi-branch GST settlements from anywhere on desktop or tablet.",
    image: "/images/feature-analytics.jpg",
    alt: "Executive hospitality office desk with brass lamp and analytics dashboard",
    points: [
      "Live occupancy & RevPAR dashboards",
      "Automated night audits & GST reports",
      "Expand new branches in one click",
    ],
  },
];

/* ========================================================================= */
/* DATA FOR EXTRA SECTION 3: HOTELIER STORIES & VISUAL GALLERY               */
/* ========================================================================= */
const hotelierStories = [
  {
    property: "The Palmstone Sanctuary",
    location: "Goa · 86 Villas & Suites",
    metric: "-40% Check-In Time",
    quote:
      "RazeHost brought our front desk, poolside bar, and fine-dining kitchen onto one screen. Guests notice how effortless every stay feels.",
    author: "Ananya Deshmukh",
    role: "General Manager",
    image: "/images/showcase-resort.jpg",
    avatar:
      "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=160&q=80",
  },
  {
    property: "Atelier Crest Boutique",
    location: "Bengaluru · 54 Design Rooms",
    metric: "+28% F&B Revenue",
    quote:
      "Room-service orders flow straight from tablets to our culinary pass and post directly to the guest folio. Zero missed KOTs since day one.",
    author: "Vikramaditya Rao",
    role: "Director of Operations",
    image: "/images/showcase-boutique.jpg",
    avatar:
      "https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&w=160&q=80",
  },
  {
    property: "Verve Skyline Hotels",
    location: "Mumbai & Pune · 4 Branches",
    metric: "4 Branches Unified",
    quote:
      "I used to wait until Monday for consolidated revenue reports. Now I monitor live occupancy and kitchen performance across all four hotels in seconds.",
    author: "Meera Nair",
    role: "Managing Partner",
    image: "/images/gallery-rooftop.jpg",
    avatar:
      "https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&w=160&q=80",
  },
];

const curatedGallery = [
  {
    src: "/images/gallery-rooftop.jpg",
    title: "Skyline Rooftop Terrace & Firepit Lounge",
    category: "Evening Hospitality",
    location: "Rooftop Bar & Events",
    span: "md:col-span-2 md:row-span-2",
    heightClass: "h-[300px] sm:h-[360px] md:h-full md:min-h-[460px]",
  },
  {
    src: "/images/gallery-spa.jpg",
    title: "Thermal Slate Pool & Wellness Sanctuary",
    category: "Wellness & Spa",
    location: "Indoor Thermal Wing",
    span: "md:col-span-1",
    heightClass: "h-[240px] md:h-[220px]",
  },
  {
    src: "/images/showcase-suite.jpg",
    title: "Signature Fluted-Walnut Master Suite",
    category: "Luxury Suites",
    location: "Executive Floor",
    span: "md:col-span-1",
    heightClass: "h-[240px] md:h-[220px]",
  },
  {
    src: "/images/showcase-dining.jpg",
    title: "Amber Brass Fine-Dining & Cocktail Bar",
    category: "Culinary & POS",
    location: "Main Dining Room",
    span: "md:col-span-1",
    heightClass: "h-[240px] md:h-[220px]",
  },
  {
    src: "/images/login-hotel.jpg",
    title: "Travertine Archway Grand Salon",
    category: "Architectural Lobby",
    location: "Arrival Lounge",
    span: "md:col-span-1",
    heightClass: "h-[240px] md:h-[220px]",
  },
];

/* ========================================================================= */
/* EXTRA SECTION 1: HOSPITALITY FORMATS SHOWCASE (BG-WHITE)                  */
/* ========================================================================= */
export function HospitalityShowcaseSection() {
  const [activeId, setActiveId] = useState<string>(hospitalityFormats[0].id);
  const activeFormat =
    hospitalityFormats.find((item) => item.id === activeId) ?? hospitalityFormats[0];

  return (
    <section
      id="hospitality-showcase"
      className="py-16 lg:py-28 bg-white relative overflow-hidden"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header Row */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-12">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2.5 text-sm font-bold uppercase tracking-[0.18em] text-[#B98A3E] mb-4">
              <span className="h-px w-8 bg-[#B98A3E]" aria-hidden="true" />
              <span>✦ BUILT FOR EVERY STAY</span>
            </div>
            <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-[#151B2E] leading-[1.12]">
              Tailored for Every{" "}
              <span className="text-[#D71F2B]">Hospitality Format</span>
            </h2>
          </div>

          <p className="text-base sm:text-lg text-[#3A435C] max-w-md leading-relaxed">
            Whether you operate an intimate boutique retreat, a coastal villa resort, or a multi-city hospitality group, RazeHost adapts to your floor.
          </p>
        </div>

        {/* Interactive Format Tabs */}
        <div
          className="flex flex-wrap items-center gap-3 mb-10"
          role="tablist"
          aria-label="Hospitality property formats"
        >
          {hospitalityFormats.map((format) => {
            const isActive = format.id === activeFormat.id;
            return (
              <button
                key={format.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveId(format.id)}
                className={`inline-flex items-center gap-2.5 px-5 py-3 rounded-lg text-sm sm:text-[15px] font-bold transition-all duration-200 cursor-pointer border ${
                  isActive
                    ? "bg-[#151B2E] text-white border-[#151B2E] shadow-lg shadow-[#151B2E]/15"
                    : "bg-[#F3F5F8] text-[#151B2E] border-[#151B2E]/10 hover:border-[#D71F2B]/40 hover:bg-white"
                }`}
              >
                <span className={isActive ? "text-[#E6C280]" : "text-[#D71F2B]"}>
                  {format.icon}
                </span>
                <span>{format.label}</span>
              </button>
            );
          })}
        </div>

        {/* Featured Spotlight Editorial Card */}
        <div className="rounded-2xl bg-[#F3F5F8] border border-[#151B2E]/10 overflow-hidden shadow-xl shadow-[#151B2E]/8 mb-8">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeFormat.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
              className="grid grid-cols-1 lg:grid-cols-12 items-stretch"
            >
              {/* Left Large Photo */}
              <div className="lg:col-span-7 relative min-h-[320px] sm:min-h-[420px] overflow-hidden bg-[#151B2E]">
                <img
                  src={activeFormat.image}
                  alt={activeFormat.title}
                  className="absolute inset-0 w-full h-full object-cover object-center transition-transform duration-700 hover:scale-[1.03]"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-[#151B2E]/80 via-[#151B2E]/20 to-transparent"
                />

                {/* Top-left Property Tag */}
                <div className="absolute top-5 left-5 inline-flex items-center gap-2 px-3.5 py-1.5 rounded-md bg-[#151B2E]/80 backdrop-blur-md border border-[#B98A3E]/45 text-xs font-bold uppercase tracking-[0.18em] text-[#E6C280]">
                  <span>{activeFormat.index}</span>
                  <span aria-hidden="true">·</span>
                  <span>{activeFormat.tagline}</span>
                </div>

                {/* Bottom Key-Card Metric Chips */}
                <div className="absolute bottom-5 left-5 right-5 flex flex-wrap items-center gap-3">
                  <div className="p-[1px] bg-[#B98A3E]/70 keycard-shape-sm">
                    <div className="keycard-shape-sm bg-white px-4 py-2.5 flex items-center gap-2.5">
                      <span className="w-2 h-2 rounded-full bg-[#D71F2B]" aria-hidden="true" />
                      <span className="font-display text-sm font-bold text-[#151B2E]">
                        {activeFormat.metric}
                      </span>
                    </div>
                  </div>
                  <div className="px-4 py-2.5 rounded-lg bg-[#151B2E]/75 backdrop-blur-md border border-white/20 text-sm font-semibold text-white">
                    {activeFormat.secondaryMetric}
                  </div>
                </div>
              </div>

              {/* Right Details */}
              <div className="lg:col-span-5 p-7 sm:p-10 flex flex-col justify-between bg-white">
                <div>
                  <span className="text-xs font-extrabold uppercase tracking-[0.2em] text-[#B98A3E]">
                    {activeFormat.label}
                  </span>
                  <h3 className="font-display text-2xl sm:text-3xl font-bold text-[#151B2E] leading-snug mt-2">
                    {activeFormat.title}
                  </h3>
                  <p className="text-base text-[#3A435C] mt-3.5 leading-relaxed">
                    {activeFormat.description}
                  </p>

                  <ul className="mt-6 space-y-3 pt-5 border-t border-[#151B2E]/10">
                    {activeFormat.highlights.map((point) => (
                      <li
                        key={point}
                        className="flex items-start gap-3 text-[15px] font-semibold text-[#151B2E]"
                      >
                        <span className="w-5 h-5 rounded-full bg-[#D71F2B]/12 text-[#D71F2B] flex items-center justify-center shrink-0 mt-0.5">
                          <FiCheck size={13} aria-hidden="true" />
                        </span>
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="pt-7 mt-6 border-t border-[#151B2E]/10 flex flex-wrap items-center justify-between gap-4">
                  <Link
                    href="/user/login"
                    className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-lg bg-[#D71F2B] hover:bg-[#B81722] text-white text-sm sm:text-base font-bold transition-colors shadow-md shadow-[#D71F2B]/20"
                  >
                    <span>Launch for {activeFormat.label}</span>
                    <FiArrowRight size={17} aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>

        {/* 4-Card Visual Thumbnail Strip Showing All Four Environments */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {hospitalityFormats.map((format) => {
            const isActive = format.id === activeFormat.id;
            return (
              <button
                key={format.id}
                type="button"
                onClick={() => setActiveId(format.id)}
                className={`group text-left rounded-xl overflow-hidden border transition-all duration-300 cursor-pointer flex flex-col bg-white ${
                  isActive
                    ? "border-[#D71F2B] ring-2 ring-[#D71F2B]/20 shadow-lg shadow-[#151B2E]/10 -translate-y-0.5"
                    : "border-[#151B2E]/12 hover:border-[#B98A3E]/60 hover:shadow-md"
                }`}
              >
                <div className="relative h-40 w-full overflow-hidden bg-[#151B2E]">
                  <img
                    src={format.image}
                    alt={format.label}
                    className="w-full h-full object-cover object-center transition-transform duration-500 group-hover:scale-105"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-[#151B2E]/75 via-[#151B2E]/15 to-transparent"
                  />
                  <span className="absolute top-3 left-3 text-[11px] font-extrabold tracking-[0.18em] px-2.5 py-1 rounded bg-[#151B2E]/75 text-[#E6C280] backdrop-blur-sm border border-[#B98A3E]/35">
                    {format.index}
                  </span>
                  <span className="absolute bottom-3 left-3 right-3 font-display text-base font-bold text-white leading-snug">
                    {format.label}
                  </span>
                </div>
                <div className="p-4 flex items-center justify-between gap-2 bg-white">
                  <span className="text-xs font-semibold text-[#3A435C] truncate">
                    {format.metric}
                  </span>
                  <FiArrowRight
                    size={15}
                    aria-hidden="true"
                    className={`shrink-0 transition-transform duration-200 ${
                      isActive
                        ? "text-[#D71F2B] translate-x-0.5"
                        : "text-[#3A435C] group-hover:text-[#D71F2B] group-hover:translate-x-0.5"
                    }`}
                  />
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/* ========================================================================= */
/* EXTRA SECTION 2: VISUAL 3-STEP WORKFLOW (BG-[#151B2E] DARK INK)           */
/* ========================================================================= */
export function SeamlessWorkflowSection() {
  return (
    <section
      id="how-it-works"
      className="py-16 lg:py-28 bg-[#151B2E] text-white relative overflow-hidden border-y border-[#B98A3E]/25"
    >
      {/* Subtle Architectural Brass Glow Accents */}
      {/* <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 right-0 w-[460px] h-[460px] rounded-full bg-[#B98A3E]/10 blur-3xl"
      /> */}
      {/* <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-28 -left-20 w-[420px] h-[420px] rounded-full bg-[#D71F2B]/12 blur-3xl"
      /> */}

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Centered Header */}
        <div className="text-center max-w-3xl mx-auto mb-16">
          <div className="inline-flex items-center gap-2.5 text-sm font-bold uppercase tracking-[0.18em] text-[#E6C280] mb-4">
            <span className="h-px w-8 bg-[#B98A3E]" aria-hidden="true" />
            <span>✦ HOW RAZEHOST WORKS</span>
            <span className="h-px w-8 bg-[#B98A3E]" aria-hidden="true" />
          </div>

          <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-white leading-[1.12]">
            From Setup to Five-Star Service in{" "}
            <span className="text-[#E6C280]">Three Effortless Steps</span>
          </h2>

          <p className="text-base sm:text-lg text-white/80 mt-4 leading-relaxed">
            Go live faster without disrupting your guests. RazeHost connects reception, dining, housekeeping, and management right out of the box.
          </p>
        </div>

        {/* 3 Step Visual Editorial Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-7 relative">
          {/* Desktop subtle brass connecting line */}
          <div
            aria-hidden="true"
            className="hidden lg:block absolute top-[210px] left-[16%] right-[16%] h-px bg-gradient-to-r from-[#B98A3E]/20 via-[#B98A3E]/60 to-[#B98A3E]/20 pointer-events-none"
          />

          {workflowSteps.map((item, idx) => (
            <motion.div
              key={item.step}
              initial={{ y: 20 }}
              whileInView={{ y: 0 }}
              viewport={{ once: true, amount: "some" }}
              transition={{ duration: 0.5, delay: idx * 0.1, ease: [0.22, 1, 0.36, 1] }}
              className="group relative flex flex-col"
            >
              <div className="p-[1px] bg-gradient-to-b from-[#B98A3E]/55 via-white/15 to-white/10 keycard-shape flex-1 flex flex-col">
                <div className="keycard-shape bg-[#1D253E] flex-1 flex flex-col overflow-hidden">
                  {/* Framed Luxury Photograph */}
                  <div className="relative h-56 sm:h-60 w-full overflow-hidden bg-[#111626]">
                    <img
                      src={item.image}
                      alt={item.alt}
                      className="w-full h-full object-cover object-center transition-transform duration-700 ease-out group-hover:scale-105"
                    />
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 bg-gradient-to-t from-[#1D253E] via-[#1D253E]/30 to-transparent"
                    />

                    {/* Step Number Badge */}
                    <div className="absolute top-4 left-4 flex items-center gap-2.5">
                      <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-[#D71F2B] text-white font-display text-base font-bold shadow-lg shadow-black/35">
                        {item.step}
                      </span>
                      <span className="px-3 py-1 rounded-md bg-[#151B2E]/80 backdrop-blur-md border border-[#B98A3E]/40 text-xs font-bold uppercase tracking-[0.16em] text-[#E6C280]">
                        {item.phase}
                      </span>
                    </div>
                  </div>

                  {/* Card Body */}
                  <div className="p-7 flex-1 flex flex-col justify-between">
                    <div>
                      <h3 className="font-display text-2xl font-bold text-white leading-snug">
                        {item.title}
                      </h3>
                      <p className="mt-3 text-base text-white/80 leading-relaxed">
                        {item.description}
                      </p>
                    </div>

                    <ul className="mt-6 pt-5 border-t border-white/12 space-y-2.5">
                      {item.points.map((point) => (
                        <li
                          key={point}
                          className="flex items-center gap-3 text-sm sm:text-[15px] font-semibold text-white/95"
                        >
                          <span className="w-5 h-5 rounded-full bg-[#B98A3E]/20 border border-[#B98A3E]/55 text-[#E6C280] flex items-center justify-center shrink-0">
                            <FiCheck size={12} aria-hidden="true" />
                          </span>
                          <span>{point}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            </motion.div>
          ))}
        </div>

        {/* Bottom Inline Bar CTA */}
        <div className="mt-12 rounded-2xl bg-white/6 border border-white/12 px-6 py-6 sm:px-8 flex flex-col md:flex-row items-center justify-between gap-5">
          <div className="text-center md:text-left">
            <p className="font-display text-xl font-bold text-white">
              Ready to see RazeHost live with your property setup?
            </p>
            <p className="text-sm sm:text-base text-white/75 mt-1">
              Get a guided walkthrough of front desk, POS, KDS, and multi-branch billing in 15 minutes.
            </p>
          </div>
          <Link
            href="/user/login"
            className="focus-on-dark shrink-0 inline-flex items-center gap-2.5 px-7 py-3.5 rounded-lg bg-[#D71F2B] hover:bg-[#B81722] text-white text-base font-bold transition-colors shadow-lg shadow-black/30"
          >
            <span>Book Guided Demo</span>
            <FiArrowRight size={18} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}

/* ========================================================================= */
/* EXTRA SECTION 3: HOTELIER STORIES & CURATED SPACES GALLERY (BG-WHITE)     */
/* ========================================================================= */
export function HotelierGallerySection() {
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const closeLightbox = useCallback(() => setLightboxIndex(null), []);
  const nextPhoto = useCallback(() => {
    setLightboxIndex((prev) =>
      prev === null ? null : (prev + 1) % curatedGallery.length
    );
  }, []);
  const prevPhoto = useCallback(() => {
    setLightboxIndex((prev) =>
      prev === null
        ? null
        : (prev - 1 + curatedGallery.length) % curatedGallery.length
    );
  }, []);

  useEffect(() => {
    if (lightboxIndex === null) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeLightbox();
      if (e.key === "ArrowRight") nextPhoto();
      if (e.key === "ArrowLeft") prevPhoto();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [lightboxIndex, closeLightbox, nextPhoto, prevPhoto]);

  return (
    <>
    
    </>
    // <section id="gallery" className="py-16 lg:py-28 bg-white">
    //   <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
    //     {/* Part 1: Hotelier Stories Header */}
    //     <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-14">
    //       <div className="max-w-2xl">
    //         <div className="inline-flex items-center gap-2.5 text-sm font-bold uppercase tracking-[0.18em] text-[#B98A3E] mb-4">
    //           <span className="h-px w-8 bg-[#B98A3E]" aria-hidden="true" />
    //           <span>✦ HOTELIER STORIES &amp; GALLERY</span>
    //         </div>
    //         <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-[#151B2E] leading-[1.12]">
    //           Loved by Hospitality Leaders{" "}
    //           <span className="text-[#D71F2B]">Across India</span>
    //         </h2>
    //       </div>

    //       <p className="text-base sm:text-lg text-[#3A435C] max-w-md leading-relaxed">
    //         Discover how luxury resorts, boutique properties, and culinary destinations elevate guest satisfaction with RazeHost.
    //       </p>
    //     </div>

    //     {/* 3 Visual Hotelier Testimonial Cards with Property Header Photos */}
    //     <div className="grid grid-cols-1 lg:grid-cols-3 gap-7 mb-20">
    //       {hotelierStories.map((story, idx) => (
    //         <motion.article
    //           key={story.property}
    //           initial={{ y: 18 }}
    //           whileInView={{ y: 0 }}
    //           viewport={{ once: true, amount: "some" }}
    //           transition={{ duration: 0.45, delay: idx * 0.08 }}
    //           className="group rounded-2xl bg-[#F3F5F8] border border-[#151B2E]/10 overflow-hidden flex flex-col hover:bg-white hover:shadow-2xl hover:shadow-[#151B2E]/10 hover:border-[#B98A3E]/50 transition-all duration-300"
    //         >
    //           {/* Property Photo Banner */}
    //           <div className="relative h-48 w-full overflow-hidden bg-[#151B2E]">
    //             <img
    //               src={story.image}
    //               alt={story.property}
    //               className="w-full h-full object-cover object-center transition-transform duration-700 group-hover:scale-105"
    //             />
    //             <div
    //               aria-hidden="true"
    //               className="absolute inset-0 bg-gradient-to-t from-[#151B2E]/85 via-[#151B2E]/25 to-transparent"
    //             />

    //             {/* Key-Card Metric Tag */}
    //             <div className="absolute top-4 right-4 p-[1px] bg-[#B98A3E]/70 keycard-shape-sm">
    //               <div className="keycard-shape-sm bg-[#3B0D16] text-[#E6C280] px-3 py-1.5 text-xs font-extrabold tracking-wide">
    //                 {story.metric}
    //               </div>
    //             </div>

    //             <div className="absolute bottom-3.5 left-4 right-4">
    //               <p className="font-display text-lg font-bold text-white leading-tight">
    //                 {story.property}
    //               </p>
    //               <p className="text-xs font-semibold text-white/80 mt-0.5 flex items-center gap-1.5">
    //                 <FiMapPin size={12} className="text-[#E6C280]" aria-hidden="true" />
    //                 <span>{story.location}</span>
    //               </p>
    //             </div>
    //           </div>

    //           {/* Quote & Author */}
    //           <div className="p-6 sm:p-7 flex-1 flex flex-col justify-between">
    //             <div>
    //               <div
    //                 className="flex items-center gap-1 text-[#B98A3E] mb-3.5"
    //                 aria-label="5 out of 5 stars"
    //               >
    //                 {[...Array(5)].map((_, starIdx) => (
    //                   <FiStar
    //                     key={starIdx}
    //                     size={15}
    //                     className="fill-[#B98A3E]"
    //                     aria-hidden="true"
    //                   />
    //                 ))}
    //               </div>
    //               <p className="text-base text-[#151B2E] font-medium leading-relaxed italic">
    //                 &ldquo;{story.quote}&rdquo;
    //               </p>
    //             </div>

    //             <div className="mt-6 pt-4 border-t border-[#151B2E]/10 flex items-center gap-3.5">
    //               <img
    //                 src={story.avatar}
    //                 alt={story.author}
    //                 className="w-11 h-11 rounded-full object-cover border-2 border-[#B98A3E]/55 shrink-0"
    //               />
    //               <div>
    //                 <p className="font-display text-base font-bold text-[#151B2E] leading-tight">
    //                   {story.author}
    //                 </p>
    //                 <p className="text-sm text-[#3A435C]">{story.role}</p>
    //               </div>
    //             </div>
    //           </div>
    //         </motion.article>
    //       ))}
    //     </div>

    //     {/* Part 2: Curated Spaces Visual Gallery Mosaic */}
    //     <div>
    //       <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
    //         <div>
    //           <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-[#B98A3E] mb-2">
    //             INSIDE PROPERTIES POWERED BY RAZEHOST
    //           </p>
    //           <h3 className="font-display text-2xl sm:text-3xl font-bold text-[#151B2E]">
    //             A Glimpse Into Five-Star Hospitality Spaces
    //           </h3>
    //         </div>
    //         <p className="text-sm font-semibold text-[#3A435C]">
    //           Click any space to inspect full-screen photography
    //         </p>
    //       </div>

    //       <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
    //         {curatedGallery.map((photo, idx) => (
    //           <motion.button
    //             key={photo.title}
    //             type="button"
    //             onClick={() => setLightboxIndex(idx)}
    //             initial={{ opacity: 0.92, scale: 0.98 }}
    //             whileInView={{ opacity: 1, scale: 1 }}
    //             viewport={{ once: true, amount: "some" }}
    //             transition={{ duration: 0.4, delay: idx * 0.05 }}
    //             className={`group relative rounded-2xl overflow-hidden bg-[#151B2E] text-left cursor-pointer shadow-md hover:shadow-2xl hover:shadow-[#151B2E]/20 transition-all duration-300 ${photo.span} ${photo.heightClass}`}
    //             aria-label={`View ${photo.title} full screen`}
    //           >
    //             <img
    //               src={photo.src}
    //               alt={photo.title}
    //               className="w-full h-full object-cover object-center transition-transform duration-700 ease-out group-hover:scale-108"
    //             />
    //             <div
    //               aria-hidden="true"
    //               className="absolute inset-0 bg-gradient-to-t from-[#151B2E]/88 via-[#151B2E]/20 to-transparent opacity-90 group-hover:opacity-95 transition-opacity"
    //             />

    //             {/* Top-right Zoom Icon */}
    //             <span className="absolute top-3.5 right-3.5 w-9 h-9 rounded-full bg-[#151B2E]/65 border border-white/25 text-white backdrop-blur-md flex items-center justify-center opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-200">
    //               <FiMaximize2 size={15} aria-hidden="true" />
    //             </span>

    //             {/* Bottom Caption */}
    //             <div className="absolute bottom-4 left-4 right-4">
    //               <span className="inline-block text-[11px] font-extrabold uppercase tracking-[0.18em] text-[#E6C280] mb-1">
    //                 {photo.category}
    //               </span>
    //               <p className="font-display text-base sm:text-lg font-bold text-white leading-snug">
    //                 {photo.title}
    //               </p>
    //               <p className="text-xs text-white/75 mt-0.5">{photo.location}</p>
    //             </div>
    //           </motion.button>
    //         ))}
    //       </div>
    //     </div>
    //   </div>

    //   {/* Interactive Full-Screen Photo Lightbox Modal */}
    //   <AnimatePresence>
    //     {lightboxIndex !== null && (
    //       <motion.div
    //         initial={{ opacity: 0 }}
    //         animate={{ opacity: 1 }}
    //         exit={{ opacity: 0 }}
    //         transition={{ duration: 0.2 }}
    //         onClick={closeLightbox}
    //         className="fixed inset-0 z-[70] bg-[#151B2E]/92 backdrop-blur-md flex items-center justify-center p-4 sm:p-8"
    //         role="dialog"
    //         aria-modal="true"
    //         aria-label={curatedGallery[lightboxIndex].title}
    //       >
    //         <div
    //           onClick={(e) => e.stopPropagation()}
    //           className="relative max-w-5xl w-full rounded-2xl overflow-hidden bg-[#151B2E] border border-[#B98A3E]/40 shadow-2xl"
    //         >
    //           <button
    //             type="button"
    //             onClick={closeLightbox}
    //             aria-label="Close photo viewer"
    //             className="focus-on-dark absolute top-4 right-4 z-20 w-10 h-10 rounded-full bg-[#151B2E]/80 hover:bg-[#D71F2B] text-white border border-white/25 flex items-center justify-center transition-colors cursor-pointer"
    //           >
    //             <FiX size={20} />
    //           </button>

    //           <button
    //             type="button"
    //             onClick={prevPhoto}
    //             aria-label="Previous photo"
    //             className="focus-on-dark absolute left-4 top-1/2 -translate-y-1/2 z-20 w-11 h-11 rounded-full bg-[#151B2E]/75 hover:bg-white hover:text-[#151B2E] text-white border border-white/25 flex items-center justify-center transition-colors cursor-pointer"
    //           >
    //             <FiChevronLeft size={22} />
    //           </button>

    //           <button
    //             type="button"
    //             onClick={nextPhoto}
    //             aria-label="Next photo"
    //             className="focus-on-dark absolute right-4 top-1/2 -translate-y-1/2 z-20 w-11 h-11 rounded-full bg-[#151B2E]/75 hover:bg-white hover:text-[#151B2E] text-white border border-white/25 flex items-center justify-center transition-colors cursor-pointer"
    //           >
    //             <FiChevronRight size={22} />
    //           </button>

    //           <div className="relative bg-black max-h-[72vh] flex items-center justify-center">
    //             <img
    //               src={curatedGallery[lightboxIndex].src}
    //               alt={curatedGallery[lightboxIndex].title}
    //               className="w-full max-h-[72vh] object-cover"
    //             />
    //           </div>

    //           <div className="px-6 py-4 bg-[#151B2E] border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-white">
    //             <div>
    //               <span className="text-xs font-extrabold uppercase tracking-[0.18em] text-[#E6C280]">
    //                 {curatedGallery[lightboxIndex].category} ·{" "}
    //                 {curatedGallery[lightboxIndex].location}
    //               </span>
    //               <p className="font-display text-lg sm:text-xl font-bold mt-0.5">
    //                 {curatedGallery[lightboxIndex].title}
    //               </p>
    //             </div>
    //             <span className="text-sm font-semibold text-white/70 tabular-nums">
    //               {lightboxIndex + 1} / {curatedGallery.length}
    //             </span>
    //           </div>
    //         </div>
    //       </motion.div>
    //     )}
    //   </AnimatePresence>
    // </section>
  );
}
