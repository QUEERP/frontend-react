import type { ReactNode } from 'react';

const ALLOWED_LINK_PROTOCOLS = new Set(['http:', 'https:', 'mailto:']);

function hasControlCharacters(input: string): boolean {
  for (let i = 0; i < input.length; i += 1) {
    const code = input.charCodeAt(i);
    if (code < 32 || code === 127) {
      return true;
    }
  }
  return false;
}

/**
 * Validates that a link uses strictly http, https, or mailto.
 * Anything else (including javascript:, data:, vbscript:, or relative strings) is rejected.
 */
function sanitizeLinkUrl(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed || hasControlCharacters(trimmed)) {
    return null;
  }
  try {
    const parsed = new URL(trimmed);
    if (!ALLOWED_LINK_PROTOCOLS.has(parsed.protocol)) {
      return null;
    }
    return parsed.href;
  } catch {
    return null;
  }
}

function renderInline(text: string, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  // Order: inline code, markdown images (rendered as plain text), markdown links, bold, italic
  const tokenRegex =
    /(`[^`\n]+`)|(!\[([^\]]*)\]\(([^)\s]+)\))|(\[([^\]]+)\]\(([^)\s]+)\))|(\*\*([^*\n]+)\*\*)|(\*([^*\n]+)\*)|((?:^|[\s(])_([^_\n]+)_(?=[\s).,!?]|$))/g;

  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let partIdx = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }

    const full = match[0];
    const key = `${keyPrefix}-${partIdx++}`;

    if (match[1]) {
      // Inline code
      nodes.push(
        <code
          key={key}
          className="rounded bg-muted px-1 py-0.5 font-mono text-[0.85em] text-foreground"
        >
          {match[1].slice(1, -1)}
        </code>,
      );
    } else if (match[2]) {
      // Images are never rendered as <img>; render safe plain text instead
      nodes.push(match[3] ? `[${match[3]}]` : full);
    } else if (match[5]) {
      // Link: only http, https, mailto are clickable
      const label = match[6] ?? '';
      const rawUrl = match[7] ?? '';
      const safeUrl = sanitizeLinkUrl(rawUrl);
      if (safeUrl) {
        nodes.push(
          <a
            key={key}
            href={safeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-primary underline underline-offset-2 hover:opacity-80"
          >
            {label}
          </a>,
        );
      } else {
        nodes.push(`${label} (${rawUrl})`);
      }
    } else if (match[8]) {
      // Bold
      nodes.push(
        <strong key={key} className="font-semibold">
          {match[9]}
        </strong>,
      );
    } else if (match[10]) {
      // Italic (*text*)
      nodes.push(
        <em key={key} className="italic">
          {match[11]}
        </em>,
      );
    } else if (match[12]) {
      // Italic (_text_) preserving leading space/paren if matched
      const leading = full.startsWith('_') ? '' : full[0];
      if (leading) {
        nodes.push(leading);
      }
      nodes.push(
        <em key={key} className="italic">
          {match[13]}
        </em>,
      );
    }

    lastIndex = match.index + full.length;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes;
}

function isTableSeparator(line: string): boolean {
  return /^\s*\|?(?:\s*:?-{2,}:?\s*\|)+\s*:?-{2,}:?\s*\|?\s*$/.test(line);
}

function splitTableRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  return trimmed.split('|').map((cell) => cell.trim());
}

function isListLine(line: string): boolean {
  return /^\s*(?:[-*]|\d+\.)\s+/.test(line);
}

/**
 * Pure React-element markdown renderer with zero HTML injection or raw HTML parsing.
 * Raw HTML tags such as `<script>` or `<img onerror=...>` stay React text nodes (plain text).
 */
export function SafeMarkdown({ content }: { content: string }) {
  if (!content) {
    return null;
  }

  const normalized = content.replace(/\r\n/g, '\n');
  const lines = normalized.split('\n');
  const blocks: ReactNode[] = [];
  let i = 0;
  let blockKey = 0;

  while (i < lines.length) {
    const line = lines[i] ?? '';

    if (!line.trim()) {
      i += 1;
      continue;
    }

    // 1. Fenced code block
    const fenceMatch = /^```([^\n]*)$/.exec(line.trim());
    if (fenceMatch) {
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !/^```\s*$/.test((lines[i] ?? '').trim())) {
        codeLines.push(lines[i] ?? '');
        i += 1;
      }
      if (i < lines.length) {
        i += 1;
      }
      blocks.push(
        <pre
          key={`b-${blockKey++}`}
          className="my-2 overflow-x-auto rounded-md border border-border bg-muted/60 p-3 font-mono text-xs text-foreground"
        >
          <code>{codeLines.join('\n')}</code>
        </pre>,
      );
      continue;
    }

    // 2. Basic GFM table (header + separator + rows)
    const nextLine = lines[i + 1];
    if (line.includes('|') && nextLine !== undefined && isTableSeparator(nextLine)) {
      const headers = splitTableRow(line);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && (lines[i] ?? '').includes('|') && (lines[i] ?? '').trim()) {
        rows.push(splitTableRow(lines[i] ?? ''));
        i += 1;
      }
      const key = `b-${blockKey++}`;
      blocks.push(
        <div key={key} className="my-2 overflow-x-auto rounded-md border border-border">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="bg-muted/60">
              <tr>
                {headers.map((cell, ci) => (
                  <th
                    key={`${key}-h-${ci}`}
                    className="border-b border-border px-2.5 py-1.5 font-semibold text-foreground"
                  >
                    {renderInline(cell, `${key}-th-${ci}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, ri) => (
                <tr key={`${key}-r-${ri}`} className="border-b border-border last:border-b-0">
                  {headers.map((_, ci) => (
                    <td key={`${key}-c-${ri}-${ci}`} className="px-2.5 py-1.5 text-foreground">
                      {renderInline(row[ci] ?? '', `${key}-td-${ri}-${ci}`)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
      continue;
    }

    // 3. Headings (# .. ###)
    const headingMatch = /^(#{1,3})\s+(.+)$/.exec(line.trim());
    if (headingMatch) {
      const key = `b-${blockKey++}`;
      blocks.push(
        <p key={key} className="mt-2 mb-1 font-semibold text-foreground first:mt-0">
          {renderInline(headingMatch[2] ?? '', key)}
        </p>,
      );
      i += 1;
      continue;
    }

    // 4. Bullet list
    if (/^\s*[-*]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i] ?? '')) {
        items.push((lines[i] ?? '').replace(/^\s*[-*]\s+/, ''));
        i += 1;
      }
      const key = `b-${blockKey++}`;
      blocks.push(
        <ul key={key} className="my-1.5 list-disc space-y-1 pl-5">
          {items.map((item, idx) => (
            <li key={`${key}-li-${idx}`}>{renderInline(item, `${key}-li-${idx}`)}</li>
          ))}
        </ul>,
      );
      continue;
    }

    // 5. Numbered list
    if (/^\s*\d+\.\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i] ?? '')) {
        items.push((lines[i] ?? '').replace(/^\s*\d+\.\s+/, ''));
        i += 1;
      }
      const key = `b-${blockKey++}`;
      blocks.push(
        <ol key={key} className="my-1.5 list-decimal space-y-1 pl-5">
          {items.map((item, idx) => (
            <li key={`${key}-ol-${idx}`}>{renderInline(item, `${key}-ol-${idx}`)}</li>
          ))}
        </ol>,
      );
      continue;
    }

    // 6. Paragraph
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      (lines[i] ?? '').trim() !== '' &&
      !/^```/.test((lines[i] ?? '').trim()) &&
      !/^#{1,3}\s+/.test((lines[i] ?? '').trim()) &&
      !isListLine(lines[i] ?? '') &&
      !(
        (lines[i] ?? '').includes('|') &&
        lines[i + 1] !== undefined &&
        isTableSeparator(lines[i + 1] ?? '')
      )
    ) {
      paraLines.push(lines[i] ?? '');
      i += 1;
    }
    const key = `b-${blockKey++}`;
    blocks.push(
      <p key={key} className="my-1.5 leading-relaxed first:mt-0 last:mb-0">
        {paraLines.map((pl, idx) => (
          <span key={`${key}-p-${idx}`}>
            {idx > 0 && <br />}
            {renderInline(pl, `${key}-p-${idx}`)}
          </span>
        ))}
      </p>,
    );
  }

  return <div className="space-y-1 break-words text-sm">{blocks}</div>;
}
