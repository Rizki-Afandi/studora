'use client'

import React from 'react'
import ReactMarkdown from 'react-markdown'
import type { Components } from 'react-markdown'
import rehypeSanitize from 'rehype-sanitize'
import { CitationChip, CitationItem } from './CitationChip'

interface TextPartProps {
  content: string
  citations?: CitationItem[]
}

const markdownComponents: Components = {
  h1: ({ children }) => <h2 className="mb-2 mt-5 text-lg font-bold leading-7 text-[var(--tinta)] first:mt-0">{children}</h2>,
  h2: ({ children }) => <h3 className="mb-2 mt-5 text-base font-bold leading-7 text-[var(--tinta)] first:mt-0">{children}</h3>,
  h3: ({ children }) => <h4 className="mb-1.5 mt-4 text-base font-semibold leading-6 text-[var(--tinta)] first:mt-0">{children}</h4>,
  p: ({ children }) => <p className="mb-3 last:mb-0 leading-7">{children}</p>,
  ul: ({ children }) => <ul className="mb-3 list-disc space-y-1 pl-5 last:mb-0">{children}</ul>,
  ol: ({ children }) => <ol className="mb-3 list-decimal space-y-1 pl-5 last:mb-0">{children}</ol>,
  li: ({ children }) => <li className="pl-1 leading-7 marker:text-[var(--tosca)]">{children}</li>,
  blockquote: ({ children }) => <blockquote className="my-3 border-l-2 border-[var(--tosca)] pl-3 text-[var(--tinta-redup)]">{children}</blockquote>,
  a: ({ children, href }) => <a href={href} className="font-medium text-[var(--tosca)] underline underline-offset-2 hover:opacity-80">{children}</a>,
  hr: () => <hr className="my-4 border-[var(--garis)]" />,
  pre: ({ children }) => <pre className="my-3 overflow-x-auto rounded-[var(--r-kontrol)] border border-[var(--garis)] bg-[var(--halaman)] p-3 text-sm leading-6">{children}</pre>,
  code: ({ children, className }) => className
    ? <code className="font-mono text-sm">{children}</code>
    : <code className="rounded bg-[var(--halaman)] px-1.5 py-0.5 font-mono text-sm text-[var(--tosca)]">{children}</code>,
  table: ({ children }) => <div className="my-3 overflow-x-auto"><table className="w-full border-collapse text-sm">{children}</table></div>,
  th: ({ children }) => <th className="border border-[var(--garis)] bg-[var(--halaman)] px-2 py-1.5 text-left font-semibold">{children}</th>,
  td: ({ children }) => <td className="border border-[var(--garis)] px-2 py-1.5 align-top">{children}</td>,
}

export function TextPart({ content, citations }: TextPartProps) {
  return (
    <div className="space-y-2">
      <div className="max-w-prose text-base leading-7 text-[var(--tinta)]">
        <ReactMarkdown components={markdownComponents} rehypePlugins={[rehypeSanitize]}>
          {content}
        </ReactMarkdown>
      </div>

      {citations && citations.length > 0 && (
        <div className="pt-3 mt-3 border-t border-[var(--garis)]">
          <div className="text-xs font-semibold text-[var(--tosca)] mb-1.5">
            Sumber Referensi Dokumen:
          </div>
          <div className="flex flex-wrap gap-1">
            {citations.map((cite, idx) => (
              <CitationChip key={cite.citeKey} citation={cite} index={idx} />
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

