"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { motion, AnimatePresence, MotionConfig } from "framer-motion";
import HotelSlider from "./components/HomepageSlider";
import { AnimatedStatNumber, ParallaxCtaBanner } from "./components/LandingMotion";
import {
  HospitalityShowcaseSection,
  SeamlessWorkflowSection,
  HotelierGallerySection,
} from "./components/HomeExtraSections";
import {
  FiArrowRight,
  FiCheck,
  FiChevronDown,
  FiMenu,
  FiX,
  FiStar,
  FiShield,
  FiLayers,
  FiTrendingUp,
  FiClock,
  FiUsers,
  FiCalendar,
  FiDollarSign,
  FiGlobe,
  FiPlus,
} from "react-icons/fi";
import {
  MdOutlineBed,
  MdOutlineTableRestaurant,
  MdOutlineCleaningServices,
  MdOutlineSoupKitchen,
} from "react-icons/md";
import { FaXTwitter, FaLinkedinIn, FaYoutube } from "react-icons/fa6";

const partnerLogos = [
  { name: "Taj Hotels", src: "/images/taj.webp" },
  { name: "Marriott Hotels & Resorts", src: "/images/marriott.png" },
  { name: "Radisson Hotels", src: "/images/radison.jpg" },
  { name: "Lemon Tree Premier", src: "/images/lemon-tree.png" },
  { name: "HiQ Hotel Management", src: "/images/hiq.jpg" },
  { name: "Carriage House Inn", src: "/images/hotel-6.jpg" },
  { name: "The Grand Hotel", src: "/images/logo-7.jpg" },
  { name: "Hotel Resort", src: "/images/hotel.jpg" },
];

