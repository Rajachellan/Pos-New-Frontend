"use client";

import { useEffect, useState, useCallback } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import Link from "next/link";
import { FiChevronLeft, FiChevronRight, FiArrowRight } from "react-icons/fi";

const slides = [
  {
    image: "/images/hotel-1.jpg",
    badge: "01 • HOTEL MANAGEMENT",
    title: "Complete Hotel Management",
    tagline: "Front Desk & Operations",
    description:
      "Manage hotel operations, rooms, bookings, staff and guest experiences from one unified, lightning-fast platform.",
    cta: "Explore Operations",
    href: "#features",
  },
  {
    image: "/images/hotel-2.jpg",
    badge: "02 • RESTAURANT POS",
    title: "Smart Restaurant POS",
    tagline: "Dining & Bar Billing",
    description:
      "Take orders faster with visual table maps, split bills effortlessly, and keep your dining room synchronized with the kitchen.",
    cta: "Explore Restaurant POS",
    href: "#features",
  },
  {
    image: "/images/hotel-3.jpg",
    badge: "03 • KITCHEN DISPLAY SYSTEM",
    title: "Powerful Kitchen Management",
    tagline: "Live Food Prep Workflow",
    description:
      "Send live orders instantly to digital kitchen display screens (KDS) and keep your culinary preparation perfectly organized.",
    cta: "Explore Kitchen KDS",
    href: "#features",
  },
  {
    image: "/images/hotel-4.jpg",
    badge: "04 • RESERVATIONS & ROOMS",
    title: "Room & Booking Management",
    tagline: "Occupancy & Housekeeping",
    description:
      "Manage real-time room availability, online check-ins, guest folios, and housekeeping schedules with zero double bookings.",
    cta: "Explore Room Bookings",
    href: "#features",
  },
  {
    image: "/images/hotel-5.jpg",
    badge: "05 • BUSINESS INTELLIGENCE",
    title: "Real-Time Business Analytics",
    tagline: "Revenue & Growth Insights",
    description:
      "Gain deep visibility into daily revenue, RevPAR, table occupancy, staff performance, and growth forecasts in one click.",
    cta: "Explore Analytics",
    href: "#features",
  },
];

