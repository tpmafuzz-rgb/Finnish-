import { useState } from "react";
import { ArrowRight, Calendar, Clock, BookOpen, Volume2 } from "lucide-react";
import { DailyMinutesOption, LearnerProfile } from "../types";
import { FinnishFlagMark } from "./FinnishFlagMark";

interface OnboardingProps {
  initialProfile: LearnerProfile;
  onComplete: (profile: LearnerProfile) => void;
}

export function Onboarding({ initialProfile, onComplete }: OnboardingProps) {
  const [dailyMinutes, setDailyMinutes] = useState<DailyMinutesOption>(
    initialProfile.dailyMinutes || 20
  );
  const [unsureDate, setUnsureDate] = useState<boolean>(
    initialProfile.moveDate === null
  );
  const [moveDate, setMoveDate] = useState<string>(
    initialProfile.moveDate || ""
  );

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    onComplete({
      ...initialProfile,
      onboarded: true,
      dailyMinutes,
      moveDate: unsureDate || !moveDate ? null : moveDate,
      createdAt: initialProfile.createdAt || new Date().toISOString(),
    });
  }

  return (
    <div className="min-h-screen finland-bg-gradient text-[#0B1E36] flex flex-col justify-center py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        {/* Left column: Siniristilippu blue & snow welcome */}
        <div className="lg:col-span-6 flex flex-col justify-between rounded-2xl border border-[#D9E2EE] bg-white overflow-hidden">
          <div className="relative h-56 sm:h-64 w-full bg-[#EDF2F8]">
            <img
              src="/src/assets/images/hero_helsinki_campus_1796657883984.jpg"
              alt="Sunlit Finnish university campus courtyard with birch trees"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#001D44]/90 via-[#002F6C]/45 to-transparent flex items-end p-6">
              <div className="space-y-2">
                <div className="inline-flex items-center gap-2 text-xs font-medium text-white/90">
                  <FinnishFlagMark className="w-6 h-[15px] border-white/40" />
                  <span>Finnish First Steps · Beginner Companion</span>
                </div>
                <h1 className="text-2xl sm:text-3xl font-semibold text-white leading-tight">
                  Tervetuloa Suomeen — a calm start in Finnish
                </h1>
              </div>
            </div>
          </div>

          <div className="p-6 space-y-5 flex-1 flex flex-col justify-between">
            <div className="space-y-3">
              <p className="text-base text-slate-700 leading-relaxed">
                Congratulations on your student visa. This app teaches{" "}
                <strong className="font-semibold text-[#0B1E36]">
                  Finnish through clear English
                </strong>
                , starting from absolute zero and building toward practical everyday communication.
              </p>
              <p className="text-sm text-slate-600 leading-relaxed">
                Nobody becomes fluent in one month—and you do not need to. Your 28-day plan gives you a steady, confident foundation for arriving, campus life, cafés, transit, and speaking with roommates.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-4 border-t border-[#D9E2EE]">
              <div className="flex items-start gap-2.5">
                <Volume2 className="h-4 w-4 text-[#002F6C] shrink-0 mt-0.5" />
                <p className="text-xs text-slate-600 leading-relaxed">
                  Pronunciation first: master <span className="font-semibold text-[#0B1E36]">ä, ö</span>, vowel length, and word stress.
                </p>
              </div>
              <div className="flex items-start gap-2.5">
                <BookOpen className="h-4 w-4 text-[#002F6C] shrink-0 mt-0.5" />
                <p className="text-xs text-slate-600 leading-relaxed">
                  No timers, no penalties, and no personal passport or visa details needed.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Right column: Setup form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-6 rounded-2xl border border-[#D9E2EE] bg-white p-6 sm:p-8 flex flex-col justify-between space-y-6"
        >
          <div className="space-y-6">
            <div>
              <h2 className="text-xl sm:text-2xl font-semibold text-[#0B1E36]">
                Set up your beginner plan
              </h2>
              <p className="text-sm text-slate-600 mt-1">
                You can adjust your daily pace, skip lessons, or reorder days anytime.
              </p>
            </div>

            {/* Study time choice */}
            <fieldset className="space-y-3">
              <legend className="flex items-center gap-2 text-sm font-semibold text-[#0B1E36]">
                <Clock className="h-4 w-4 text-[#002F6C]" />
                <span>How many minutes can you study each day?</span>
              </legend>
              <div className="grid grid-cols-3 gap-3">
                {([15, 20, 30] as DailyMinutesOption[]).map((mins) => {
                  const selected = dailyMinutes === mins;
                  return (
                    <button
                      key={mins}
                      type="button"
                      onClick={() => setDailyMinutes(mins)}
                      aria-pressed={selected}
                      className={`min-h-[68px] rounded-xl border p-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#002F6C] ${
                        selected
                          ? "border-[#002F6C] bg-[#002F6C] text-white"
                          : "border-[#D9E2EE] bg-white text-[#0B1E36] hover:border-[#002F6C]/40"
                      }`}
                    >
                      <span className="block font-mono-nums text-lg font-semibold">
                        {mins} min
                      </span>
                      <span
                        className={`block text-xs mt-0.5 ${
                          selected ? "text-white/80" : "text-slate-600"
                        }`}
                      >
                        {mins === 15
                          ? "Light & steady"
                          : mins === 20
                          ? "Balanced"
                          : "Extra practice"}
                      </span>
                    </button>
                  );
                })}
              </div>
            </fieldset>

            {/* Target move date */}
            <fieldset className="space-y-3">
              <legend className="flex items-center gap-2 text-sm font-semibold text-[#0B1E36]">
                <Calendar className="h-4 w-4 text-[#002F6C]" />
                <span>When do you plan to move to Finland?</span>
              </legend>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setUnsureDate(false)}
                  aria-pressed={!unsureDate}
                  className={`min-h-[44px] rounded-lg border px-4 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                    !unsureDate
                      ? "border-[#002F6C] bg-[#EDF2F8] text-[#002F6C] font-semibold"
                      : "border-[#D9E2EE] bg-white text-slate-700 hover:bg-[#F5F8FC]"
                  }`}
                >
                  Choose a target date
                </button>
                <button
                  type="button"
                  onClick={() => setUnsureDate(true)}
                  aria-pressed={unsureDate}
                  className={`min-h-[44px] rounded-lg border px-4 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                    unsureDate
                      ? "border-[#002F6C] bg-[#EDF2F8] text-[#002F6C] font-semibold"
                      : "border-[#D9E2EE] bg-white text-slate-700 hover:bg-[#F5F8FC]"
                  }`}
                >
                  I’m not sure yet
                </button>
              </div>

              {!unsureDate && (
                <div className="pt-1">
                  <label htmlFor="move-date" className="sr-only">
                    Target move date
                  </label>
                  <input
                    id="move-date"
                    type="date"
                    value={moveDate}
                    onChange={(e) => setMoveDate(e.target.value)}
                    className="w-full min-h-[44px] rounded-lg border border-[#D9E2EE] bg-white px-3.5 text-sm text-[#0B1E36] focus:border-[#002F6C] focus:outline-none"
                  />
                </div>
              )}
            </fieldset>

            {/* Plan preview */}
            <div className="rounded-xl border border-[#D9E2EE] bg-[#F5F8FC] p-4 space-y-1.5">
              <p className="text-sm font-semibold text-[#0B1E36]">
                Your 28-day beginner outline ({dailyMinutes} min/day)
              </p>
              <p className="text-xs text-slate-600 leading-relaxed">
                Week 1: Sounds & first phrases · Week 2: Everyday basics · Week 3: Getting around · Week 4: Student life & real-life role-play. Progress is saved privately on this device.
              </p>
            </div>
          </div>

          <button
            type="submit"
            className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#002F6C] px-6 text-sm font-semibold text-white hover:bg-[#002352] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#002F6C]"
          >
            <span>Create my beginner plan</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
