import {
  type BundledLanguage,
  CodeBlock,
  CodeBlockCopyButton,
  CodeBlockFilename,
  CodeBlockHeader,
  CodeBlockItem,
} from "@/components/kibo-ui/code-block"
import { CodeBlockContent } from "@/components/kibo-ui/code-block/server"

// Code block with file name and copy button. Highlighted on the server, so no highlighting code reaches the browser.
export function Code({
  code,
  language = "bash",
  filename,
  lineNumbers = false,
}: {
  code: string
  /** "text" for prompts: no colors, just the words. */
  language?: BundledLanguage | "text"
  filename: string
  lineNumbers?: boolean
}) {
  return (
    <CodeBlock data={[{ language, filename, code }]} defaultValue={language} className="size-auto">
      <CodeBlockHeader>
        <CodeBlockFilename value={language}>{filename}</CodeBlockFilename>
        <CodeBlockCopyButton className="ml-auto" />
      </CodeBlockHeader>
      <CodeBlockItem value={language} lineNumbers={lineNumbers} className="[&_pre]:px-4 [&_pre]:whitespace-pre-wrap [&_pre]:[overflow-wrap:anywhere]">
        {/* The site has no dark mode, so both shiki themes are light. */}
        <CodeBlockContent language={language as BundledLanguage} themes={{ light: "vitesse-light", dark: "vitesse-light" }}>
          {code}
        </CodeBlockContent>
      </CodeBlockItem>
    </CodeBlock>
  )
}
