import Markdown, { type Components } from 'react-markdown'
import remarkGfm from 'remark-gfm'

const COMPONENTS: Components = {
  a: ({ href, children }) => (
    <a href={href} target="_blank" rel="noopener noreferrer" className="text-accent underline">
      {children}
    </a>
  ),
  // Ảnh từ web lạ có thể dùng để theo dõi người đọc, nên chỉ hiện thành link.
  img: ({ src, alt }) => (
    <a
      href={typeof src === 'string' ? src : undefined}
      target="_blank"
      rel="noopener noreferrer"
      className="text-accent underline"
    >
      {alt || src}
    </a>
  ),
  p: ({ children }) => <p className="not-first:mt-2">{children}</p>,
  ul: ({ children }) => <ul className="my-2 list-disc pl-5">{children}</ul>,
  ol: ({ children, start }) => (
    <ol start={start} className="my-2 list-decimal pl-6">
      {children}
    </ol>
  ),
  h1: ({ children }) => <h3 className="not-first:mt-3 text-[1.2em] font-bold">{children}</h3>,
  h2: ({ children }) => <h4 className="not-first:mt-3 text-[1.07em] font-bold">{children}</h4>,
  h3: ({ children }) => <h5 className="not-first:mt-2 font-bold">{children}</h5>,
  blockquote: ({ children }) => (
    <blockquote className="my-2 border-l-3 border-accent pl-3 text-muted">{children}</blockquote>
  ),
  pre: ({ children }) => (
    <pre className="my-2 overflow-x-auto rounded-xl bg-secondary p-3 text-[0.87em]">{children}</pre>
  ),
  code: ({ children }) => (
    <code className="rounded bg-secondary px-1 font-mono text-[0.9em]">{children}</code>
  ),
  table: ({ children }) => (
    <div className="my-2 overflow-x-auto rounded-xl border border-line">
      <table className="w-full border-collapse text-[0.93em] wrap-normal">{children}</table>
    </div>
  ),
  th: ({ children, style }) => (
    <th
      style={style}
      className="border-b border-line bg-secondary px-3 py-2 text-left font-semibold"
    >
      {children}
    </th>
  ),
  td: ({ children, style }) => (
    <td style={style} className="border-b border-line px-3 py-2">
      {children}
    </td>
  ),
  hr: () => <hr className="my-3 border-line" />,
}

const PLUGINS = [remarkGfm]

export default function BotMarkdown({ text }: { text: string }) {
  return (
    <Markdown remarkPlugins={PLUGINS} components={COMPONENTS}>
      {text}
    </Markdown>
  )
}
