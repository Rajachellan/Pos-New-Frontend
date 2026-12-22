"use client"

import React, { useState, useEffect } from 'react'

import Link from 'next/link';
import { FiEye, FiEyeOff, FiLock, FiArrowLeft, FiAlertCircle, FiX, FiShield } from "react-icons/fi";
import api from '@/src/app/services/api';

import { useRouter } from 'next/navigation';
import { AxiosError } from 'axios';
import { useAuth } from '@/src/app/context/AuthContext';

function LoginPage() {

  const [eyeOpen, setEyeOpen] = useState(false);

  const [email, setEmail] = useState<string>("")
  const [password, setPassword] = useState<string>("")

  const [loading, setLoading] = useState(false)
  const [sessionExpiredMsg, setSessionExpiredMsg] = useState<string | null>(null)

  const router = useRouter()
  const { loginUser } = useAuth()

  useEffect(() => {
    if (typeof window === "undefined") return;
    const storedMsg = sessionStorage.getItem("pos_session_expired_msg");
    if (storedMsg) {
      setSessionExpiredMsg(storedMsg);
      sessionStorage.removeItem("pos_session_expired_msg");
    } else if (window.location.search.includes("expired=1")) {
      setSessionExpiredMsg("Your session has expired. Please sign in again.");
    }
  }, []);

  async function loginFun(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setLoading(true)
    try {
      const res = await api.post('/user/login', { email, password })
      loginUser(res.data)
      setEmail("")
      setPassword("")
    }
    catch (err) {
      const error = err as AxiosError<{ message?: string }>;
      alert(
        error.response?.data?.message ||
        error.message ||
        "Login failed. Please try again."
      )
    }
    finally {
      setLoading(false)
    }
  }

  return (
    <section className="hotelpro-landing min-h-screen bg-[#F3F5F8] px-4 py-6 sm:px-6 sm:py-10 lg:px-8 flex flex-col justify-center relative overflow-hidden">
      {/* Subtle architectural background accents */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-40 -right-40 w-[520px] h-[520px] rounded-full bg-[#3B0D16]/[0.04] blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-40 -left-40 w-[480px] h-[480px] rounded-full bg-[#B98A3E]/[0.07] blur-3xl"
      />

      {/* Top Navigation Utility Bar */}
      <div className="relative z-10 mx-auto w-full max-w-5xl mb-5 flex items-center justify-between gap-4">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-sm font-bold text-[#151B2E] hover:text-[#D71F2B] transition-colors bg-white px-4 py-2.5 rounded-lg border border-[#151B2E]/12 hover:border-[#D71F2B]/40 shadow-2xs"
        >
          <FiArrowLeft size={16} aria-hidden="true" />
          <span>Back to Home</span>
        </Link>

        <div className="hidden sm:flex items-center gap-2.5">
          <span className="h-px w-6 bg-[#B98A3E]" aria-hidden="true" />
          <span className="text-xs font-bold text-[#3A435C] uppercase tracking-[0.2em]">
            RazeHost Cloud POS
          </span>
        </div>
      </div>

      {/* Main Split Luxury Card */}
      <div className="relative z-10 mx-auto flex w-full max-w-5xl items-center justify-center">
        <div className="grid w-full overflow-hidden rounded-2xl border border-[#151B2E]/12 bg-white shadow-[0_28px_70px_-15px_rgba(21,27,46,0.18)] lg:grid-cols-12">
          {/* Left Luxury Hospitality Showcase Panel */}
          <div className="lg:col-span-6 relative min-h-[300px] sm:min-h-[360px] lg:min-h-[600px] bg-[#151B2E] p-7 sm:p-10 lg:p-12 text-white flex flex-col justify-between overflow-hidden">
            {/* Full-bleed Archway Hotel Lobby Image */}
            <img
              src="/images/login-hotel.jpg"
              alt="Luxury RazeHost Lobby Archway"
              className="absolute inset-0 h-full w-full object-cover object-center"
            />
            {/* Rich ink-to-wine editorial scrims for clear contrast */}
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-b from-[#151B2E]/88 via-[#3B0D16]/45 to-[#151B2E]/95"
            />
            {/* Subtle inset brass architectural border */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-4 rounded-xl border border-[#B98A3E]/30"
            />

            {/* Top Brand & Copy */}
            <div className="relative z-10">
              <Link href="/" className="focus-on-dark inline-flex items-center gap-2.5 mb-8">
                <div className="w-9 h-9 rounded-lg bg-[#D71F2B] flex items-center justify-center text-white shadow-md shadow-black/25">
                  <svg className="w-4.5 h-4.5 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M19 2H5C3.89543 2 3 2.89543 3 4V20C3 21.1046 3.89543 22 5 22H19C20.1046 22 21 21.1046 21 20V4C21 2.89543 20.1046 2 19 2ZM7 6H9V8H7V6ZM7 10H9V12H7V10ZM7 14H9V16H7V14ZM17 18H7V20H17V18ZM17 16H15V14H17V16ZM17 12H15V10H17V12ZM17 8H15V6H17V8ZM13 6H11V8H13V6ZM13 10H11V12H13V10ZM13 14H11V16H13V14Z" />
                  </svg>
                </div>
                <span className="font-display text-xl font-bold tracking-tight text-white">
                  Raze<span className="text-[#FF5A65]">Host</span>
                </span>
              </Link>

              <div className="flex items-center gap-2.5 mb-3">
                <span className="h-px w-7 bg-[#B98A3E]" aria-hidden="true" />
                <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#E6C280]">
                  Hotel Management System
                </p>
              </div>

              <h1 className="font-display text-3xl sm:text-4xl lg:text-[42px] font-bold leading-[1.1] tracking-tight text-white">
                Manage your hotel with confidence.
              </h1>

              <p className="mt-4 max-w-sm text-base leading-relaxed text-white/88">
                Access your branch operations, live tables, dining areas, and staff from one secure dashboard.
              </p>
            </div>

            {/* Bottom Security Meta */}
            <div className="relative z-10 pt-5 mt-8 border-t border-white/20 flex items-center justify-between gap-3 text-sm text-white/90">
              <span className="inline-flex items-center gap-2 font-medium">
                <FiShield size={15} className="text-[#E6C280]" aria-hidden="true" />
                <span>Authorized Personnel Only</span>
              </span>
              <span className="text-xs bg-[#151B2E]/75 backdrop-blur-sm px-3 py-1 rounded-md border border-[#B98A3E]/45 font-bold text-[#E6C280] tracking-wide">
                256-bit SSL
              </span>
            </div>
          </div>

          {/* Right Sign-In Form Panel */}
          <div className="lg:col-span-6 flex flex-col justify-center px-6 py-10 sm:px-12 lg:px-14 bg-white">
            <div className="mb-8">
              <div className="inline-flex items-center gap-2.5 text-xs font-bold uppercase tracking-[0.2em] text-[#B98A3E]">
                <span className="h-px w-6 bg-[#B98A3E]" aria-hidden="true" />
                <span>Secure Access</span>
              </div>

              <h2 className="font-display mt-3 text-3xl sm:text-4xl font-bold text-[#151B2E] tracking-tight">
                Welcome back
              </h2>

              <p className="mt-2 text-base text-[#3A435C]">
                Sign in with your organization credentials.
              </p>
            </div>

            {sessionExpiredMsg && (
              <div
                role="alert"
                className="mb-6 flex items-start justify-between gap-3 rounded-xl border border-[#B98A3E]/45 bg-[#FFFBF2] px-4 py-3.5 text-sm font-semibold text-[#3B0D16]"
              >
                <div className="flex items-start gap-2.5">
                  <FiAlertCircle size={18} className="mt-0.5 shrink-0 text-[#B98A3E]" aria-hidden="true" />
                  <span>{sessionExpiredMsg}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setSessionExpiredMsg(null)}
                  className="text-[#3A435C] hover:text-[#151B2E] transition cursor-pointer shrink-0 p-0.5"
                  aria-label="Dismiss"
                >
                  <FiX size={16} />
                </button>
              </div>
            )}

            <form className="flex flex-col gap-5" onSubmit={loginFun}>
              <div>
                <label
                  htmlFor="email"
                  className="mb-2 block text-sm font-bold text-[#151B2E]"
                >
                  Email address or Username
                </label>

                <input
                  id="email"
                  type="text"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="Enter email or username"
                  autoComplete="username"
                  required
                  className="w-full rounded-lg border border-[#151B2E]/20 bg-[#F3F5F8]/55 px-4 py-3.5 text-base text-[#151B2E] placeholder:text-[#3A435C]/70 outline-none transition-all focus:bg-white focus:border-[#D71F2B] focus:ring-2 focus:ring-[#D71F2B]/15"
                />
              </div>

              <div>
                <label
                  htmlFor="password"
                  className="mb-2 block text-sm font-bold text-[#151B2E]"
                >
                  Password
                </label>

                <div className="relative">
                  <FiLock
                    size={17}
                    aria-hidden="true"
                    className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#3A435C]"
                  />

                  <input
                    id="password"
                    type={eyeOpen ? "text" : "password"}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="Enter your password"
                    autoComplete="current-password"
                    required
                    className="w-full rounded-lg border border-[#151B2E]/20 bg-[#F3F5F8]/55 py-3.5 pl-11 pr-12 text-base text-[#151B2E] placeholder:text-[#3A435C]/70 outline-none transition-all focus:bg-white focus:border-[#D71F2B] focus:ring-2 focus:ring-[#D71F2B]/15"
                  />

                  <button
                    type="button"
                    onClick={() => setEyeOpen((current) => !current)}
                    aria-label={eyeOpen ? "Hide password" : "Show password"}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 p-1 text-[#3A435C] transition hover:text-[#D71F2B] cursor-pointer"
                  >
                    {eyeOpen ? <FiEyeOff size={19} /> : <FiEye size={19} />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="mt-3 w-full rounded-lg bg-[#D71F2B] hover:bg-[#B81722] px-5 py-4 text-base font-bold text-white shadow-lg shadow-[#D71F2B]/25 transition-all duration-200 hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0 cursor-pointer"
              >
                {loading ? "Signing in..." : "Login Here"}
              </button>
            </form>
          </div>
        </div>
      </div>
    </section>
  )
}

export default LoginPage
