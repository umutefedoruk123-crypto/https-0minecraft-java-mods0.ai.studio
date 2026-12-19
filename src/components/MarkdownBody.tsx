import React from 'react';

interface MarkdownBodyProps {
  content: string;
}

function isSafeUrl(raw: string): boolean {
  try {
    const u = new URL(raw);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

/**
 * Renders inline Markdown tokens (bold, italic, inline code, links, images)
 * purely via React elements without injecting raw HTML.
 */
function renderInline(text: string, keyPrefix: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  const pattern =
    /(!\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\))|(\[([^\]]+)\]\(([^)\s]+)(?:\s+"[^"]*")?\))|(`([^`]+)`)|(\*\*([^*]+)\*\*)|(\*([^*]+)\*)/g;

  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let tokenIdx = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }

    const key = `${keyPrefix}-${tokenIdx++}`;
    if (match[1]) {
      const alt = match[2] || 'Görsel';
      const src = match[3];
      if (isSafeUrl(src)) {
        nodes.push(
          <img
            key={key}
            src={src}
            alt={alt}
            referrerPolicy="no-referrer"
            loading="lazy"
            className="my-3 max-h-[420px] max-w-full rounded-lg border border-white/10 object-contain"
          />
        );
      }
    } else if (match[4]) {
      const label = match[5];
      const href = match[6];
      if (isSafeUrl(href)) {
        nodes.push(
          <a
            key={key}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="text-emerald-400 underline decoration-emerald-400/40 underline-offset-2 hover:text-emerald-300 hover:decoration-emerald-300"
          >
            {renderInline(label, `${key}-l`)}
          </a>
        );
      } else {
        nodes.push(label);
      }
    } else if (match[7]) {
      nodes.push(
        <code
          key={key}
          className="rounded bg-white/8 px-1.5 py-0.5 font-mono text-[13px] text-emerald-200"
        >
          {match[8]}
        </code>
      );
    } else if (match[9]) {
      nodes.push(
        <strong key={key} className="font-semibold text-white">
          {renderInline(match[10], `${key}-b`)}
        </strong>
      );
    } else if (match[11]) {
      nodes.push(
        <em key={key} className="italic text-slate-200">
          {match[12]}
        </em>
      );
    }

    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes;
}

/**
 * Strips simple HTML tags often found in Modrinth markdown bodies so prose stays clean and safe.
 */
function stripSimpleHtml(input: string): string {
  return input
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/?(div|center|p|span|details|summary|table|thead|tbody|tr|td|th|sup|sub|small|b|i|u|strong|em|hr|a|img)[^>]*>/gi, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"');
}

export default function MarkdownBody({ content }: MarkdownBodyProps) {
  const cleaned = stripSimpleHtml(content || '');
  const lines = cleaned.split(/\r?\n/);

  const blocks: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    // Fenced code block
    if (trimmed.startsWith('```')) {
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i += 1;
      }
      i += 1;
      blocks.push(
        <pre
          key={`code-${i}`}
          className="my-4 overflow-x-auto rounded-lg border border-white/10 bg-[#0B0E13] p-4 font-mono text-xs leading-relaxed text-slate-200"
        >
          <code>{codeLines.join('\n')}</code>
        </pre>
      );
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push(<hr key={`hr-${i}`} className="my-5 border-white/10" />);
      i += 1;
      continue;
    }

    // Headings
    const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const text = headingMatch[2];
      if (level === 1) {
        blocks.push(
          <h2 key={`h-${i}`} className="mt-6 mb-2 text-xl font-bold text-white">
            {renderInline(text, `h1-${i}`)}
          </h2>
        );
      } else if (level === 2) {
        blocks.push(
          <h3 key={`h-${i}`} className="mt-5 mb-2 text-lg font-semibold text-white">
            {renderInline(text, `h2-${i}`)}
          </h3>
        );
      } else {
        blocks.push(
          <h4 key={`h-${i}`} className="mt-4 mb-1.5 text-base font-semibold text-slate-100">
            {renderInline(text, `h3-${i}`)}
          </h4>
        );
      }
      i += 1;
      continue;
    }

    // Blockquote
    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i += 1;
      }
      blocks.push(
        <blockquote
          key={`q-${i}`}
          className="my-4 rounded-lg border border-white/10 bg-white/[0.03] px-4 py-3 text-sm leading-relaxed text-slate-300"
        >
          {renderInline(quoteLines.join(' '), `q-${i}`)}
        </blockquote>
      );
      continue;
    }

    // Unordered list
    if (/^[-*+]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*+]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*+]\s+/, ''));
        i += 1;
      }
      blocks.push(
        <ul key={`ul-${i}`} className="my-3 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-slate-300">
          {items.map((item, idx) => (
            <li key={`li-${idx}`}>{renderInline(item, `ul-${i}-${idx}`)}</li>
          ))}
        </ul>
      );
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ''));
        i += 1;
      }
      blocks.push(
        <ol key={`ol-${i}`} className="my-3 list-decimal space-y-1.5 pl-5 text-sm leading-relaxed text-slate-300">
          {items.map((item, idx) => (
            <li key={`oli-${idx}`}>{renderInline(item, `ol-${i}-${idx}`)}</li>
          ))}
        </ol>
      );
      continue;
    }

    // Paragraph (gather consecutive plain lines)
    const paraLines: string[] = [trimmed];
    i += 1;
    while (
      i < lines.length &&
      lines[i].trim() &&
      !lines[i].trim().startsWith('#') &&
      !lines[i].trim().startsWith('```') &&
      !lines[i].trim().startsWith('>') &&
      !/^[-*+]\s+/.test(lines[i].trim()) &&
      !/^\d+\.\s+/.test(lines[i].trim()) &&
      !/^(-{3,}|\*{3,}|_{3,})$/.test(lines[i].trim())
    ) {
      paraLines.push(lines[i].trim());
      i += 1;
    }

    blocks.push(
      <p key={`p-${i}`} className="my-2.5 max-w-[75ch] text-sm leading-relaxed text-slate-300">
        {renderInline(paraLines.join(' '), `p-${i}`)}
      </p>
    );
  }

  return <div className="space-y-1">{blocks}</div>;
}
