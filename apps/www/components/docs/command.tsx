"use client"

import { useState } from "react"
import {
  Snippet,
  SnippetCopyButton,
  SnippetHeader,
  SnippetTabsContent,
  SnippetTabsList,
  SnippetTabsTrigger,
} from "@/components/kibo-ui/snippet"

// One-line shell command with a copy button. Several tabs for alternatives, like Claude Code and Codex.
export function Command({ tabs }: { tabs: { label: string; code: string }[] }) {
  const [active, setActive] = useState(tabs[0].label)
  const code = tabs.find((t) => t.label === active)?.code ?? ""
  return (
    <Snippet value={active} onValueChange={(v) => setActive(String(v))}>
      <SnippetHeader>
        <SnippetTabsList>
          {tabs.map((t) => (
            <SnippetTabsTrigger key={t.label} value={t.label}>
              {t.label}
            </SnippetTabsTrigger>
          ))}
        </SnippetTabsList>
        <SnippetCopyButton value={code} className="opacity-100" />
      </SnippetHeader>
      {tabs.map((t) => (
        <SnippetTabsContent key={t.label} value={t.label} className="font-mono">
          {t.code}
        </SnippetTabsContent>
      ))}
    </Snippet>
  )
}
