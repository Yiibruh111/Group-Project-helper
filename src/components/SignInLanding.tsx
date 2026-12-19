import { useState } from 'react';
import { ArrowRight, Bell, CalendarRange, CheckSquare, FileText, Users } from 'lucide-react';

interface SignInLandingProps {
  onSignIn: () => Promise<void>;
  error: string | null;
}

export function SignInLanding({ onSignIn, error }: SignInLandingProps) {
  const [busy, setBusy] = useState(false);

  const handleClick = async () => {
    setBusy(true);
    try {
      await onSignIn();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F7F9] flex flex-col">
      {/* Clean 3-zone top bar */}
      <header className="w-full max-w-[1240px] mx-auto px-6 lg:px-10 py-5 flex items-center justify-between gap-8 border-b border-[#E2E6ED]">
        <span className="font-display text-xl font-bold tracking-tight text-[#0F172A] whitespace-nowrap shrink-0">
          BriefMap
        </span>
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#475569]">
          <a href="#workflow" className="hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0">
            Workflow
          </a>
          <a href="#rubrics" className="hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0">
            Rubrics
          </a>
          <a href="#timeline" className="hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0">
            Gantt View
          </a>
          <a href="#reminders" className="hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0">
            Reminders
          </a>
        </nav>
        <button
          type="button"
          onClick={handleClick}
          disabled={busy}
          className="px-4 py-2 text-sm font-medium rounded-lg bg-[#3730A3] text-white hover:bg-[#312E81] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {busy ? 'Signing in...' : 'Sign in'}
        </button>
      </header>

      {/* Main split hero */}
      <main className="flex-1 w-full max-w-[1240px] mx-auto px-6 lg:px-10 py-12 lg:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <p className="text-sm font-medium text-[#3730A3] mb-3">
              Assignment planning for students and project groups
            </p>
            <h1 className="font-display text-[clamp(2.25rem,4vw,3.5rem)] font-bold leading-[1.08] tracking-tight text-[#0F172A] [text-wrap:balance] mb-5">
              Turn dense assignment PDFs into a clear team plan.
            </h1>
            <p className="text-base text-[#475569] leading-relaxed max-w-[54ch] mb-8">
              Upload your instruction brief to extract tasks, grading rubrics, and deadlines into an
              interactive checklist. Every requirement is translated into plain English, assigned to
              groupmates, charted on a Gantt timeline, and backed by deadline notifications.
            </p>

            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={handleClick}
                disabled={busy}
                className="inline-flex items-center gap-2.5 px-5 py-3 text-sm font-semibold rounded-lg bg-[#3730A3] text-white hover:bg-[#312E81] disabled:opacity-60 transition-colors whitespace-nowrap cursor-pointer"
              >
                {busy ? 'Opening Google Sign-In...' : 'Continue with Google'}
                <ArrowRight className="w-4 h-4" />
              </button>
              <span className="text-xs text-[#64748B]">
                Saves assignments, rubrics, and schedules across devices
              </span>
            </div>

            {error && (
              <div className="mt-4 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-2.5 max-w-md">
                {error}
              </div>
            )}
          </div>

          {/* Right visual anchor: crisp studio photography paired with realistic live HTML preview */}
          <div className="lg:col-span-6 relative rounded-xl overflow-hidden border border-[#E2E6ED] bg-white min-h-[380px] flex flex-col">
            <img
              src="/src/assets/images/empty_pdf_workspace_1797665512381.jpg"
              alt="Minimalist desk with printed assignment sheets and pen"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover absolute inset-0"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0F172A]/80 via-[#0F172A]/25 to-transparent" />

            <div className="relative mt-auto p-6">
              <div className="bg-white/95 backdrop-blur-sm border border-[#E2E6ED] rounded-xl p-5">
                <div className="flex items-center justify-between gap-4 pb-3 border-b border-[#E2E6ED]">
                  <div>
                    <p className="text-xs font-mono text-[#64748B]">ENV 314 · Due in 18 days</p>
                    <p className="font-display font-semibold text-[#0F172A] text-base">
                      Urban Microclimate Sensor Study
                    </p>
                  </div>
                  <span className="text-xs font-mono font-medium text-[#3730A3] tabular-nums shrink-0">
                    4 / 10 done
                  </span>
                </div>

                <div className="mt-3 space-y-2.5 text-sm">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-4 h-4 rounded border border-emerald-600 bg-emerald-600 text-white text-[10px] flex items-center justify-center shrink-0">
                        ✓
                      </span>
                      <span className="text-[#64748B] line-through truncate">
                        Select and document the two field sites
                      </span>
                    </div>
                    <span className="text-xs font-mono text-[#64748B] shrink-0">Maya</span>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-4 h-4 rounded border border-[#3730A3] bg-[#EEF2FF] shrink-0" />
                      <span className="text-[#0F172A] font-medium truncate">
                        Clean dataset &amp; run statistical comparison
                      </span>
                    </div>
                    <span className="text-xs font-mono text-[#B45309] shrink-0">Due in 3d</span>
                  </div>

                  {/* Mini Gantt bar preview */}
                  <div className="pt-2">
                    <div className="grid grid-cols-12 gap-1 items-center text-[11px] font-mono text-[#64748B]">
                      <span className="col-span-3 truncate">Fieldwork</span>
                      <div className="col-span-9 h-2 bg-[#EFF2F6] rounded-full overflow-hidden">
                        <div className="h-full bg-[#3730A3] rounded-full ml-[15%] w-[42%]" />
                      </div>
                    </div>
                    <div className="grid grid-cols-12 gap-1 items-center text-[11px] font-mono text-[#64748B] mt-1.5">
                      <span className="col-span-3 truncate">Analysis</span>
                      <div className="col-span-9 h-2 bg-[#EFF2F6] rounded-full overflow-hidden">
                        <div className="h-full bg-[#0F766E] rounded-full ml-[48%] w-[30%]" />
                      </div>
                    </div>
                    <div className="grid grid-cols-12 gap-1 items-center text-[11px] font-mono text-[#64748B] mt-1.5">
                      <span className="col-span-3 truncate">Slides</span>
                      <div className="col-span-9 h-2 bg-[#EFF2F6] rounded-full overflow-hidden">
                        <div className="h-full bg-[#B45309] rounded-full ml-[72%] w-[24%]" />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Clean hairline 4-column feature strip below the fold */}
        <section
          id="workflow"
          className="mt-16 pt-10 border-t border-[#E2E6ED] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8"
        >
          <div id="rubrics">
            <FileText className="w-5 h-5 text-[#3730A3] mb-3" />
            <h2 className="font-display text-base font-semibold text-[#0F172A] mb-1.5">
              Plain-English rubrics
            </h2>
            <p className="text-sm text-[#475569] leading-relaxed">
              Every requirement and rubric band is rewritten in clear language with practical tips to earn full marks.
            </p>
          </div>
          <div>
            <CheckSquare className="w-5 h-5 text-[#3730A3] mb-3" />
            <h2 className="font-display text-base font-semibold text-[#0F172A] mb-1.5">
              Interactive checklist
            </h2>
            <p className="text-sm text-[#475569] leading-relaxed">
              PDF instructions split automatically into phased tasks linked to rubric criteria and real deliverables.
            </p>
          </div>
          <div id="timeline">
            <CalendarRange className="w-5 h-5 text-[#3730A3] mb-3" />
            <h2 className="font-display text-base font-semibold text-[#0F172A] mb-1.5">
              Gantt chart &amp; team load
            </h2>
            <p className="text-sm text-[#475569] leading-relaxed">
              Add groupmates, balance hours evenly, and adjust start or due dates visually on a shared timeline.
            </p>
          </div>
          <div id="reminders">
            <Bell className="w-5 h-5 text-[#3730A3] mb-3" />
            <h2 className="font-display text-base font-semibold text-[#0F172A] mb-1.5">
              Deadline notifications
            </h2>
            <p className="text-sm text-[#475569] leading-relaxed">
              Get browser alerts and a focused countdown feed before milestones or overdue tasks sneak up.
            </p>
          </div>
        </section>

        <section className="mt-10 pt-8 border-t border-[#E2E6ED] flex flex-wrap items-center justify-between gap-4 text-xs text-[#64748B]">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-[#475569]" />
            <span>Built for individual essays, lab reports, and multi-member university capstones.</span>
          </div>
          <span>PDF files are read securely on the server and never stored publicly.</span>
        </section>
      </main>
    </div>
  );
}
