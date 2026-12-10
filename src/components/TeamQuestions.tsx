"use client";

import { MAX, MAX_QUESTIONS, SUGGESTED_QUESTIONS } from "@/lib/types";
import { inputCls, textareaCls } from "@/components/ui";
import { IconClose, IconPlus } from "@/components/Icons";

/** Owner side: up to 3 short questions for people who want to join. */
export function QuestionsEditor({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const set = (i: number, text: string) => onChange(value.map((q, j) => (j === i ? text : q)));
  const remove = (i: number) => onChange(value.filter((_, j) => j !== i));
  const add = (text = "") => value.length < MAX_QUESTIONS && onChange([...value, text]);
  const unused = SUGGESTED_QUESTIONS.filter((s) => !value.includes(s));
  return (
    <div className="flex flex-col gap-2">
      <span className="text-[13px] font-semibold">
        Questions for people who join <span className="font-medium text-muted">(optional, up to {MAX_QUESTIONS})</span>
      </span>
      <span className="text-xs text-muted -mt-1">Ask what matters to your team, like tools or work style. They answer when they ask to join or accept your invite.</span>
      {value.map((q, i) => (
        <div key={i} className="flex gap-2 items-center">
          <input value={q} maxLength={MAX.question} onChange={(e) => set(i, e.target.value)} placeholder={`Question ${i + 1}`} aria-label={`Question ${i + 1}`} className={inputCls} />
          <button type="button" aria-label={`Remove question ${i + 1}`} onClick={() => remove(i)} className="w-11 h-11 rounded-xl bg-card flex items-center justify-center shrink-0">
            <IconClose size={16} />
          </button>
        </div>
      ))}
      {value.length < MAX_QUESTIONS && (
        <div className="flex gap-1.5 flex-wrap">
          {unused.map((s) => (
            <button key={s} type="button" onClick={() => add(s)} className="bg-sand rounded-lg px-2.5 py-1.5 text-xs text-left">
              + {s}
            </button>
          ))}
          <button type="button" onClick={() => add()} className="rounded-lg px-2.5 py-1.5 text-xs border-[1.5px] border-dashed border-olive flex items-center gap-1">
            <IconPlus size={12} strokeWidth={2.4} /> Write your own
          </button>
        </div>
      )}
    </div>
  );
}

/** Joiner side: one answer box per question. */
export function AnswersForm({ questions, value, onChange, onCard = false }: { questions: string[]; value: string[]; onChange: (v: string[]) => void; onCard?: boolean }) {
  if (!questions.length) return null;
  return (
    <div className="flex flex-col gap-3">
      <span className="text-[13px] font-semibold">The team asks</span>
      {questions.map((q, i) => (
        <label key={i} className="flex flex-col gap-1.5">
          <span className="text-[13px]">{q}</span>
          <textarea
            value={value[i] ?? ""}
            maxLength={MAX.answer}
            onChange={(e) => onChange(questions.map((_, j) => (j === i ? e.target.value : (value[j] ?? ""))))}
            placeholder="Your answer"
            className={`${textareaCls} !h-20 ${onCard ? "!bg-paper" : ""}`}
          />
        </label>
      ))}
    </div>
  );
}

/** Read-only Q&A, shown to the team owner. */
export function AnswersList({ questions, answers }: { questions: string[]; answers?: string[] }) {
  if (!questions.length || !answers?.length) return null;
  return (
    <div className="bg-paper rounded-2xl px-3 py-2.5 flex flex-col gap-2">
      {questions.map((q, i) => (
        <div key={i} className="flex flex-col gap-0.5">
          <span className="text-xs text-muted">{q}</span>
          <span className="text-[13px] leading-snug">{answers[i] || "-"}</span>
        </div>
      ))}
    </div>
  );
}

export const cleanQuestions = (qs: string[]) => qs.map((q) => q.trim()).filter(Boolean).slice(0, MAX_QUESTIONS);
