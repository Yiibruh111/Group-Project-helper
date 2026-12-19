import { useState } from 'react';
import { BookOpen, Check, Loader2, MessageSquareText } from 'lucide-react';
import type { AssignmentRecord, RequirementItem, RubricCriterion } from '../types';

interface RubricGuideViewProps {
  assignment: AssignmentRecord;
  onUpdateRequirements: (requirements: RequirementItem[]) => Promise<void>;
  onUpdateRubrics: (rubrics: RubricCriterion[]) => Promise<void>;
}

const RUBRIC_COLORS = ['#3730A3', '#0F766E', '#B45309', '#9F1239', '#1D4ED8', '#6D28D9', '#475569'];

type ExplainMode = 'simple' | 'steps' | 'example';

export function RubricGuideView({
  assignment,
  onUpdateRequirements,
  onUpdateRubrics,
}: RubricGuideViewProps) {
  const [showOriginal, setShowOriginal] = useState(true);
  const [loadingKey, setLoadingKey] = useState<string | null>(null);
  const [extraExplanations, setExtraExplanations] = useState<Record<string, string>>({});
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const totalWeight = assignment.rubrics.reduce((sum, r) => sum + (Number(r.weightPercent) || 0), 0);
  const checkedCount = assignment.requirements.filter((r) => r.checked).length;

  const toggleRequirement = async (id: string) => {
    const updated = assignment.requirements.map((r) =>
      r.id === id ? { ...r, checked: !r.checked } : r
    );
    await onUpdateRequirements(updated);
  };

  const requestExplanation = async (
    key: string,
    itemType: 'requirement' | 'rubric',
    mode: ExplainMode,
    title: string,
    originalText: string,
    itemId: string
  ) => {
    setLoadingKey(`${key}-${mode}`);
    setErrorMsg(null);
    try {
      const response = await fetch('/api/explain-item', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          itemType,
          mode,
          title,
          originalText,
          assignmentContext: `${assignment.title} — ${assignment.overviewSummary}`.slice(0, 1400),
        }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        explanation?: string;
        error?: string;
      };
      if (!response.ok || !data.explanation) {
        throw new Error(data.error || 'Could not generate a simpler explanation right now.');
      }

      if (mode === 'simple') {
        if (itemType === 'requirement') {
          const next = assignment.requirements.map((r) =>
            r.id === itemId ? { ...r, plainExplanation: data.explanation!.slice(0, 700) } : r
          );
          await onUpdateRequirements(next);
        } else {
          const next = assignment.rubrics.map((r) =>
            r.id === itemId ? { ...r, plainExplanation: data.explanation!.slice(0, 700) } : r
          );
          await onUpdateRubrics(next);
        }
      } else {
        setExtraExplanations((prev) => ({
          ...prev,
          [`${key}-${mode}`]: data.explanation!,
        }));
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to fetch explanation.');
    } finally {
      setLoadingKey(null);
    }
  };

  return (
    <div className="space-y-8">
      {/* Header control strip */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-semibold text-[#0F172A]">
            Requirements &amp; grading rubric guide
          </h2>
          <p className="text-sm text-[#475569] mt-0.5">
            Academic wording translated into clear, everyday guidance so your team knows what earns full marks.
          </p>
        </div>

        <label className="inline-flex items-center gap-2 text-xs font-medium text-[#334155] cursor-pointer select-none">
          <input
            type="checkbox"
            checked={showOriginal}
            onChange={(e) => setShowOriginal(e.target.checked)}
            className="rounded border-[#CBD2DD] text-[#3730A3] focus:ring-[#3730A3]"
          />
          Show original PDF wording
        </label>
      </div>

      {errorMsg && (
        <div className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-2.5">
          {errorMsg}
        </div>
      )}

      {/* Rubric weight bar */}
      {assignment.rubrics.length > 0 && (
        <section className="bg-white border border-[#E2E6ED] rounded-xl p-6">
          <div className="flex items-baseline justify-between gap-4 mb-3">
            <h3 className="font-display text-base font-semibold text-[#0F172A]">
              Grade weight breakdown
            </h3>
            <span className="font-mono text-xs text-[#64748B] tabular-nums">
              Total mapped: {totalWeight}%
            </span>
          </div>

          <div className="h-3.5 w-full flex rounded-full overflow-hidden bg-[#EFF2F6]">
            {assignment.rubrics.map((r, i) => {
              const pct = totalWeight > 0 ? (r.weightPercent / totalWeight) * 100 : 0;
              return (
                <div
                  key={r.id}
                  style={{
                    width: `${pct}%`,
                    backgroundColor: RUBRIC_COLORS[i % RUBRIC_COLORS.length],
                  }}
                  title={`${r.criterion}: ${r.weightPercent}%`}
                  className="h-full border-r border-white last:border-r-0"
                />
              );
            })}
          </div>

          <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-xs text-[#334155]">
            {assignment.rubrics.map((r, i) => (
              <div key={r.id} className="flex items-center gap-2">
                <span
                  className="w-2.5 h-2.5 rounded-sm shrink-0"
                  style={{ backgroundColor: RUBRIC_COLORS[i % RUBRIC_COLORS.length] }}
                />
                <span className="font-medium">{r.criterion}</span>
                <span className="font-mono text-[#64748B] tabular-nums">{r.weightPercent}%</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Rubric criteria detailed cards */}
      <section className="space-y-4">
        <h3 className="font-display text-lg font-semibold text-[#0F172A]">
          Grading rubric explained
        </h3>

        {assignment.rubrics.length === 0 ? (
          <div className="bg-white border border-[#E2E6ED] rounded-xl p-8 text-center text-sm text-[#64748B]">
            No grading rubric criteria were detected in this PDF.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4">
            {assignment.rubrics.map((item, idx) => {
              const color = RUBRIC_COLORS[idx % RUBRIC_COLORS.length];
              const key = `rub-${item.id}`;
              const stepsText = extraExplanations[`${key}-steps`];
              const exampleText = extraExplanations[`${key}-example`];
              return (
                <article
                  key={item.id}
                  className="bg-white border border-[#E2E6ED] rounded-xl p-6 space-y-4"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-3 pb-3 border-b border-[#E2E6ED]">
                    <div className="flex items-center gap-2.5">
                      <span
                        className="w-2.5 h-2.5 rounded-sm shrink-0"
                        style={{ backgroundColor: color }}
                      />
                      <h4 className="font-display text-base font-semibold text-[#0F172A]">
                        {item.criterion}
                      </h4>
                    </div>
                    <span className="font-mono text-sm font-semibold text-[#0F172A] tabular-nums">
                      {item.weightPercent}% of grade
                    </span>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <div className="space-y-2.5">
                      <p className="text-xs font-medium text-[#3730A3] flex items-center gap-1.5">
                        <BookOpen className="w-3.5 h-3.5" />
                        What graders are actually looking for
                      </p>
                      <p className="text-sm text-[#0F172A] leading-relaxed">
                        {item.plainExplanation}
                      </p>
                      {showOriginal && item.originalDescription && (
                        <p className="text-xs text-[#64748B] leading-relaxed pt-2 border-t border-[#E2E6ED]">
                          Original brief: “{item.originalDescription}”
                        </p>
                      )}
                    </div>

                    <div className="space-y-3 bg-[#F8FAFC] border border-[#E2E6ED] rounded-lg p-4">
                      <div>
                        <p className="text-xs font-semibold text-emerald-700 mb-0.5">
                          How to earn full marks
                        </p>
                        <p className="text-sm text-[#334155] leading-relaxed">
                          {item.fullMarksGuide}
                        </p>
                      </div>
                      <div className="pt-2.5 border-t border-[#E2E6ED]">
                        <p className="text-xs font-semibold text-amber-800 mb-0.5">
                          Common mistake to avoid
                        </p>
                        <p className="text-sm text-[#334155] leading-relaxed">
                          {item.commonPitfall}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Interactive clarification controls */}
                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#E2E6ED]">
                    <span className="text-xs text-[#64748B] mr-1 flex items-center gap-1">
                      <MessageSquareText className="w-3.5 h-3.5" />
                      Need more clarity?
                    </span>
                    {(
                      [
                        ['simple', 'Rewrite simpler'],
                        ['steps', 'Break into steps'],
                        ['example', 'Show strong vs. weak example'],
                      ] as const
                    ).map(([mode, label]) => {
                      const isBusy = loadingKey === `${key}-${mode}`;
                      return (
                        <button
                          key={mode}
                          type="button"
                          disabled={loadingKey !== null}
                          onClick={() =>
                            void requestExplanation(
                              key,
                              'rubric',
                              mode,
                              item.criterion,
                              item.originalDescription || item.plainExplanation,
                              item.id
                            )
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-[#E2E6ED] text-[#334155] bg-white hover:bg-[#F8FAFC] hover:border-[#CBD2DD] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          {isBusy && <Loader2 className="w-3 h-3 animate-spin" />}
                          {label}
                        </button>
                      );
                    })}
                  </div>

                  {stepsText && (
                    <div className="bg-[#EEF2FF]/70 border border-[#C7D2FE] rounded-lg p-4 text-sm text-[#1E1B4B] whitespace-pre-line leading-relaxed">
                      <p className="text-xs font-semibold text-[#3730A3] mb-1">Step-by-step action plan</p>
                      {stepsText}
                    </div>
                  )}

                  {exampleText && (
                    <div className="bg-[#F8FAFC] border border-[#CBD2DD] rounded-lg p-4 text-sm text-[#0F172A] whitespace-pre-line leading-relaxed">
                      <p className="text-xs font-semibold text-[#475569] mb-1">Submission example</p>
                      {exampleText}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Requirements self-audit list */}
      <section className="space-y-4">
        <div className="flex items-baseline justify-between gap-4">
          <h3 className="font-display text-lg font-semibold text-[#0F172A]">
            Requirement compliance checklist
          </h3>
          <span className="font-mono text-xs text-[#64748B] tabular-nums">
            {checkedCount} / {assignment.requirements.length} verified
          </span>
        </div>

        {assignment.requirements.length === 0 ? (
          <div className="bg-white border border-[#E2E6ED] rounded-xl p-8 text-center text-sm text-[#64748B]">
            No requirements extracted from this PDF.
          </div>
        ) : (
          <div className="bg-white border border-[#E2E6ED] rounded-xl divide-y divide-[#E2E6ED]">
            {assignment.requirements.map((req) => {
              const key = `req-${req.id}`;
              const stepsText = extraExplanations[`${key}-steps`];
              const exampleText = extraExplanations[`${key}-example`];
              return (
                <div key={req.id} className="p-5 space-y-3">
                  <div className="flex items-start gap-3.5">
                    <button
                      type="button"
                      onClick={() => void toggleRequirement(req.id)}
                      aria-label={`Mark requirement ${req.title} as ${req.checked ? 'incomplete' : 'met'}`}
                      className={`mt-0.5 w-5 h-5 rounded border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                        req.checked
                          ? 'bg-emerald-600 border-emerald-600 text-white'
                          : 'bg-white border-[#CBD2DD] hover:border-[#3730A3]'
                      }`}
                    >
                      {req.checked && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
                    </button>

                    <div className="flex-1 min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <h4
                          className={`text-sm font-semibold ${
                            req.checked ? 'line-through text-[#64748B]' : 'text-[#0F172A]'
                          }`}
                        >
                          {req.title}
                        </h4>
                        <span
                          className={`text-xs font-mono ${
                            req.checked ? 'text-emerald-700' : 'text-[#64748B]'
                          }`}
                        >
                          {req.checked ? 'Verified' : 'Pending check'}
                        </span>
                      </div>

                      <p className="text-sm text-[#334155] leading-relaxed">
                        {req.plainExplanation}
                      </p>

                      {req.actionTip && (
                        <p className="text-xs text-[#475569]">
                          Practical tip: <span className="text-[#0F172A]">{req.actionTip}</span>
                        </p>
                      )}

                      {showOriginal && req.originalText && (
                        <p className="text-xs text-[#64748B] leading-relaxed pt-1">
                          Original wording: “{req.originalText}”
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-2 pt-2">
                        {(
                          [
                            ['simple', 'Explain simpler'],
                            ['steps', 'Steps'],
                            ['example', 'Example'],
                          ] as const
                        ).map(([mode, label]) => {
                          const isBusy = loadingKey === `${key}-${mode}`;
                          return (
                            <button
                              key={mode}
                              type="button"
                              disabled={loadingKey !== null}
                              onClick={() =>
                                void requestExplanation(
                                  key,
                                  'requirement',
                                  mode,
                                  req.title,
                                  req.originalText || req.plainExplanation,
                                  req.id
                                )
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md border border-[#E2E6ED] text-[#475569] hover:text-[#0F172A] hover:bg-[#F8FAFC] disabled:opacity-50 cursor-pointer whitespace-nowrap"
                            >
                              {isBusy && <Loader2 className="w-3 h-3 animate-spin" />}
                              {label}
                            </button>
                          );
                        })}
                      </div>

                      {stepsText && (
                        <div className="mt-2 bg-[#EEF2FF]/70 border border-[#C7D2FE] rounded-lg p-3.5 text-xs text-[#1E1B4B] whitespace-pre-line leading-relaxed">
                          {stepsText}
                        </div>
                      )}
                      {exampleText && (
                        <div className="mt-2 bg-[#F8FAFC] border border-[#CBD2DD] rounded-lg p-3.5 text-xs text-[#0F172A] whitespace-pre-line leading-relaxed">
                          {exampleText}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