export default function HotelSlider() {
  const [currentSlide, setCurrentSlide] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const prefersReducedMotion = useReducedMotion();
  const slideDuration = 5000; // 5 seconds per slide

  const nextSlide = useCallback(() => {
    setCurrentSlide((prev) => (prev + 1) % slides.length);
  }, []);

  const prevSlide = useCallback(() => {
    setCurrentSlide((prev) => (prev - 1 + slides.length) % slides.length);
  }, []);

  const goToSlide = (index: number) => {
    setCurrentSlide(index);
  };

  // Auto-advance timer (pauses on hover)
  useEffect(() => {
    if (isPaused) return;

    const timer = setInterval(() => {
      nextSlide();
    }, slideDuration);

    return () => clearInterval(timer);
  }, [isPaused, nextSlide, currentSlide]);

  const activeSlide = slides[currentSlide];

  return (
    <div
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      className="relative w-full min-h-[100svh] bg-[#151B2E] overflow-hidden flex flex-col justify-between"
    >
      {/* ========================================================================= */}
      {/* FULL-BLEED BACKGROUND IMAGE WITH SLOW KEN BURNS ZOOM & CROSSFADE          */}
      {/* ========================================================================= */}
      <AnimatePresence mode="sync" initial={false}>
        <motion.div
          key={currentSlide}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: prefersReducedMotion ? 0.15 : 0.7, ease: "easeInOut" }}
          className="absolute inset-0 w-full h-full overflow-hidden"
        >
          <motion.img
            src={activeSlide.image}
            alt={activeSlide.title}
            initial={prefersReducedMotion ? { scale: 1 } : { scale: 1.07 }}
            animate={{ scale: 1 }}
            transition={{ duration: prefersReducedMotion ? 0 : 6.2, ease: "easeOut" }}
            className="absolute inset-0 h-full w-full object-cover object-center"
          />

          {/* Directional luxury scrims for crisp contrast behind headline, navbar, and bottom tabs */}
          <div className="absolute inset-0 bg-gradient-to-r from-[#151B2E]/92 via-[#151B2E]/68 to-[#151B2E]/25" />
          <div className="absolute inset-x-0 top-0 h-36 bg-gradient-to-b from-[#151B2E]/80 via-[#151B2E]/35 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 h-72 bg-gradient-to-t from-[#151B2E]/95 via-[#151B2E]/60 to-transparent" />
        </motion.div>
      </AnimatePresence>

      {/* ========================================================================= */}
      {/* MAIN HERO CONTENT (LEFT-ALIGNED EDITORIAL HEADLINE & CTAs)                */}
      {/* ========================================================================= */}
      <div className="relative z-10 flex-1 flex items-center pt-28 pb-10 sm:pt-32 lg:pt-36">
        <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl text-white">
            {/* Slide Kicker & Index */}
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={`badge-${currentSlide}`}
                initial={prefersReducedMotion ? false : { opacity: 0, x: -14 }}
                animate={{ opacity: 1, x: 0 }}
                exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, x: 10 }}
                transition={{ duration: 0.35, ease: "easeOut" }}
                className="mb-5 flex items-center gap-3"
              >
                <span className="inline-flex h-8 w-8 items-center justify-center border border-[#B98A3E]/70 bg-[#151B2E]/60 text-xs font-bold tracking-wider text-[#E6C280] backdrop-blur-sm">
                  {String(currentSlide + 1).padStart(2, "0")}
                </span>
                <span className="h-px w-10 bg-[#B98A3E]/80" aria-hidden="true" />
                <span className="text-xs sm:text-sm font-bold uppercase tracking-[0.22em] text-[#E6C280]">
                  {activeSlide.badge}
                </span>
              </motion.div>
            </AnimatePresence>

            {/* Primary Display Headline */}
            <AnimatePresence mode="wait" initial={false}>
              <motion.h1
                key={`title-${currentSlide}`}
                initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -12 }}
                transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                className="font-display text-4xl sm:text-5xl lg:text-[68px] font-bold leading-[1.06] tracking-tight text-white"
              >
                {activeSlide.title}
              </motion.h1>
            </AnimatePresence>

            {/* Tagline */}
            <AnimatePresence mode="wait" initial={false}>
              <motion.p
                key={`tagline-${currentSlide}`}
                initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.38, delay: 0.05 }}
                className="mt-4 text-sm sm:text-base font-bold uppercase tracking-[0.18em] text-white/85"
              >
                {activeSlide.tagline}
              </motion.p>
            </AnimatePresence>

            {/* Description (>= 16px, strong contrast) */}
            <AnimatePresence mode="wait" initial={false}>
              <motion.p
                key={`desc-${currentSlide}`}
                initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.42, delay: 0.08 }}
                className="mt-4 max-w-2xl text-base sm:text-lg lg:text-xl leading-relaxed text-white/90 font-normal"
              >
                {activeSlide.description}
              </motion.p>
            </AnimatePresence>

            {/* Primary & Secondary Action Buttons */}
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={`btn-${currentSlide}`}
                initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.4, delay: 0.12 }}
                className="mt-8 sm:mt-10 flex flex-wrap items-center gap-4"
              >
                <Link
                  href="/user/login"
                  className="focus-on-dark inline-flex items-center gap-3 rounded-lg bg-[#D71F2B] hover:bg-[#B81722] px-7 py-4 text-base font-bold text-white shadow-xl shadow-black/30 transition-all duration-200 hover:-translate-y-0.5"
                >
                  <span>{activeSlide.cta}</span>
                  <FiArrowRight size={18} aria-hidden="true" />
                </Link>

                <a
                  href="#pricing"
                  className="focus-on-dark inline-flex items-center justify-center px-7 py-4 rounded-lg text-base font-bold text-white bg-white/10 hover:bg-white/20 backdrop-blur-md border border-white/35 transition-all duration-200"
                >
                  View Pricing
                </a>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* BOTTOM CONTROLS: ARROWS, DOTS & 5 KEY-CARD SLIDE TABS INSIDE HERO         */}
      {/* ========================================================================= */}
      <div className="relative z-20 w-full pb-6 sm:pb-8 lg:pb-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Controls Strip: Pagination Dots + Previous/Next Arrows */}
          <div className="flex items-center justify-between gap-4 mb-5">
            {/* Pagination Dots */}
            <div
              className="flex items-center gap-2 rounded-full border border-white/20 bg-[#151B2E]/60 px-3.5 py-2 backdrop-blur-md"
              role="group"
              aria-label="Slide pagination"
            >
              {slides.map((slide, index) => (
                <button
                  key={slide.title}
                  type="button"
                  onClick={() => goToSlide(index)}
                  aria-label={`Go to slide ${index + 1}`}
                  aria-current={currentSlide === index ? "true" : undefined}
                  className={`focus-on-dark h-2 rounded-full transition-all duration-300 cursor-pointer ${
                    currentSlide === index
                      ? "w-8 bg-[#D71F2B]"
                      : "w-2 bg-white/45 hover:bg-white/80"
                  }`}
                />
              ))}
            </div>

            {/* Prev / Next Navigation Arrows */}
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={prevSlide}
                aria-label="Previous slide"
                className="focus-on-dark flex h-11 w-11 items-center justify-center rounded-full border border-white/30 bg-[#151B2E]/65 text-white backdrop-blur-md transition-all duration-200 hover:bg-white hover:text-[#151B2E] cursor-pointer"
              >
                <FiChevronLeft size={20} />
              </button>

              <button
                type="button"
                onClick={nextSlide}
                aria-label="Next slide"
                className="focus-on-dark flex h-11 w-11 items-center justify-center rounded-full border border-white/30 bg-[#151B2E]/65 text-white backdrop-blur-md transition-all duration-200 hover:bg-white hover:text-[#151B2E] cursor-pointer"
              >
                <FiChevronRight size={20} />
              </button>
            </div>
          </div>

          {/* 5 Interactive Hotel Key-Card Tabs along the Bottom Inside the Hero */}
          <div
            className="flex gap-3 overflow-x-auto pb-1 lg:grid lg:grid-cols-5 lg:overflow-visible scrollbar-none"
            role="tablist"
            aria-label="Hero feature slides"
          >
            {slides.map((slide, index) => {
              const isActive = currentSlide === index;
              return (
                <div
                  key={slide.title}
                  className={`shrink-0 w-[235px] sm:w-[250px] lg:w-auto p-[1px] keycard-shape-sm transition-all duration-300 ${
                    isActive
                      ? "bg-[#B98A3E]/85 shadow-2xl shadow-black/40 -translate-y-0.5"
                      : "bg-white/20 hover:bg-white/40"
                  }`}
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => goToSlide(index)}
                    className={`focus-on-dark relative w-full h-full keycard-shape-sm px-4 pt-3.5 pb-4 text-left transition-colors duration-250 cursor-pointer flex flex-col justify-between ${
                      isActive
                        ? "bg-white text-[#151B2E]"
                        : "bg-[#151B2E]/78 hover:bg-[#151B2E]/90 text-white backdrop-blur-md"
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <span
                          className={`text-xs font-extrabold tracking-[0.16em] ${
                            isActive ? "text-[#D71F2B]" : "text-[#E6C280]"
                          }`}
                        >
                          {String(index + 1).padStart(2, "0")}
                        </span>
                        <span
                          className={`h-2 w-2 rounded-full transition-colors ${
                            isActive ? "bg-[#D71F2B]" : "bg-white/35"
                          }`}
                          aria-hidden="true"
                        />
                      </div>

                      <p
                        className={`font-display text-sm sm:text-[15px] font-bold leading-snug line-clamp-1 ${
                          isActive ? "text-[#151B2E]" : "text-white"
                        }`}
                      >
                        {slide.title}
                      </p>

                      <p
                        className={`mt-1 text-xs font-medium truncate ${
                          isActive ? "text-[#3A435C]" : "text-white/80"
                        }`}
                      >
                        {slide.tagline}
                      </p>
                    </div>

                    {/* Progress bar on the active tab */}
                    <div
                      className={`absolute inset-x-0 bottom-0 h-1 ${
                        isActive ? "bg-[#F3F5F8]" : "bg-transparent"
                      }`}
                    >
                      {isActive && (
                        <motion.div
                          key={`${currentSlide}-${isPaused}`}
                          initial={{ width: prefersReducedMotion ? "100%" : "0%" }}
                          animate={
                            prefersReducedMotion
                              ? { width: "100%" }
                              : isPaused
                              ? undefined
                              : { width: "100%" }
                          }
                          transition={{
                            duration: prefersReducedMotion ? 0 : slideDuration / 1000,
                            ease: "linear",
                          }}
                          className="h-full bg-[#D71F2B]"
                        />
                      )}
                    </div>
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
