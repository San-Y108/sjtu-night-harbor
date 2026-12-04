"use client";

import type { DemoPersonaKey, Locale } from "@/lib/types";
import { t } from "./types-ui";

interface PersonaSwitcherProps {
  currentPersona?: DemoPersonaKey;
  locale: Locale;
  busy?: boolean;
  onSelect: (preset: DemoPersonaKey) => void;
}

const PERSONAS: Array<{
  key: DemoPersonaKey;
  zh: string;
  en: string;
}> = [
  { key: "ddl_sprinter", zh: "赶 DDL 肝帝", en: "DDL Sprinter" },
  { key: "rbp_night_owl", zh: "熬夜夜猫子", en: "Night Owl" },
  { key: "steady_recovery", zh: "稳态恢复", en: "Steady Model" },
];

export function PersonaSwitcher({
  currentPersona = "ddl_sprinter",
  locale,
  busy = false,
  onSelect,
}: PersonaSwitcherProps) {
  return (
    <div
      role="group"
      aria-label={t(locale, "切换体验角色", "Switch SJTU Demo Persona")}
      className="inline-flex flex-wrap items-center gap-1 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-1"
    >
      {PERSONAS.map((item) => {
        const active = currentPersona === item.key;
        return (
          <button
            key={item.key}
            type="button"
            disabled={busy}
            onClick={() => onSelect(item.key)}
            aria-pressed={active}
            className={`min-h-[30px] rounded-full px-2.5 text-[11px] font-medium transition-colors disabled:opacity-60 ${
              active
                ? "bg-[var(--accent-amber-soft)] text-[var(--accent-amber)] ring-1 ring-[var(--accent-amber)]/30"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            {locale === "en" ? item.en : item.zh}
          </button>
        );
      })}
    </div>
  );
}
