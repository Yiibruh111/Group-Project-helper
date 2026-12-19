import { useState } from 'react';
import { Check, ChevronDown, ChevronUp, Loader2 } from 'lucide-react';
import type { AssignmentRecord, RequirementItem, RubricCriterion } from '../types';

interface RubricGuideViewProps {
  assignment: AssignmentRecord;
  onUpdateRequirements: (requirements: RequirementItem[]) => Promise<void>;
  onUpdateRubrics: (rubrics: RubricCriterion[]) => Promise<void>;
}

const RUBRIC_COLORS = ['#3730A3', '#0F766E', '#B45309', '#9F1239', '#1D4ED8', '#6D28D9', '#475569'];

export function RubricGuideView({
  assignment,
  onUpdateRequirements,
  onUpdateRubrics,
}: RubricGuideViewProps) {
  const [openIds, setOpenIds] = useState<Set<string>>(new Set());
  const [loadingKey, setLoadingKey] = useState<string | null>(null);
  const [examples, setExamples] = useState<Record<string, string>>({});
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const totalWeight = assignment.rubrics.reduce((sum, r) => sum + (Number(r.weightPercent) || 0), 0);
  const checkedCount = assignment.requirements.filter((r) => r.checked).length;

  const toggleOpen = (id: string) => {
    setOpenIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleRequirement = async (id: string) => {
    const updated = assignment.requirements.map((r) =>
      r.id === id ? { ...r, checked: !r.checked } : r
    );
    await onUpdateRequirements(updated);
  };

  const requestHelp = async (
    itemType: 'requirement' | 'rubric',
    mode: 'simple' | 'example',
    id: string,
    title: string,
    originalText: string
  ) => {
    const key = `${itemType}-${id}-${mode}`;
    setLoadingKey(key);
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
        throw new Error(data.error || 'Could not simplify right now.');
      }

      if (mode === 'simple') {
        if (itemType === 'requirement') {
          const next = assignment.requirements.map((r) =>
            r.id === id ? { ...r, plainExplanation: data.explanation!.slice(0, 700) } : r
          );
          await onUpdateRequirements(next);
        } else {
          const next = assignment.rubrics.map((r) =>
            r.id === id ? { ...r, plainExplanation: data.explanation!.slice(0, 700) } : r
          );
          await onUpdateRubrics(next);
        }
      } else {
        setExamples((prev) => ({ ...prev, [`${itemType}-${id}`]: data.explanation! }));
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to fetch explanation.');
    } finally {
      setLoadingKey(null);
    }
  };

  return (
    <div className="space-y-8 max-w-4xl">
      <div>
        <h2 className="font-display text-2xl font-semibold text-[#0F172A]">
          What you’re graded on
        </h2>
        <p className="text-sm text-[#475569] mt-1">
          Only the essentials—each rubric criterion and requirement summed up in plain language.
        </p>
      </div>

      {errorMsg && (
        <div className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-2.5">
          {errorMsg}
        </div>
      )}

      {/* Simple weight bar */}
      {assignment.rubrics.length > 0 && (
        <section className="bg-white border border-[#E2E6ED] rounded-xl p-5">
          <div className="h-3 w-full flex rounded-full overflow-hidden bg-[#EFF2F6]">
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

          <div className="mt-3.5 flex flex-wrap gap-x-6 gap-y-2 text-xs text-[#334155]">
            {assignment.rubrics.map((r, i) => (
              <div key={r.id} className="flex items-center gap-2">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: RUBRIC_COLORS[i % RUBRIC_COLORS.length] }}
                />
                <span className="font-medium text-[#0F172A]">{r.criterion}</span>
                <span className="font-mono text-[#64748B] tabular-nums">{r.weightPercent}%</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Focused rubric rows — essentials only */}
      <section className="bg-white border border-[#E2E6ED] rounded-xl divide-y divide-[#E2E6ED]">
        {assignment.rubrics.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#64748B]">
            No rubric criteria were found in this PDF.
          </div>
        ) : (
          assignment.rubrics.map((item, idx) => {
            const color = RUBRIC_COLORS[idx % RUBRIC_COLORS.length];
            const isOpen = openIds.has(`rub-${item.id}`);
            const exampleText = examples[`rubric-${item.id}`];

            return (
              <article key={item.id} className="p-5 sm:p-6 space-y-3">
                <div className="flex items-baseline justify-between gap-4">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: color }}
                    />
                    <h3 className="font-display text-base font-semibold text-[#0F172A]">
                      {item.criterion}
                    </h3>
                  </div>
                  <span className="font-mono text-sm font-semibold text-[#0F172A] tabular-nums shrink-0">
                    {item.weightPercent}%
                  </span>
                </div>

                {/* Essential plain-English takeaway */}
                <p className="text-sm text-[#334155] leading-relaxed pl-5">
                  {item.plainExplanation}
                </p>

                {/* Essential top-marks line */}
                {item.fullMarksGuide && (
                  <p className="text-sm text-[#0F172A] leading-relaxed pl-5">
                    <span className="font-medium text-emerald-700">To score well: </span>
                    {item.fullMarksGuide}
                  </p>
                )}

                {/* Quiet toggle for secondary details */}
                <div className="pl-5 pt-1 flex flex-wrap items-center gap-4">
                  <button
                    type="button"
                    onClick={() => toggleOpen(`rub-${item.id}`)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#64748B] hover:text-[#0F172A] cursor-pointer"
                  >
                    {isOpen ? (
                      <ChevronUp className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" />
                    )}
                    {isOpen ? 'Hide details' : 'More details'}
                  </button>

                  <button
                    type="button"
                    disabled={loadingKey !== null}
                    onClick={() =>
                      void requestHelp(
                        'rubric',
                        'simple',
                        item.id,
                        item.criterion,
                        item.originalDescription || item.plainExplanation
                      )
                    }
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#3730A3] hover:underline disabled:opacity-50 cursor-pointer"
                  >
                    {loadingKey === `rubric-${item.id}-simple` && (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    )}
                    Explain simpler
                  </button>
                </div>

                {isOpen && (
                  <div className="ml-5 mt-2 pt-3 border-t border-[#E2E6ED] space-y-2.5 text-xs text-[#475569]">
                    {item.commonPitfall && (
                      <p className="leading-relaxed">
                        <span className="font-semibold text-amber-800">Avoid: </span>
                        {item.commonPitfall}
                      </p>
                    )}
                    {item.originalDescription && (
                      <p className="leading-relaxed text-[#64748B]">
                        <span className="font-medium text-[#475569]">Original PDF text: </span>“
                        {item.originalDescription}”
                      </p>
                    )}
                    <button
                      type="button"
                      disabled={loadingKey !== null}
                      onClick={() =>
                        void requestHelp(
                          'rubric',
                          'example',
                          item.id,
                          item.criterion,
                          item.originalDescription || item.plainExplanation
                        )
                      }
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#3730A3] hover:underline disabled:opacity-50 cursor-pointer"
                    >
                      {loadingKey === `rubric-${item.id}-example` && (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      )}
                      Show example
                    </button>
                    {exampleText && (
                      <p className="text-xs text-[#0F172A] bg-[#F6F7F9] rounded-lg p-3 whitespace-pre-line leading-relaxed">
                        {exampleText}
                      </p>
                    )}
                  </div>
                )}
              </article>
            );
          })
        )}
      </section>

      {/* Simple requirements checklist */}
      <section className="space-y-3">
        <div className="flex items-baseline justify-between gap-4">
          <h3 className="font-display text-lg font-semibold text-[#0F172A]">
            Must-have requirements
          </h3>
          <span className="font-mono text-xs text-[#64748B] tabular-nums">
            {checkedCount} / {assignment.requirements.length} checked
          </span>
        </div>

        {assignment.requirements.length === 0 ? (
          <div className="bg-white border border-[#E2E6ED] rounded-xl p-8 text-center text-sm text-[#64748B]">
            No requirements found in this PDF.
          </div>
        ) : (
          <div className="bg-white border border-[#E2E6ED] rounded-xl divide-y divide-[#E2E6ED]">
            {assignment.requirements.map((req) => {
              const isOpen = openIds.has(`req-${req.id}`);
              return (
                <div key={req.id} className="px-5 py-4 flex items-start gap-3.5">
                  <button
                    type="button"
                    onClick={() => void toggleRequirement(req.id)}
                    aria-label={`Mark ${req.title} as ${req.checked ? 'unchecked' : 'done'}`}
                    className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                      req.checked
                        ? 'bg-emerald-600 border-emerald-600 text-white'
                        : 'bg-white border-[#CBD2DD] hover:border-[#3730A3]'
                    }`}
                  >
                    {req.checked && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
                  </button>

                  <div className="flex-1 min-w-0">
                    <h4
                      className={`text-sm font-medium ${
                        req.checked ? 'line-through text-[#64748B]' : 'text-[#0F172A]'
                      }`}
                    >
                      {req.title}
                    </h4>
                    <p className="text-sm text-[#475569] leading-relaxed mt-0.5">
                      {req.plainExplanation}
                    </p>

                    {(req.actionTip || req.originalText) && (
                      <button
                        type="button"
                        onClick={() => toggleOpen(`req-${req.id}`)}
                        className="mt-1.5 inline-flex items-center gap-1 text-xs text-[#64748B] hover:text-[#0F172A] cursor-pointer"
                      >
                        {isOpen ? (
                          <ChevronUp className="w-3 h-3" />
                        ) : (
                          <ChevronDown className="w-3 h-3" />
                        )}
                        {isOpen ? 'Hide tip' : 'Quick tip'}
                      </button>
                    )}

                    {isOpen && (
                      <div className="mt-2 text-xs text-[#475569] space-y-1.5">
                        {req.actionTip && <p>{req.actionTip}</p>}
                        {req.originalText && (
                          <p className="text-[#64748B]">Original: “{req.originalText}”</p>
                        )}
                      </div>
                    )}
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
