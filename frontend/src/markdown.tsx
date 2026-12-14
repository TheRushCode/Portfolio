import { useState, type ReactNode } from 'react';
import ReactMarkdown from 'react-markdown';
import rehypeHighlight from 'rehype-highlight';
import { languages } from './code-languages';
import { slugify } from '../../shared/src/contracts';
import { Button } from './components/ui/button';
import { errorToast } from './api';
function CodeBlock({ children }: { children?: ReactNode }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="code-block">
      <Button
        onClick={async () => {
          try {
            const text = extractText(children);
            await navigator.clipboard.writeText(text);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          } catch (error) {
            errorToast(error);
          }
        }}
      >
        {copied ? 'Copied' : 'Copy code'}
      </Button>
      <pre>{children}</pre>
    </div>
  );
}
function extractText(node: ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(extractText).join('');
  if (node && typeof node === 'object' && 'props' in node)
    return extractText((node.props as { children?: ReactNode }).children);
  return '';
}
export function Markdown({ content }: { content: string }) {
  return (
    <div className="prose">
      <ReactMarkdown
        rehypePlugins={[[rehypeHighlight, { languages, detect: false }]]}
        components={{
          pre: ({ children }) => <CodeBlock>{children}</CodeBlock>,
          h2: ({ children, node }) => (
            <h2
              id={
                (slugify(extractText(children)) || 'section') +
                '-' +
                (node?.position?.start.offset || 0)
              }
            >
              {children}
            </h2>
          ),
          h3: ({ children, node }) => (
            <h3
              id={
                (slugify(extractText(children)) || 'section') +
                '-' +
                (node?.position?.start.offset || 0)
              }
            >
              {children}
            </h3>
          ),
          a: ({ href, children }) => (
            <a href={href} rel="noopener noreferrer">
              {children}
            </a>
          ),
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