export default function LandingPage() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  // Track window scroll for transparent-to-solid navbar styling
  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 20);
    };
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Lock body scroll when full mobile menu is open
  useEffect(() => {
    if (mobileMenuOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [mobileMenuOpen]);

  return (
    <MotionConfig reducedMotion="user">
      <div className="hotelpro-landing min-h-screen bg-white text-[#151B2E] selection:bg-[#D71F2B] selection:text-white relative">
        {/* ========================================================================= */}
        {/* 1. FIXED TRANSPARENT-TO-SOLID TOP NAVBAR                                  */}
        {/* ========================================================================= */}
        <header
          className={`fixed top-0 inset-x-0 z-50 transition-all duration-300 ${
            scrolled
              ? "bg-white/98 backdrop-blur-md shadow-[0_8px_30px_rgba(21,27,46,0.09)] border-b border-[#151B2E]/10"
              : "bg-transparent border-b border-white/15"
          }`}
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between gap-4">
            {/* Logo */}
            <Link
              href="/"
              className={`flex items-center gap-3 group shrink-0 ${
                scrolled ? "" : "focus-on-dark"
              }`}
            >
              <motion.div
                whileHover={{ rotate: 4, scale: 1.04 }}
                whileTap={{ scale: 0.96 }}
                className="w-10 h-10 rounded-lg bg-[#D71F2B] flex items-center justify-center text-white shadow-md shadow-black/20"
              >
                <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M19 2H5C3.89543 2 3 2.89543 3 4V20C3 21.1046 3.89543 22 5 22H19C20.1046 22 21 21.1046 21 20V4C21 2.89543 20.1046 2 19 2ZM7 6H9V8H7V6ZM7 10H9V12H7V10ZM7 14H9V16H7V14ZM17 18H7V20H17V18ZM17 16H15V14H17V16ZM17 12H15V10H17V12ZM17 8H15V6H17V8ZM13 6H11V8H13V6ZM13 10H11V12H13V10ZM13 14H11V16H13V14Z" />
                </svg>
              </motion.div>
              <span
                className={`font-display text-2xl font-bold tracking-tight transition-colors duration-300 ${
                  scrolled ? "text-[#151B2E]" : "text-white"
                }`}
              >
                Raze
                <span className={scrolled ? "text-[#D71F2B]" : "text-[#FF5A65]"}>
                  Host
                </span>
              </span>
            </Link>

            {/* Desktop Nav Links */}
            <nav
              aria-label="Primary navigation"
              className={`hidden lg:flex items-center gap-9 text-[15px] font-semibold transition-colors duration-300 ${
                scrolled ? "text-[#151B2E]" : "text-white/95"
              }`}
            >
              {[
                { label: "Product", href: "#product" },
                { label: "Features", href: "#features" },
                { label: "Solutions", href: "#solutions" },
                { label: "Showcase", href: "#hospitality-showcase" },
                { label: "Pricing", href: "#pricing" },
                { label: "Gallery", href: "#gallery" },
              ].map((navItem) => (
                <a
                  key={navItem.label}
                  href={navItem.href}
                  className={`relative py-1.5 group transition-colors duration-200 ${
                    scrolled
                      ? "hover:text-[#D71F2B]"
                      : "focus-on-dark hover:text-white"
                  }`}
                >
                  {navItem.label}
                  <span
                    aria-hidden="true"
                    className={`absolute bottom-0 left-0 h-[2px] w-full origin-left scale-x-0 transition-transform duration-250 ease-out group-hover:scale-x-100 ${
                      scrolled ? "bg-[#D71F2B]" : "bg-[#B98A3E]"
                    }`}
                  />
                </a>
              ))}

              {/* Resources Dropdown */}
              <div className="relative group py-1.5">
                <button
                  type="button"
                  aria-haspopup="true"
                  className={`flex items-center gap-1.5 cursor-pointer transition-colors duration-200 ${
                    scrolled
                      ? "hover:text-[#D71F2B]"
                      : "focus-on-dark hover:text-white"
                  }`}
                >
                  <span>Resources</span>
                  <FiChevronDown
                    size={15}
                    aria-hidden="true"
                    className="transition-transform duration-200 group-hover:rotate-180 group-focus-within:rotate-180"
                  />
                </button>
                <span
                  aria-hidden="true"
                  className={`absolute bottom-0 left-0 h-[2px] w-full origin-left scale-x-0 transition-transform duration-250 ease-out group-hover:scale-x-100 group-focus-within:scale-x-100 ${
                    scrolled ? "bg-[#D71F2B]" : "bg-[#B98A3E]"
                  }`}
                />

                {/* Accessible hover/focus dropdown panel */}
                <div className="invisible opacity-0 translate-y-2 group-hover:visible group-hover:opacity-100 group-hover:translate-y-0 group-focus-within:visible group-focus-within:opacity-100 group-focus-within:translate-y-0 transition-all duration-200 absolute left-0 top-full pt-3 w-52">
                  <div className="rounded-xl bg-white text-[#151B2E] border border-[#151B2E]/12 shadow-2xl shadow-[#151B2E]/15 p-2">
                    {[
                      { label: "Blog", href: "#" },
                      { label: "Help Center", href: "#" },
                      { label: "Documentation", href: "#" },
                      { label: "Community", href: "#" },
                    ].map((res) => (
                      <a
                        key={res.label}
                        href={res.href}
                        className="block rounded-lg px-3.5 py-2.5 text-[15px] font-semibold text-[#151B2E] hover:bg-[#F3F5F8] hover:text-[#D71F2B] transition-colors"
                      >
                        {res.label}
                      </a>
                    ))}
                  </div>
                </div>
              </div>
            </nav>



            

            {/* Right Action Buttons */}
            <div className="hidden md:flex items-center gap-3 shrink-0">
              {/* Admin Port Button with Pulse */}
              {/* <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
                <Link
                  href="/admin-dashboard"
                  className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-bold border transition-all duration-200 ${
                    scrolled
                      ? "text-[#151B2E] bg-[#F3F5F8] hover:bg-[#E7EBF1] border-[#151B2E]/15"
                      : "focus-on-dark text-white bg-white/10 hover:bg-white/20 border-white/30 backdrop-blur-md"
                  }`}
                >
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  <span>Admin Port</span>
                </Link>
              </motion.div> */}

              {/* <Link
                href="/user/login"
                className={`px-4 py-2.5 text-[15px] font-bold transition-colors duration-200 ${
                  scrolled
                    ? "text-[#151B2E] hover:text-[#D71F2B]"
                    : "focus-on-dark text-white hover:text-white/80"
                }`}
              >
                Login
              </Link> */}

              <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
                <Link
                  href="/user/login"
                  className={`px-5 py-2.5 rounded-lg text-[15px] font-bold text-white bg-[#D71F2B] hover:bg-[#B81722] transition-colors duration-200 shadow-md shadow-black/15 block ${
                    scrolled ? "" : "focus-on-dark"
                  }`}
                >
                  Login
                </Link>
              </motion.div>
            </div>

            {/* Mobile Hamburger Button */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className={`lg:hidden p-2.5 rounded-lg transition-colors cursor-pointer ${
                scrolled
                  ? "text-[#151B2E] hover:bg-[#F3F5F8]"
                  : "focus-on-dark text-white hover:bg-white/15"
              }`}
              aria-label="Toggle menu"
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <FiX size={24} /> : <FiMenu size={24} />}
            </button>
          </div>
        </header>

        {/* Full-Screen Mobile Menu Drawer */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              initial={{ opacity: 0, x: "100%" }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: "100%" }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              className="fixed inset-0 z-50 lg:hidden bg-[#151B2E] text-white flex flex-col overflow-y-auto"
            >
              {/* Mobile Menu Top Bar */}
              <div className="flex items-center justify-between px-5 h-20 border-b border-white/15 shrink-0">
                <Link
                  href="/"
                  onClick={() => setMobileMenuOpen(false)}
                  className="focus-on-dark flex items-center gap-3"
                >
                  <div className="w-10 h-10 rounded-lg bg-[#D71F2B] flex items-center justify-center text-white">
                    <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M19 2H5C3.89543 2 3 2.89543 3 4V20C3 21.1046 3.89543 22 5 22H19C20.1046 22 21 21.1046 21 20V4C21 2.89543 20.1046 2 19 2ZM7 6H9V8H7V6ZM7 10H9V12H7V10ZM7 14H9V16H7V14ZM17 18H7V20H17V18ZM17 16H15V14H17V16ZM17 12H15V10H17V12ZM17 8H15V6H17V8ZM13 6H11V8H13V6ZM13 10H11V12H13V10ZM13 14H11V16H13V14Z" />
                    </svg>
                  </div>
                  <span className="font-display text-2xl font-bold text-white">
                    Raze<span className="text-[#FF5A65]">Host</span>
                  </span>
                </Link>

                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close menu"
                  className="focus-on-dark p-2.5 rounded-lg text-white hover:bg-white/10 transition cursor-pointer"
                >
                  <FiX size={26} />
                </button>
              </div>

              {/* Mobile Menu Links */}
              <div className="flex-1 flex flex-col justify-between px-6 py-8">
                <div className="space-y-1">
                  {[
                    { label: "Product", href: "#product" },
                    { label: "Features", href: "#features" },
                    { label: "Solutions", href: "#solutions" },
                    { label: "Showcase", href: "#hospitality-showcase" },
                    { label: "Pricing", href: "#pricing" },
                    { label: "Gallery", href: "#gallery" },
                  ].map((item) => (
                    <a
                      key={item.label}
                      href={item.href}
                      onClick={() => setMobileMenuOpen(false)}
                      className="focus-on-dark block py-4 border-b border-white/10 font-display text-2xl font-bold text-white hover:text-[#E6C280] transition-colors"
                    >
                      {item.label}
                    </a>
                  ))}

                  <div className="pt-5 pb-2">
                    <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#E6C280] mb-3">
                      Resources
                    </p>
                    <div className="grid grid-cols-2 gap-3 text-base font-semibold text-white/85">
                      <a href="#" onClick={() => setMobileMenuOpen(false)} className="focus-on-dark py-1.5 hover:text-white">
                        Blog
                      </a>
                      <a href="#" onClick={() => setMobileMenuOpen(false)} className="focus-on-dark py-1.5 hover:text-white">
                        Help Center
                      </a>
                      <a href="#" onClick={() => setMobileMenuOpen(false)} className="focus-on-dark py-1.5 hover:text-white">
                        Documentation
                      </a>
                      <a href="#" onClick={() => setMobileMenuOpen(false)} className="focus-on-dark py-1.5 hover:text-white">
                        Community
                      </a>
                    </div>
                  </div>
                </div>

                {/* Mobile Menu Bottom Actions */}
                <div className="space-y-3 pt-8 border-t border-white/15">
                  <Link
                    href="/admin-dashboard"
                    onClick={() => setMobileMenuOpen(false)}
                    className="focus-on-dark flex items-center justify-between py-3.5 px-4 rounded-lg bg-white/10 text-base font-bold text-white border border-white/20"
                  >
                    <span>Admin Port</span>
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
                  </Link>
                  <div className="grid grid-cols-2 gap-3">
                    <Link
                      href="/user/login"
                      onClick={() => setMobileMenuOpen(false)}
                      className="focus-on-dark py-3.5 text-center text-base font-bold border border-white/30 rounded-lg text-white hover:bg-white/10 transition"
                    >
                      Login
                    </Link>
                    <Link
                      href="/user/login"
                      onClick={() => setMobileMenuOpen(false)}
                      className="focus-on-dark py-3.5 text-center text-base font-bold bg-[#D71F2B] hover:bg-[#B81722] text-white rounded-lg transition"
                    >
                      Get Started
                    </Link>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ========================================================================= */}
        {/* 2. FULL-SCREEN EDGE-TO-EDGE HERO SECTION                                  */}
        {/* ========================================================================= */}
        <section id="product" className="relative w-full">
          <HotelSlider />
        </section>

        {/* ========================================================================= */}
        {/* 3. TRUSTED BY CLIENT HOTEL LOGOS (BOXLESS INFINITE MARQUEE)               */}
        {/* ========================================================================= */}
        <section className="py-16 lg:py-24 bg-white overflow-hidden relative">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center mb-12">
            <div className="inline-flex items-center gap-4">
              <span className="hidden sm:block h-px w-10 bg-[#B98A3E]/60" aria-hidden="true" />
              <p className="text-xs sm:text-sm font-bold tracking-[0.22em] text-[#3A435C] uppercase">
                TRUSTED BY LEADING LUXURY HOTELS, RESORTS &amp; RESTAURANT CHAINS
              </p>
              <span className="hidden sm:block h-px w-10 bg-[#B98A3E]/60" aria-hidden="true" />
            </div>
          </div>

          {/* Marquee Container with smooth left and right edge masks */}
          <div className="relative w-full overflow-hidden">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute left-0 top-0 bottom-0 w-16 sm:w-36 z-10 bg-gradient-to-r from-white via-white/85 to-transparent"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute right-0 top-0 bottom-0 w-16 sm:w-36 z-10 bg-gradient-to-l from-white via-white/85 to-transparent"
            />

            {/* Boxless Logos: Larger, clearly visible, grey turning to color on hover, pauses on hover */}
            <div className="animate-marquee flex items-center gap-12 sm:gap-20 py-4">
              {[...partnerLogos, ...partnerLogos].map((logo, index) => (
                <div
                  key={`${logo.name}-${index}`}
                  className="group shrink-0 px-3 flex items-center justify-center cursor-pointer"
                >
                  <img
                    src={logo.src}
                    alt={logo.name}
                    className="h-14 sm:h-16 lg:h-20 max-w-[175px] sm:max-w-[210px] w-auto object-contain mix-blend-multiply filter  group-hover:grayscale-0 group-hover:opacity-100 group-hover:scale-105 transition-all duration-300"
                  />
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ========================================================================= */}
        {/* 4. STATS METRICS BAND (WIDE WINE BAND WITH ONCE-ONLY COUNT-UP)            */}
        {/* ========================================================================= */}
        <section className="py-16 lg:py-24 bg-[#3B0D16] text-white border-y border-[#B98A3E]/30">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 lg:divide-x divide-[#B98A3E]/25">
              {/* Stat 1 */}
              <div className="py-7 lg:py-4 lg:px-8 first:lg:pl-0 flex items-center lg:flex-col lg:items-start gap-5">
                <div className="w-12 h-12 rounded-lg bg-white/10 border border-[#B98A3E]/35 text-[#E6C280] flex items-center justify-center shrink-0">
                  <svg className="w-6 h-6 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M19 2H5C3.89543 2 3 2.89543 3 4V20C3 21.1046 3.89543 22 5 22H19C20.1046 22 21 21.1046 21 20V4C21 2.89543 20.1046 2 19 2ZM7 6H9V8H7V6ZM7 10H9V12H7V10ZM7 14H9V16H7V14ZM17 18H7V20H17V18ZM17 16H15V14H17V16ZM17 12H15V10H17V12ZM17 8H15V6H17V8ZM13 6H11V8H13V6ZM13 10H11V12H13V10ZM13 14H11V16H13V14Z" />
                  </svg>
                </div>
                <div>
                  <h3 className="font-display text-4xl sm:text-5xl font-bold text-white tracking-tight">
                    <AnimatedStatNumber target={500} suffix="+" finalText="500+" />
                  </h3>
                  <p className="mt-1.5 text-base font-medium text-white/85">Hotels &amp; Resorts</p>
                </div>
              </div>

              {/* Stat 2 */}
              <div className="py-7 lg:py-4 lg:px-8 flex items-center lg:flex-col lg:items-start gap-5">
                <div className="w-12 h-12 rounded-lg bg-white/10 border border-[#B98A3E]/35 text-[#E6C280] flex items-center justify-center shrink-0">
                  <MdOutlineBed size={26} aria-hidden="true" />
                </div>
                <div>
                  <h3 className="font-display text-4xl sm:text-5xl font-bold text-white tracking-tight">
                    <AnimatedStatNumber target={50000} suffix="+" finalText="50,000+" />
                  </h3>
                  <p className="mt-1.5 text-base font-medium text-white/85">Rooms Managed</p>
                </div>
              </div>

              {/* Stat 3 */}
              <div className="py-7 lg:py-4 lg:px-8 flex items-center lg:flex-col lg:items-start gap-5">
                <div className="w-12 h-12 rounded-lg bg-white/10 border border-[#B98A3E]/35 text-[#E6C280] flex items-center justify-center shrink-0">
                  <FiTrendingUp size={24} aria-hidden="true" />
                </div>
                <div>
                  <h3 className="font-display text-4xl sm:text-5xl font-bold text-white tracking-tight">
                    <AnimatedStatNumber target={99.9} decimals={1} suffix="%" finalText="99.9%" />
                  </h3>
                  <p className="mt-1.5 text-base font-medium text-white/85">Uptime Guarantee</p>
                </div>
              </div>

              {/* Stat 4 */}
              <div className="py-7 lg:py-4 lg:px-8 last:lg:pr-0 flex items-center lg:flex-col lg:items-start gap-5">
                <div className="w-12 h-12 rounded-lg bg-white/10 border border-[#B98A3E]/35 text-[#E6C280] flex items-center justify-center shrink-0">
                  <FiClock size={24} aria-hidden="true" />
                </div>
                <div>
                  <h3 className="font-display text-4xl sm:text-5xl font-bold text-white tracking-tight">
                    <AnimatedStatNumber target={24} suffix="/7" finalText="24/7" />
                  </h3>
                  <p className="mt-1.5 text-base font-medium text-white/85">Customer Support</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ========================================================================= */}
        {/* 5. WHY CHOOSE HOTELPRO (ARCHED IMAGE, KEY-CARD BADGE, DIVIDED LIST)       */}
        {/* ========================================================================= */}
        <section id="solutions" className="py-16 lg:py-28 bg-[#F3F5F8]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 items-center gap-12 lg:gap-16">
              {/* Left Arched Image with Floating Key-Card Badge */}
              <motion.div
                initial={{ scale: 0.96 }}
                whileInView={{ scale: 1 }}
                viewport={{ once: true, amount: "some" }}
                transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
                className="lg:col-span-5 relative mx-auto w-full max-w-md lg:max-w-none"
              >
                {/* Subtle architectural brass arch outline behind photo */}
                <div
                  aria-hidden="true"
                  className="hidden sm:block absolute -inset-3 translate-x-2.5 translate-y-2.5 rounded-t-[999px] rounded-b-xl border border-[#B98A3E]/45 pointer-events-none"
                />

                <div className="relative rounded-t-[999px] rounded-b-xl overflow-hidden shadow-2xl shadow-[#151B2E]/15 bg-[#151B2E]">
                  <img
                    src="https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=1200&q=80"
                    alt="Hotel Reception Guest Check-in"
                    className="w-full h-[440px] sm:h-[540px] object-cover transition-transform duration-700 hover:scale-[1.03]"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#151B2E]/50 via-transparent to-transparent" />
                </div>

                {/* Secondary Overlapping Concierge Desk Inset Photo */}
                <motion.div
                  initial={{ y: -14 }}
                  whileInView={{ y: 0 }}
                  viewport={{ once: true, amount: "some" }}
                  transition={{ duration: 0.55, delay: 0.12, ease: "easeOut" }}
                  className="hidden sm:block absolute top-10 -left-7 z-10 w-44 rounded-xl overflow-hidden border-2 border-white shadow-2xl shadow-[#151B2E]/25 bg-[#151B2E]"
                >
                  <img
                    src="/images/workflow-concierge.jpg"
                    alt="Marble hotel concierge desk with POS tablet"
                    className="w-full h-28 object-cover transition-transform duration-500 hover:scale-105"
                  />
                  <div className="px-3 py-2 bg-[#151B2E] text-white flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#E6C280]">
                      Smart Desk
                    </span>
                    <span className="w-2 h-2 rounded-full bg-emerald-400" aria-hidden="true" />
                  </div>
                </motion.div>

                {/* Floating "Smooth Check-ins" Card in Signature Hotel Key-Card Shape */}
                <motion.div
                  initial={{ y: 18 }}
                  whileInView={{ y: 0 }}
                  viewport={{ once: true, amount: "some" }}
                  transition={{ duration: 0.55, delay: 0.15, ease: "easeOut" }}
                  className="relative sm:absolute -mt-10 sm:mt-0 mx-4 sm:mx-0 sm:bottom-8 sm:-right-6 lg:-right-8 z-10 sm:max-w-xs drop-shadow-[0_18px_32px_rgba(21,27,46,0.22)]"
                >
                  <div className="p-[1px] bg-[#B98A3E]/55 keycard-shape">
                    <div className="keycard-shape bg-white p-5 flex items-center justify-between gap-4">
                      <div className="flex items-center gap-3.5">
                        <div className="w-11 h-11 rounded-lg bg-[#D71F2B]/10 text-[#D71F2B] flex items-center justify-center shrink-0">
                          <FiCheck size={22} aria-hidden="true" />
                        </div>
                        <div>
                          <p className="font-display text-base font-bold text-[#151B2E]">
                            Smooth Check-ins
                          </p>
                          <p className="text-sm text-[#3A435C] mt-0.5">
                            Create memorable guest experiences
                          </p>
                        </div>
                      </div>
                      <div className="w-7 h-7 rounded-full bg-[#D71F2B] text-white flex items-center justify-center shrink-0">
                        <FiCheck size={14} aria-hidden="true" />
                      </div>
                    </div>
                  </div>
                </motion.div>
              </motion.div>

              {/* Right Copy & 2-Column Divided Editorial Benefits List */}
              <div className="lg:col-span-7 space-y-6">
                <div className="inline-flex items-center gap-2.5 text-sm font-bold uppercase tracking-[0.18em] text-[#B98A3E]">
                  <span className="h-px w-8 bg-[#B98A3E]" aria-hidden="true" />
                  <span>✨ WHY CHOOSE RAZEHOST</span>
                </div>

                <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-[#151B2E] leading-[1.12]">
                  A Complete Solution <br />
                  for <span className="text-[#D71F2B]">Modern Hospitality</span>
                </h2>

                <p className="text-base sm:text-lg text-[#3A435C] leading-relaxed max-w-2xl">
                  From single properties to multi-branch hotel chains, RazeHost gives you all the tools you need to simplify operations and delight your guests.
                </p>

                {/* Four Benefits as Clean Two-Column List with Dividers */}
                <div className="pt-4 grid grid-cols-1 sm:grid-cols-2 border-t border-[#151B2E]/15">
                  {[
                    {
                      title: "All-in-One Platform",
                      desc: "Rooms, reservations, POS, housekeeping, billing and more.",
                      icon: <FiLayers size={22} aria-hidden="true" />,
                    },
                    {
                      title: "Multi-Property Support",
                      desc: "Manage multiple branches from a single dashboard.",
                      icon: (
                        <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                          <path d="M19 2H5C3.89543 2 3 2.89543 3 4V20C3 21.1046 3.89543 22 5 22H19C20.1046 22 21 21.1046 21 20V4C21 2.89543 20.1046 2 19 2ZM7 6H9V8H7V6ZM7 10H9V12H7V10ZM7 14H9V16H7V14ZM17 18H7V20H17V18ZM17 16H15V14H17V16ZM17 12H15V10H17V12ZM17 8H15V6H17V8ZM13 6H11V8H13V6ZM13 10H11V12H13V10ZM13 14H11V16H13V14Z" />
                        </svg>
                      ),
                    },
                    {
                      title: "Secure & Reliable",
                      desc: "Your data, always protected with enterprise-grade security.",
                      icon: <FiShield size={22} aria-hidden="true" />,
                    },
                    {
                      title: "Built for All Hotels",
                      desc: "Ideal for hotels, resorts, serviced apartments and restaurant chains.",
                      icon: <MdOutlineBed size={24} aria-hidden="true" />,
                    },
                  ].map((benefit, index) => (
                    <motion.div
                      key={benefit.title}
                      initial={{ y: 12 }}
                      whileInView={{ y: 0 }}
                      viewport={{ once: true, amount: "some" }}
                      transition={{ duration: 0.4, delay: index * 0.08 }}
                      className={`py-6 border-b border-[#151B2E]/15 flex items-start gap-4 ${
                        index % 2 === 0
                          ? "sm:pr-7"
                          : "sm:pl-7 sm:border-l sm:border-[#151B2E]/15"
                      }`}
                    >
                      <div className="w-11 h-11 rounded-lg bg-[#D71F2B]/10 text-[#D71F2B] flex items-center justify-center shrink-0 mt-0.5">
                        {benefit.icon}
                      </div>
                      <div>
                        <h4 className="font-display text-lg font-bold text-[#151B2E]">
                          {benefit.title}
                        </h4>
                        <p className="text-base text-[#3A435C] mt-1.5 leading-relaxed">
                          {benefit.desc}
                        </p>
                      </div>
                    </motion.div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ========================================================================= */}
        {/* 6. FEATURES BENTO GRID (FRONT DESK & REPORTS LARGE, 6 SMALLER TILES)      */}
        {/* ========================================================================= */}
        <section id="features" className="py-16 lg:py-28 bg-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-14">
              <div className="max-w-2xl">
                <div className="inline-flex items-center gap-2.5 text-sm font-bold uppercase tracking-[0.18em] text-[#B98A3E] mb-4">
                  <span className="h-px w-8 bg-[#B98A3E]" aria-hidden="true" />
                  <span>⚡ POWERFUL FEATURES</span>
                </div>

                <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-[#151B2E] leading-[1.12]">
                  Everything You Need in One Platform
                </h2>
              </div>

              <p className="text-base sm:text-lg text-[#3A435C] max-w-md leading-relaxed">
                Powerful modules designed to streamline your operations and deliver exceptional guest experiences.
              </p>
            </div>

            {/* 8 Modules Bento Grid (Exact Original Order: #1 Front Desk 2x2, #6 Reports 2x1, 6 smaller 1x1) */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
              {[
                {
                  title: "Front Desk & Reservations",
                  desc: "Manage online & walk-in bookings with real-time availability.",
                  icon: <FiCalendar size={26} aria-hidden="true" />,
                  variant: "hero-dark" as const,
                },
                {
                  title: "Room & Housekeeping",
                  desc: "Room allocation, cleaning status and maintenance tracking.",
                  icon: <MdOutlineCleaningServices size={24} aria-hidden="true" />,
                  image: "/images/showcase-suite.jpg",
                  imageAlt: "Luxury hotel master suite prepared by housekeeping",
                  variant: "compact" as const,
                },
                {
                  title: "POS & Restaurant",
                  desc: "KOT, menu management, table orders and billing.",
                  icon: <MdOutlineTableRestaurant size={24} aria-hidden="true" />,
                  image: "/images/showcase-dining.jpg",
                  imageAlt: "Upscale hotel fine dining room and marble cocktail bar",
                  variant: "compact" as const,
                },
                {
                  title: "Billing & Payments",
                  desc: "Generate invoices, multi-payment methods and GST support.",
                  icon: <FiDollarSign size={24} aria-hidden="true" />,
                  image: "/images/workflow-concierge.jpg",
                  imageAlt: "Luxury hotel concierge desk with smart POS terminal",
                  variant: "compact" as const,
                },
                {
                  title: "Guest Management",
                  desc: "Track guest history, preferences and feedback.",
                  icon: <FiUsers size={24} aria-hidden="true" />,
                  image: "/images/gallery-spa.jpg",
                  imageAlt: "Serene five-star indoor thermal spa pool for hotel guests",
                  variant: "compact" as const,
                },
                {
                  title: "Reports & Analytics",
                  desc: "Real-time insights on revenue, occupancy and performance.",
                  icon: <FiTrendingUp size={26} aria-hidden="true" />,
                  variant: "wide-wine" as const,
                },
                {
                  title: "Staff Management",
                  desc: "Role-based access, attendance and shift management.",
                  icon: <FiShield size={24} aria-hidden="true" />,
                  image: "/images/workflow-kitchen.jpg",
                  imageAlt: "Hotel culinary team preparing evening fine dining service",
                  variant: "compact" as const,
                },
                {
                  title: "Multi-Branch Management",
                  desc: "Handle multiple properties from a single platform.",
                  icon: (
                    <svg className="w-6 h-6 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M19 2H5C3.89543 2 3 2.89543 3 4V20C3 21.1046 3.89543 22 5 22H19C20.1046 22 21 21.1046 21 20V4C21 2.89543 20.1046 2 19 2ZM7 6H9V8H7V6ZM7 10H9V12H7V10ZM7 14H9V16H7V14ZM17 18H7V20H17V18ZM17 16H15V14H17V16ZM17 12H15V10H17V12ZM17 8H15V6H17V8ZM13 6H11V8H13V6ZM13 10H11V12H13V10ZM13 14H11V16H13V14Z" />
                    </svg>
                  ),
                  image: "/images/showcase-resort.jpg",
                  imageAlt: "Luxury tropical resort property with infinity pool and villas",
                  variant: "compact" as const,
                },
              ].map((module, idx) => {
                if (module.variant === "hero-dark") {
                  return (
                    <motion.div
                      key={module.title}
                      initial={{ scale: 0.97 }}
                      whileInView={{ scale: 1 }}
                      viewport={{ once: true, amount: "some" }}
                      transition={{ duration: 0.45 }}
                      className="md:col-span-2 lg:col-span-2 lg:row-span-2 group relative rounded-2xl bg-[#151B2E] text-white p-8 sm:p-10 flex flex-col justify-between overflow-hidden border border-[#151B2E] shadow-xl shadow-[#151B2E]/15 min-h-[360px]"
                    >
                      {/* Full-bleed luxury reception photography */}
                      <img
                        src="/images/feature-frontdesk.jpg"
                        alt="Luxury hotel front desk reception counter"
                        className="absolute inset-0 h-full w-full object-cover object-center transition-transform duration-700 ease-out group-hover:scale-105"
                      />
                      {/* Layered ink scrim keeping marble & brass desk visible while guaranteeing text contrast */}
                      <div
                        aria-hidden="true"
                        className="absolute inset-0 bg-gradient-to-t from-[#151B2E] via-[#151B2E]/70 to-[#151B2E]/35"
                      />
                      <div
                        aria-hidden="true"
                        className="absolute inset-0 bg-gradient-to-r from-[#151B2E]/75 via-transparent to-transparent"
                      />

                      <div className="relative z-10 flex items-center justify-between gap-4">
                        <div className="w-14 h-14 rounded-xl bg-[#D71F2B] text-white flex items-center justify-center shadow-lg shadow-black/30 transition-transform duration-300 ease-out group-hover:scale-110 group-hover:-rotate-6">
                          {module.icon}
                        </div>
                        <span className="font-display text-sm font-bold tracking-[0.2em] text-[#E6C280] bg-[#151B2E]/65 backdrop-blur-sm px-3 py-1 rounded-md border border-[#B98A3E]/35">
                          {String(idx + 1).padStart(2, "0")}
                        </span>
                      </div>

                      <div className="relative z-10 mt-14 lg:mt-24 max-w-md">
                        <h3 className="font-display text-2xl sm:text-3xl font-bold text-white leading-snug drop-shadow-xs">
                          {module.title}
                        </h3>
                        <p className="mt-3 text-base sm:text-lg text-white/90 leading-relaxed">
                          {module.desc}
                        </p>
                      </div>
                    </motion.div>
                  );
                }

                if (module.variant === "wide-wine") {
                  return (
                    <motion.div
                      key={module.title}
                      initial={{ scale: 0.97 }}
                      whileInView={{ scale: 1 }}
                      viewport={{ once: true, amount: "some" }}
                      transition={{ duration: 0.45, delay: 0.08 }}
                      className="md:col-span-2 lg:col-span-2 group relative rounded-2xl bg-[#3B0D16] text-white p-8 flex flex-col justify-between overflow-hidden border border-[#B98A3E]/35 shadow-xl shadow-[#3B0D16]/15 min-h-[240px]"
                    >
                      {/* Full-bleed executive hospitality analytics photography */}
                      <img
                        src="/images/feature-analytics.jpg"
                        alt="Hospitality executive analytics desk"
                        className="absolute inset-0 h-full w-full object-cover object-right transition-transform duration-700 ease-out group-hover:scale-105"
                      />
                      {/* Directional wine scrim: opaque on left for crisp white text, open on right for brass lamp & analytics laptop */}
                      <div
                        aria-hidden="true"
                        className="absolute inset-0 bg-gradient-to-r from-[#3B0D16] via-[#3B0D16]/85 to-[#3B0D16]/25"
                      />
                      <div
                        aria-hidden="true"
                        className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#2A0810]/80 to-transparent"
                      />

                      <div className="relative z-10 flex items-center justify-between gap-4 mb-6">
                        <div className="w-13 h-13 rounded-xl bg-[#2A0810]/80 backdrop-blur-sm border border-[#B98A3E]/45 text-[#E6C280] flex items-center justify-center transition-transform duration-300 ease-out group-hover:scale-110 group-hover:rotate-6 group-hover:bg-[#D71F2B] group-hover:text-white group-hover:border-[#D71F2B]">
                          {module.icon}
                        </div>
                        <span className="font-display text-sm font-bold tracking-[0.2em] text-[#E6C280] bg-[#2A0810]/70 backdrop-blur-sm px-3 py-1 rounded-md border border-[#B98A3E]/35">
                          {String(idx + 1).padStart(2, "0")}
                        </span>
                      </div>

                      <div className="relative z-10 max-w-sm">
                        <h3 className="font-display text-2xl font-bold text-white drop-shadow-xs">
                          {module.title}
                        </h3>
                        <p className="mt-2.5 text-base text-white/90 leading-relaxed">
                          {module.desc}
                        </p>
                      </div>
                    </motion.div>
                  );
                }

                return (
                  <motion.div
                    key={module.title}
                    initial={{ scale: 0.97 }}
                    whileInView={{ scale: 1 }}
                    viewport={{ once: true, amount: "some" }}
                    transition={{ duration: 0.4, delay: (idx % 4) * 0.05 }}
                    className="group rounded-2xl bg-[#F3F5F8] hover:bg-white border border-[#151B2E]/10 hover:border-[#D71F2B]/40 hover:shadow-xl hover:shadow-[#151B2E]/8 transition-all duration-300 flex flex-col overflow-hidden"
                  >
                    <div className="relative h-36 w-full overflow-hidden bg-[#151B2E]">
                      <img
                        src={module.image}
                        alt={module.imageAlt}
                        className="w-full h-full object-cover object-center transition-transform duration-700 ease-out group-hover:scale-105"
                      />
                      <div
                        aria-hidden="true"
                        className="absolute inset-0 bg-gradient-to-t from-[#151B2E]/65 via-[#151B2E]/15 to-transparent"
                      />
                      <div className="absolute top-3 left-3 right-3 flex items-center justify-between">
                        <div className="w-10 h-10 rounded-xl bg-white/95 group-hover:bg-[#D71F2B] text-[#D71F2B] group-hover:text-white flex items-center justify-center shadow-md transition-all duration-300 ease-out group-hover:scale-110 group-hover:-rotate-6">
                          {module.icon}
                        </div>
                        <span className="text-xs font-bold tracking-[0.18em] text-[#E6C280] bg-[#151B2E]/75 backdrop-blur-sm px-2.5 py-1 rounded-md border border-[#B98A3E]/35">
                          {String(idx + 1).padStart(2, "0")}
                        </span>
                      </div>
                    </div>

                    <div className="p-6 flex-1 flex flex-col justify-between">
                      <div>
                        <h3 className="font-display text-xl font-bold text-[#151B2E] mb-2">
                          {module.title}
                        </h3>
                        <p className="text-base text-[#3A435C] leading-relaxed">
                          {module.desc}
                        </p>
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </div>
        </section>

        {/* ========================================================================= */}
        {/* 7. GUEST EXPERIENCES (EDGE-REACHING PHOTO, OVERLAPPING KEY-CARD REVIEW)   */}
        {/* ========================================================================= */}
        <section className="py-16 lg:py-28 bg-[#F3F5F8] overflow-x-clip">
          <div className="grid grid-cols-1 lg:grid-cols-12 items-center gap-12 lg:gap-0">
            {/* Left Copy & Sequential Checklist */}
            <div className="lg:col-span-5 px-4 sm:px-6 lg:pl-[max(2rem,calc((100vw-80rem)/2+2rem))] lg:pr-12 space-y-6">
              <div className="inline-flex items-center gap-2.5 text-sm font-bold uppercase tracking-[0.18em] text-[#B98A3E]">
                <span className="h-px w-8 bg-[#B98A3E]" aria-hidden="true" />
                <span>❤️ DELIGHT YOUR GUESTS</span>
              </div>

              <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-[#151B2E] leading-[1.12]">
                Create Better <br />
                <span className="text-[#D71F2B]">Guest Experiences</span>
              </h2>

              <p className="text-base sm:text-lg text-[#3A435C] leading-relaxed">
                Deliver seamless stays with faster check-ins, personalized service and efficient operations that keep your guests coming back.
              </p>

              {/* Checklist Items Revealing One by One */}
              <ul className="space-y-4 pt-3">
                {[
                  "Faster check-in & check-out",
                  "Personalized guest profiles",
                  "Quick room service & dining orders",
                  "Seamless communication",
                ].map((item, idx) => (
                  <motion.li
                    key={item}
                    initial={{ x: -20 }}
                    whileInView={{ x: 0 }}
                    viewport={{ once: true, amount: "some" }}
                    transition={{
                      duration: 0.45,
                      delay: idx * 0.12,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    className="flex items-center gap-3.5 pb-3.5 border-b border-[#151B2E]/10 last:border-b-0"
                  >
                    <motion.span
                      initial={{ scale: 0.7 }}
                      whileInView={{ scale: 1 }}
                      viewport={{ once: true, amount: "some" }}
                      transition={{ duration: 0.35, delay: idx * 0.12 + 0.08 }}
                      className="w-6 h-6 rounded-full bg-[#D71F2B] text-white flex items-center justify-center shrink-0"
                    >
                      <FiCheck size={14} aria-hidden="true" />
                    </motion.span>
                    <span className="text-base font-bold text-[#151B2E]">{item}</span>
                  </motion.li>
                ))}
              </ul>

              {/* 3-Photo Guest Touchpoints Mini Visual Strip */}
              <div className="pt-4">
                <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-[#3A435C] mb-3">
                  Every Guest Touchpoint Connected
                </p>
                <div className="grid grid-cols-3 gap-3">
                  {[
                    {
                      src: "/images/gallery-spa.jpg",
                      label: "Thermal Spa",
                    },
                    {
                      src: "/images/gallery-rooftop.jpg",
                      label: "Rooftop Lounge",
                    },
                    {
                      src: "/images/showcase-suite.jpg",
                      label: "Luxury Suites",
                    },
                  ].map((thumb) => (
                    <div
                      key={thumb.label}
                      className="group relative h-24 rounded-xl overflow-hidden bg-[#151B2E] border border-[#151B2E]/10 shadow-sm"
                    >
                      <img
                        src={thumb.src}
                        alt={thumb.label}
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-108"
                      />
                      <div
                        aria-hidden="true"
                        className="absolute inset-0 bg-gradient-to-t from-[#151B2E]/85 via-[#151B2E]/15 to-transparent"
                      />
                      <span className="absolute bottom-2 left-2.5 right-2 text-[11px] font-bold text-white leading-tight truncate">
                        {thumb.label}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Right Large Suite Photo Reaching the Screen Edge + Overlapping Key-Card Review */}
            <div className="lg:col-span-7 relative lg:pl-10">
              <motion.div
                initial={{ x: 24 }}
                whileInView={{ x: 0 }}
                viewport={{ once: true, amount: "some" }}
                transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
                className="relative overflow-hidden lg:rounded-l-2xl shadow-2xl shadow-[#151B2E]/15"
              >
                <img
                  src="https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=1200&q=80"
                  alt="Luxury Hotel Room Suite"
                  className="w-full h-[380px] sm:h-[480px] lg:h-[560px] object-cover transition-transform duration-700 hover:scale-[1.03]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#151B2E]/45 via-transparent to-transparent" />
              </motion.div>

              {/* Overlapping Review Card in Signature Hotel Key-Card Shape */}
              <motion.div
                initial={{ y: 20 }}
                whileInView={{ y: 0 }}
                viewport={{ once: true, amount: "some" }}
                transition={{ duration: 0.55, delay: 0.15, ease: "easeOut" }}
                className="relative lg:absolute -mt-12 lg:mt-0 mx-4 sm:mx-6 lg:mx-0 lg:bottom-10 lg:left-0 z-10 max-w-md drop-shadow-[0_20px_35px_rgba(21,27,46,0.22)]"
              >
                <div className="p-[1px] bg-[#B98A3E]/60 keycard-shape">
                  <div className="keycard-shape bg-white p-6">
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <div className="flex items-center gap-1 text-[#B98A3E]" aria-label="5 out of 5 stars">
                        {[...Array(5)].map((_, i) => (
                          <FiStar key={i} size={16} className="fill-[#B98A3E]" aria-hidden="true" />
                        ))}
                      </div>
                      <span className="text-[#D71F2B] text-base font-bold" aria-hidden="true">
                        ›
                      </span>
                    </div>

                    <p className="text-base font-semibold text-[#151B2E] italic leading-relaxed mb-4">
                      &ldquo;Exceptional service and a beautiful stay. Highly recommended!&rdquo;
                    </p>

                    <div className="flex items-center gap-3 pt-3 border-t border-[#151B2E]/10">
                      <div className="w-10 h-10 rounded-full bg-[#F3F5F8] overflow-hidden shrink-0 border border-[#B98A3E]/50">
                        <img
                          src="https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&q=80"
                          alt="Rahul Verma"
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div>
                        <p className="font-display text-base font-bold text-[#151B2E] leading-tight">
                          Rahul Verma
                        </p>
                        <p className="text-sm text-[#3A435C]">Business Traveler</p>
                      </div>
                    </div>
                  </div>
                </div>
              </motion.div>
            </div>
          </div>
        </section>

        {/* ========================================================================= */}
        {/* 8. RESTAURANT & POS (DARK WINE SECTION + PULSING LIVE KITCHEN KEY-CARD)   */}
        {/* ========================================================================= */}
        <section className="py-16 lg:py-28 bg-[#3B0D16] text-white relative overflow-hidden">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 items-center gap-12 lg:gap-16">
              {/* Left Fine Dining Photo + Floating "Live Kitchen Orders" Key-Card */}
              <motion.div
                initial={{ x: -20 }}
                whileInView={{ x: 0 }}
                viewport={{ once: true, amount: "some" }}
                transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
                className="lg:col-span-6 relative order-2 lg:order-1"
              >
                <div className="relative p-2.5 border border-[#B98A3E]/35 rounded-2xl bg-[#2A0810]">
                  <div className="relative rounded-xl overflow-hidden">
                    <img
                      src="https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=1200&q=80"
                      alt="Hotel Fine Dining Restaurant"
                      className="w-full h-[380px] sm:h-[460px] object-cover transition-transform duration-700 hover:scale-[1.03]"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#2A0810]/65 via-transparent to-transparent" />
                  </div>
                </div>

                {/* Secondary Floating Culinary Pass Inset Photo */}
                <motion.div
                  initial={{ y: -12 }}
                  whileInView={{ y: 0 }}
                  viewport={{ once: true, amount: "some" }}
                  transition={{ duration: 0.55, delay: 0.1 }}
                  className="hidden sm:block absolute -top-6 -right-4 z-10 w-44 rounded-xl overflow-hidden border border-[#B98A3E]/70 shadow-2xl shadow-black/50 bg-[#2A0810]"
                >
                  <img
                    src="/images/workflow-kitchen.jpg"
                    alt="Chef culinary pass plating dinner service"
                    className="w-full h-28 object-cover transition-transform duration-500 hover:scale-105"
                  />
                  <div className="px-3 py-1.5 bg-[#2A0810] text-center">
                    <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#E6C280]">
                      KDS Culinary Pass
                    </span>
                  </div>
                </motion.div>

                {/* Floating Key-Card: Live Kitchen Orders with Soft Pulsing Live Dot */}
                <motion.div
                  initial={{ y: 18 }}
                  whileInView={{ y: 0 }}
                  viewport={{ once: true, amount: "some" }}
                  transition={{ duration: 0.55, delay: 0.15 }}
                  className="relative sm:absolute -mt-10 sm:mt-0 mx-4 sm:mx-0 sm:bottom-8 sm:left-8 sm:right-auto z-10 sm:max-w-sm drop-shadow-[0_20px_35px_rgba(0,0,0,0.45)]"
                >
                  <div className="p-[1px] bg-[#B98A3E]/70 keycard-shape">
                    <div className="keycard-shape bg-white text-[#151B2E] p-5 flex items-center justify-between gap-4">
                      <div className="flex items-start gap-3.5">
                        <div className="w-11 h-11 rounded-lg bg-[#3B0D16] text-[#E6C280] flex items-center justify-center shrink-0">
                          <MdOutlineSoupKitchen size={24} aria-hidden="true" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="relative flex h-2.5 w-2.5 shrink-0" aria-hidden="true">
                              <span className="hp-live-ring absolute inline-flex h-full w-full rounded-full bg-emerald-500" />
                              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500" />
                            </span>
                            <p className="font-display text-base font-bold text-[#151B2E]">
                              Live Kitchen Orders
                            </p>
                          </div>
                          <p className="text-sm text-[#3A435C] mt-1 leading-snug">
                            Orders synced directly from POS to kitchen display.
                          </p>
                        </div>
                      </div>
                      <div
                        aria-hidden="true"
                        className="w-7 h-7 rounded-full bg-[#D71F2B]/10 text-[#D71F2B] flex items-center justify-center text-base shrink-0 font-bold"
                      >
                        ›
                      </div>
                    </div>
                  </div>
                </motion.div>
              </motion.div>

              {/* Right Copy */}
              <div className="lg:col-span-6 space-y-6 order-1 lg:order-2">
                <div className="inline-flex items-center gap-2.5 text-sm font-bold uppercase tracking-[0.18em] text-[#E6C280]">
                  <span className="h-px w-8 bg-[#B98A3E]" aria-hidden="true" />
                  <span>🍽️ RESTAURANT &amp; POS</span>
                </div>

                <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-white leading-[1.12]">
                  Powerful <span className="text-[#E6C280]">Restaurant</span> <br />
                  Management
                </h2>

                <p className="text-base sm:text-lg text-white/85 leading-relaxed">
                  Manage your in-house restaurant with a modern POS system. From table orders to kitchen display, everything works together seamlessly.
                </p>

                {/* Checkpoints */}
                <ul className="space-y-4 pt-2">
                  {[
                    "Table management & reservations",
                    "Digital menu & KOT integration",
                    "Real-time kitchen order display",
                    "Multiple payment options",
                  ].map((item) => (
                    <li key={item} className="flex items-center gap-3.5">
                      <span className="w-6 h-6 rounded-full bg-[#D71F2B] text-white flex items-center justify-center shrink-0">
                        <FiCheck size={14} aria-hidden="true" />
                      </span>
                      <span className="text-base font-semibold text-white">{item}</span>
                    </li>
                  ))}
                </ul>

                <div className="pt-4">
                  <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} className="inline-block">
                    <a
                      href="#pricing"
                      className="focus-on-dark inline-flex items-center gap-2.5 px-7 py-4 rounded-lg text-base font-bold text-[#151B2E] bg-white hover:bg-[#F3F5F8] transition-colors shadow-lg shadow-black/25"
                    >
                      <span>Explore Restaurant Features</span>
                      <FiPlus size={18} aria-hidden="true" />
                    </a>
                  </motion.div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ========================================================================= */}
        {/* EXTRA SECTION 1: HOSPITALITY FORMATS SHOWCASE (INTERACTIVE + 4 PHOTOS)    */}
        {/* ========================================================================= */}
        <HospitalityShowcaseSection />

        {/* ========================================================================= */}
        {/* EXTRA SECTION 2: 3-STEP OPERATIONAL WORKFLOW (DARK INK EDITORIAL)         */}
        {/* ========================================================================= */}
        <SeamlessWorkflowSection />

        {/* ========================================================================= */}
        {/* 9. PRICING SECTION (RAISED KEY-CARD PROFESSIONAL + ALIGNED ROWS/BUTTONS)  */}
        {/* ========================================================================= */}
        <section id="pricing" className="py-16 lg:py-32 bg-[#F3F5F8]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center max-w-2xl mx-auto mb-16">
              <div className="inline-flex items-center gap-2.5 text-sm font-bold uppercase tracking-[0.18em] text-[#B98A3E] mb-4">
                <span className="h-px w-8 bg-[#B98A3E]" aria-hidden="true" />
                <span>💳 SIMPLE PRICING</span>
                <span className="h-px w-8 bg-[#B98A3E]" aria-hidden="true" />
              </div>

              <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-[#151B2E] leading-[1.12]">
                Choose the Plan That Fits Your Hotel
              </h2>

              <p className="text-base sm:text-lg text-[#3A435C] mt-4 leading-relaxed">
                Transparent pricing with no hidden charges. Scale as you grow.
              </p>
            </div>

            {/* 3 Pricing Cards with Aligned Headers, Feature Rows, and Buttons */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-stretch max-w-6xl mx-auto">
              {/* Starter Plan */}
              <motion.div
                initial={{ y: 16 }}
                whileInView={{ y: 0 }}
                viewport={{ once: true, amount: "some" }}
                transition={{ duration: 0.45 }}
                className="bg-white rounded-2xl border border-[#151B2E]/12 shadow-sm flex flex-col overflow-hidden"
              >
                <div className="p-8 min-h-[248px] flex flex-col justify-between border-b border-[#151B2E]/10 bg-white">
                  <div>
                    <h3 className="font-display text-2xl font-bold text-[#151B2E]">Starter</h3>
                    <p className="text-base text-[#3A435C] mt-1">Perfect for small hotels</p>
                  </div>

                  <div className="pt-6 flex items-baseline gap-1.5">
                    <span className="font-display text-4xl sm:text-[42px] font-bold text-[#151B2E] tabular-nums">
                      <span className="rupee-glyph">₹</span>2,999
                    </span>
                    <span className="text-[#3A435C] text-base font-semibold">/month</span>
                  </div>
                </div>

                <div className="p-8 flex-1 flex flex-col justify-between">
                  <ul className="divide-y divide-[#151B2E]/10">
                    {[
                      "Up to 50 rooms",
                      "Core modules",
                      "Basic reporting",
                      "Email support",
                    ].map((feat) => (
                      <li
                        key={feat}
                        className="min-h-[48px] py-3 flex items-center gap-3 text-base font-medium text-[#151B2E]"
                      >
                        <FiCheck className="text-[#D71F2B] shrink-0" size={18} aria-hidden="true" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>

                  <div className="pt-8 mt-auto">
                    <Link
                      href="/user/login"
                      className="w-full block py-3.5 text-center text-base font-bold text-[#151B2E] bg-[#F3F5F8] hover:bg-[#151B2E] hover:text-white border border-[#151B2E]/20 rounded-lg transition-colors duration-200"
                    >
                      Get Started
                    </Link>
                  </div>
                </div>
              </motion.div>

              {/* Professional Plan: Raised, Signature Hotel Key-Card Shape, Red Header, Most Popular Ribbon */}
              <motion.div
                initial={{ y: 24 }}
                whileInView={{ y: 0 }}
                viewport={{ once: true, amount: "some" }}
                transition={{ duration: 0.5, delay: 0.08 }}
                className="lg:-translate-y-4 drop-shadow-[0_24px_45px_rgba(59,13,22,0.18)] flex flex-col"
              >
                <div className="p-[1.5px] bg-[#D71F2B] keycard-shape-lg flex-1 flex flex-col">
                  <div className="keycard-shape-lg bg-white flex-1 flex flex-col overflow-hidden">
                    {/* Red Header with Most Popular Ribbon */}
                    <div className="relative bg-[#D71F2B] text-white p-8 min-h-[248px] flex flex-col justify-between">
                      {/* Most Popular Ribbon */}
                      <div className="inline-flex items-center gap-2 self-start bg-[#3B0D16] text-[#E6C280] px-3.5 py-1 text-xs font-extrabold uppercase tracking-[0.18em] mb-4 border-l-2 border-[#B98A3E]">
                        <span>Most Popular</span>
                      </div>

                      <div>
                        <h3 className="font-display text-2xl font-bold text-white">
                          Professional
                        </h3>
                        <p className="text-base text-white/90 mt-1">
                          For growing hotels &amp; resorts
                        </p>
                      </div>

                      <div className="pt-5 flex items-baseline gap-1.5">
                        <span className="font-display text-4xl sm:text-[42px] font-bold text-white tabular-nums">
                          <span className="rupee-glyph">₹</span>5,999
                        </span>
                        <span className="text-white/90 text-base font-semibold">/month</span>
                      </div>
                    </div>

                    {/* Features & CTA */}
                    <div className="p-8 flex-1 flex flex-col justify-between bg-white">
                      <ul className="divide-y divide-[#151B2E]/10">
                        {[
                          "Up to 200 rooms",
                          "All modules included",
                          "Advanced analytics",
                          "Multi-branch support",
                          "Priority support",
                        ].map((feat) => (
                          <li
                            key={feat}
                            className="min-h-[48px] py-3 flex items-center gap-3 text-base font-semibold text-[#151B2E]"
                          >
                            <FiCheck className="text-[#D71F2B] shrink-0" size={18} aria-hidden="true" />
                            <span>{feat}</span>
                          </li>
                        ))}
                      </ul>

                      <div className="pt-8 mt-auto">
                        <Link
                          href="/user/login"
                          className="w-full block py-3.5 text-center text-base font-bold text-white bg-[#D71F2B] hover:bg-[#B81722] rounded-lg transition-colors duration-200 shadow-lg shadow-[#D71F2B]/25"
                        >
                          Get Started
                        </Link>
                      </div>
                    </div>
                  </div>
                </div>
              </motion.div>

              {/* Enterprise Plan */}
              <motion.div
                initial={{ y: 16 }}
                whileInView={{ y: 0 }}
                viewport={{ once: true, amount: "some" }}
                transition={{ duration: 0.45, delay: 0.14 }}
                className="bg-white rounded-2xl border border-[#151B2E]/12 shadow-sm flex flex-col overflow-hidden"
              >
                <div className="p-8 min-h-[248px] flex flex-col justify-between border-b border-[#151B2E]/10 bg-white">
                  <div>
                    <h3 className="font-display text-2xl font-bold text-[#151B2E]">Enterprise</h3>
                    <p className="text-base text-[#3A435C] mt-1">
                      For large chains &amp; custom needs
                    </p>
                  </div>

                  <div className="pt-6">
                    <span className="font-display text-3xl sm:text-4xl font-bold text-[#151B2E]">
                      Custom Pricing
                    </span>
                  </div>
                </div>

                <div className="p-8 flex-1 flex flex-col justify-between">
                  <ul className="divide-y divide-[#151B2E]/10">
                    {[
                      "Unlimited rooms",
                      "Custom integrations",
                      "Dedicated account manager",
                      "24/7 support",
                      "SLA & on-premise options",
                    ].map((feat) => (
                      <li
                        key={feat}
                        className="min-h-[48px] py-3 flex items-center gap-3 text-base font-medium text-[#151B2E]"
                      >
                        <FiCheck className="text-[#D71F2B] shrink-0" size={18} aria-hidden="true" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>

                  <div className="pt-8 mt-auto">
                    <Link
                      href="/user/login"
                      className="w-full block py-3.5 text-center text-base font-bold text-[#151B2E] bg-[#F3F5F8] hover:bg-[#151B2E] hover:text-white border border-[#151B2E]/20 rounded-lg transition-colors duration-200"
                    >
                      Contact Sales
                    </Link>
                  </div>
                </div>
              </motion.div>
            </div>
          </div>
        </section>

        {/* ========================================================================= */}
        {/* EXTRA SECTION 3: HOTELIER STORIES & CURATED SPACES GALLERY (LIGHTBOX)     */}
        {/* ========================================================================= */}
        <HotelierGallerySection />

        {/* ========================================================================= */}
        {/* 10. FINAL CTA (FULL-WIDTH PHOTO WITH WINE OVERLAY & SLOW PARALLAX)        */}
        {/* ========================================================================= */}
        <ParallaxCtaBanner imageUrl="https://images.unsplash.com/photo-1571896349842-33c89424de2d?auto=format&fit=crop&w=1600&q=80">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center text-white space-y-6">
            <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight leading-[1.12]">
              Join Hundreds of Hotels Already Growing with RazeHost
            </h2>

            <p className="text-base sm:text-lg lg:text-xl text-white/90 max-w-2xl mx-auto leading-relaxed">
              Streamline your operations, increase revenue and deliver unforgettable guest experiences.
            </p>

            <div className="flex flex-wrap items-center justify-center gap-4 pt-4">
              <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}>
                <Link
                  href="/user/login"
                  className="focus-on-dark inline-flex items-center gap-2.5 px-8 py-4 rounded-lg text-base font-bold text-white bg-[#D71F2B] hover:bg-[#B81722] transition-colors shadow-2xl shadow-black/35"
                >
                  <span>Start Free Demo</span>
                  <FiArrowRight size={18} aria-hidden="true" />
                </Link>
              </motion.div>

              <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}>
                <Link
                  href="/user/login"
                  className="focus-on-dark inline-flex items-center justify-center px-8 py-4 rounded-lg text-base font-bold text-white bg-white/10 hover:bg-white hover:text-[#151B2E] border border-white/45 backdrop-blur-md transition-colors"
                >
                  Contact Sales
                </Link>
              </motion.div>
            </div>
          </div>
        </ParallaxCtaBanner>

        {/* ========================================================================= */}
        {/* 11. FOOTER (DARK INK + LUXURY ARCHITECTURAL BACKDROP & CLEAR COLUMNS)     */}
        {/* ========================================================================= */}
        <footer className="relative bg-[#151B2E] text-white pt-16 lg:pt-24 pb-12 overflow-hidden">
          {/* Subtle Architectural Luxury Hotel Night Backdrop */}
          <img
            src="/images/footer-hotel.jpg"
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-28"
          />
          {/* Deep dark ink gradient overlay keeping all links and icons crisp */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#151B2E] via-[#151B2E]/88 to-[#151B2E]/78"
          />
          {/* Subtle brass architectural top accent rule */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#B98A3E]/65 to-transparent"
          />

          <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-10 lg:gap-8 mb-14">
              {/* Col 1: Brand & Social */}
              <div className="sm:col-span-2 lg:col-span-5 space-y-5">
                <Link href="/" className="focus-on-dark inline-flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-[#D71F2B] flex items-center justify-center text-white">
                    <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M19 2H5C3.89543 2 3 2.89543 3 4V20C3 21.1046 3.89543 22 5 22H19C20.1046 22 21 21.1046 21 20V4C21 2.89543 20.1046 2 19 2ZM7 6H9V8H7V6ZM7 10H9V12H7V10ZM7 14H9V16H7V14ZM17 18H7V20H17V18ZM17 16H15V14H17V16ZM17 12H15V10H17V12ZM17 8H15V6H17V8ZM13 6H11V8H13V6ZM13 10H11V12H13V10ZM13 14H11V16H13V14Z" />
                    </svg>
                  </div>
                  <span className="font-display text-2xl font-bold text-white">
                    Raze<span className="text-[#FF5A65]">Host</span>
                  </span>
                </Link>

                <p className="text-base text-white/80 max-w-sm leading-relaxed">
                  A complete hotel management solution for modern hospitality businesses.
                </p>

                {/* Visible High-Contrast Social Icons */}
                <div className="flex items-center gap-3 pt-2">
                  <motion.a
                    whileHover={{ y: -2 }}
                    href="#"
                    className="focus-on-dark w-10 h-10 rounded-full bg-white/10 hover:bg-[#D71F2B] border border-white/20 hover:border-[#D71F2B] text-white flex items-center justify-center transition-colors"
                    aria-label="X (Twitter)"
                  >
                    <FaXTwitter size={16} />
                  </motion.a>
                  <motion.a
                    whileHover={{ y: -2 }}
                    href="#"
                    className="focus-on-dark w-10 h-10 rounded-full bg-white/10 hover:bg-[#D71F2B] border border-white/20 hover:border-[#D71F2B] text-white flex items-center justify-center transition-colors"
                    aria-label="LinkedIn"
                  >
                    <FaLinkedinIn size={16} />
                  </motion.a>
                  <motion.a
                    whileHover={{ y: -2 }}
                    href="#"
                    className="focus-on-dark w-10 h-10 rounded-full bg-white/10 hover:bg-[#D71F2B] border border-white/20 hover:border-[#D71F2B] text-white flex items-center justify-center transition-colors"
                    aria-label="YouTube"
                  >
                    <FaYoutube size={16} />
                  </motion.a>
                </div>
              </div>

              {/* Col 2: Product */}
              <div className="lg:col-span-2">
                <h4 className="font-display text-sm font-bold uppercase tracking-[0.18em] text-[#E6C280] mb-5">
                  Product
                </h4>
                <ul className="space-y-3 text-base font-medium text-white/85">
                  <li>
                    <a href="#features" className="focus-on-dark hover:text-white transition-colors">
                      Features
                    </a>
                  </li>
                  <li>
                    <a href="#pricing" className="focus-on-dark hover:text-white transition-colors">
                      Pricing
                    </a>
                  </li>
                  <li>
                    <a href="#" className="focus-on-dark hover:text-white transition-colors">
                      Integrations
                    </a>
                  </li>
                  <li>
                    <a href="#" className="focus-on-dark hover:text-white transition-colors">
                      What&apos;s New
                    </a>
                  </li>
                </ul>
              </div>

              {/* Col 3: Solutions */}
              <div className="lg:col-span-2">
                <h4 className="font-display text-sm font-bold uppercase tracking-[0.18em] text-[#E6C280] mb-5">
                  Solutions
                </h4>
                <ul className="space-y-3 text-base font-medium text-white/85">
                  <li>
                    <a href="#" className="focus-on-dark hover:text-white transition-colors">
                      Hotels
                    </a>
                  </li>
                  <li>
                    <a href="#" className="focus-on-dark hover:text-white transition-colors">
                      Resorts
                    </a>
                  </li>
                  <li>
                    <a href="#" className="focus-on-dark hover:text-white transition-colors">
                      Restaurant Chains
                    </a>
                  </li>
                  <li>
                    <a href="#" className="focus-on-dark hover:text-white transition-colors">
                      Multi-Branch
                    </a>
                  </li>
                </ul>
              </div>

              {/* Col 4: Resources */}
              <div className="lg:col-span-3">
                <h4 className="font-display text-sm font-bold uppercase tracking-[0.18em] text-[#E6C280] mb-5">
                  Resources
                </h4>
                <ul className="space-y-3 text-base font-medium text-white/85">
                  <li>
                    <a href="#" className="focus-on-dark hover:text-white transition-colors">
                      Blog
                    </a>
                  </li>
                  <li>
                    <a href="#" className="focus-on-dark hover:text-white transition-colors">
                      Help Center
                    </a>
                  </li>
                  <li>
                    <a href="#" className="focus-on-dark hover:text-white transition-colors">
                      Documentation
                    </a>
                  </li>
                  <li>
                    <a href="#" className="focus-on-dark hover:text-white transition-colors">
                      Community
                    </a>
                  </li>
                </ul>
              </div>
            </div>

            {/* Bottom Copyright, Legal & Language Selector */}
            <div className="border-t border-white/15 pt-8 flex flex-col md:flex-row items-center justify-between gap-5 text-sm sm:text-base text-white/80">
              <p>© 2026 RazeHost. All rights reserved.</p>

              <div className="flex flex-wrap items-center justify-center gap-6">
                <a href="#" className="focus-on-dark hover:text-white transition-colors">
                  Privacy Policy
                </a>
                <a href="#" className="focus-on-dark hover:text-white transition-colors">
                  Terms of Service
                </a>
                <a href="#" className="focus-on-dark hover:text-white transition-colors">
                  Cookies
                </a>

                <div className="relative group">
                  <button
                    type="button"
                    aria-haspopup="true"
                    aria-label="Language selector"
                    className="focus-on-dark flex items-center gap-2 px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/15 border border-white/20 text-white font-semibold cursor-pointer transition-colors"
                  >
                    <FiGlobe size={15} aria-hidden="true" />
                    <span>English</span>
                    <FiChevronDown
                      size={14}
                      aria-hidden="true"
                      className="transition-transform duration-200 group-hover:rotate-180 group-focus-within:rotate-180"
                    />
                  </button>
                  <div className="invisible opacity-0 translate-y-1 group-hover:visible group-hover:opacity-100 group-hover:translate-y-0 group-focus-within:visible group-focus-within:opacity-100 group-focus-within:translate-y-0 transition-all duration-200 absolute right-0 bottom-full pb-2 w-36">
                    <div className="rounded-lg bg-white text-[#151B2E] border border-[#151B2E]/15 shadow-xl p-1.5 text-sm font-semibold">
                      <span className="flex items-center justify-between px-3 py-2 rounded-md bg-[#F3F5F8] text-[#151B2E]">
                        <span>English</span>
                        <FiCheck size={14} className="text-[#D71F2B]" aria-hidden="true" />
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </footer>
      </div>
    </MotionConfig>
  );
}
