"use client";

import { useState } from "react";

export type FaqGroup = { tab: string; short: string; items: [string, string][] };

/** "Questions, answered": four tabs, one answer open at a time. */
export function ConsultFaq({ groups }: { groups: FaqGroup[] }) {
  const [tab, setTab] = useState(0);
  const [open, setOpen] = useState<string | null>(groups[0]?.items[0]?.[0] ?? null);

  return (
    <div className="mt-8">
      <div role="tablist" aria-label="Question groups" className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:justify-center sm:px-0">
        {groups.map((g, i) => (
          <button
            key={g.tab}
            id={`faq-tab-${i}`}
            type="button"
            role="tab"
            aria-selected={tab === i}
            aria-controls={`faq-panel-${i}`}
            onClick={() => {
              setTab(i);
              setOpen(g.items[0]?.[0] ?? null);
            }}
            className={`min-h-[42px] shrink-0 rounded-full border px-5 text-sm font-medium transition-colors ${
              tab === i ? "border-[#174D36] bg-[#174D36] text-white" : "border-[#d9d4c4] bg-white text-[#174D36] hover:border-[#397C42]"
            }`}
          >
            <span className="sm:hidden">{g.short}</span>
            <span className="hidden sm:inline">{g.tab}</span>
          </button>
        ))}
      </div>

      {groups.map((g, i) => (
        <div key={g.tab} id={`faq-panel-${i}`} role="tabpanel" aria-labelledby={`faq-tab-${i}`} hidden={tab !== i} className="mt-6 flex flex-col gap-3">
          {g.items.map(([q, a]) => {
            const isOpen = open === q;
            const id = `faq-${i}-${g.items.findIndex(([x]) => x === q)}`;
            return (
              <div key={q} className={`rounded-2xl border bg-white transition-colors ${isOpen ? "border-[#BFD3BC]" : "border-[#ebe6d9]"}`}>
                <h3>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={id}
                    onClick={() => setOpen(isOpen ? null : q)}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-[16.5px] font-semibold text-[#1D2A22] sm:px-6"
                  >
                    {q}
                    <span aria-hidden="true" className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-lg ${isOpen ? "bg-[#174D36] text-white" : "bg-[#EEF3EA] text-[#174D36]"}`}>
                      {isOpen ? "−" : "+"}
                    </span>
                  </button>
                </h3>
                <div id={id} hidden={!isOpen} className="px-5 pb-5 leading-7 text-[#4b5a50] sm:px-6">
                  {a}
                </div>
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}
