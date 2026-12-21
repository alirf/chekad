import { createElement, type ReactNode } from "react";
import { renderToString } from "katex";
import "katex/dist/katex.min.css";

function renderMath(expression: string, displayMode: boolean): ReactNode {
  const html = renderToString(expression, {
    displayMode,
    output: "htmlAndMathml",
    throwOnError: false,
    strict: "warn",
    trust: false,
  });
  return (
    <span
      className={displayMode ? "math-display" : "math-inline"}
      dir="ltr"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

function safeMarkdownHref(value: string): string | undefined {
  const href = value.trim();
  if (!href || /[\u0000-\u0020\\]/.test(href)) return;
  if (href.startsWith("/") && !href.startsWith("//")) return href;
  try {
    const url = new URL(href);
    if (url.protocol === "https:" && !url.username && !url.password) return url.toString();
  } catch {
    // Invalid URLs are rendered as ordinary text.
  }
}

function renderInline(value: string): ReactNode[] {
  return value.split(/(\[[^\]\n]+\]\([^)\s]+\)|\$\$[^$]+\$\$|\$(?!\$)[^$\n]+\$|\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g).map((part, index) => {
    const link = part.match(/^\[([^\]]+)\]\(([^)\s]+)\)$/);
    if (link) {
      const href = safeMarkdownHref(link[2]);
      if (!href) return <span key={index}>{part}</span>;
      const external = href.startsWith("https://");
      return <a key={index} href={href} {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}>{link[1]}</a>;
    }
    if (part.startsWith("$$") && part.endsWith("$$")) return <span key={index}>{renderMath(part.slice(2, -2), true)}</span>;
    if (part.startsWith("$") && part.endsWith("$")) return <span key={index}>{renderMath(part.slice(1, -1), false)}</span>;
    if (part.startsWith("**") && part.endsWith("**")) return <strong key={index}>{part.slice(2, -2)}</strong>;
    if (part.startsWith("*") && part.endsWith("*")) return <em key={index}>{part.slice(1, -1)}</em>;
    if (part.startsWith("`") && part.endsWith("`")) return <code key={index} dir="ltr">{part.slice(1, -1)}</code>;
    return <span key={index}>{part}</span>;
  });
}

function tableCells(line: string): string[] {
  const value = line.trim().replace(/^\|/, "").replace(/\|$/, "");
  return value.split("|").map((cell) => cell.trim());
}

function isTableDelimiter(line: string): boolean {
  const cells = tableCells(line);
  return cells.length >= 2 && cells.every((cell) => /^:?-{3,}:?$/.test(cell));
}

function isOrderedListItem(line: string): boolean {
  return /^\s*\d+[.)]\s+/.test(line);
}

export function MarkdownContent({ source }: { source: string }) {
  const lines = source.replace(/\r\n/g, "\n").split("\n");
  const blocks: ReactNode[] = [];
  let index = 0;
  // Markdown headings live inside a page that already owns its H1. Map content
  // headings below that level and clamp jumps so the resulting outline stays valid.
  let previousHeadingLevel = 1;
  while (index < lines.length) {
    const line = lines[index].trim();
    if (!line) { index += 1; continue; }

    if (line.startsWith("$$")) {
      const firstLine = line.slice(2);
      let expression = "";
      if (firstLine.endsWith("$$") && firstLine.length > 2) {
        expression = firstLine.slice(0, -2);
        index += 1;
      } else {
        const equationLines = firstLine ? [firstLine] : [];
        index += 1;
        while (index < lines.length && !lines[index].trim().endsWith("$$")) {
          equationLines.push(lines[index]);
          index += 1;
        }
        if (index < lines.length) {
          equationLines.push(lines[index].trim().slice(0, -2));
          index += 1;
        }
        expression = equationLines.join("\n");
      }
      blocks.push(
        <div key={index} className="my-5 overflow-x-auto text-center" dir="ltr">
          {renderMath(expression, true)}
        </div>,
      );
      continue;
    }

    const heading = line.match(/^(#{1,6})\s+(.+)$/);
    if (heading) {
      const requestedLevel = heading[1].length + 1;
      const headingLevel = Math.max(2, Math.min(requestedLevel, previousHeadingLevel + 1, 6));
      const headingTag = ("h" + headingLevel) as "h2" | "h3" | "h4" | "h5" | "h6";
      blocks.push(createElement(headingTag, { key: index }, renderInline(heading[2])));
      previousHeadingLevel = headingLevel;
      index += 1;
      continue;
    }

    if (index + 1 < lines.length && line.includes("|") && isTableDelimiter(lines[index + 1])) {
      const headers = tableCells(line);
      index += 2;
      const rows: string[][] = [];
      while (index < lines.length && lines[index].trim().includes("|")) {
        const cells = tableCells(lines[index]);
        if (cells.some(Boolean)) rows.push(cells);
        index += 1;
      }
      blocks.push(
        <div key={index} className="my-6 overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr>{headers.map((cell, cellIndex) => <th key={cellIndex} scope="col" className="border border-slate-300 bg-slate-50 px-3 py-2 text-right font-bold">{renderInline(cell)}</th>)}</tr>
            </thead>
            <tbody>
              {rows.map((row, rowIndex) => (
                <tr key={rowIndex}>
                  {headers.map((_header, cellIndex) => <td key={cellIndex} className="border border-slate-200 px-3 py-2 align-top">{renderInline(row[cellIndex] || "")}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
      continue;
    }

    if (line.startsWith("> ")) { blocks.push(<blockquote key={index}>{renderInline(line.slice(2))}</blockquote>); index += 1; continue; }
    if (/^[-*] /.test(line)) {
      const items: string[] = [];
      while (index < lines.length && /^\s*[-*] /.test(lines[index])) {
        items.push(lines[index].replace(/^\s*[-*] /, ""));
        index += 1;
      }
      blocks.push(<ul key={index} className="list-disc space-y-1 pr-6">{items.map((item, itemIndex) => <li key={itemIndex}>{renderInline(item)}</li>)}</ul>);
      continue;
    }
    if (isOrderedListItem(line)) {
      const items: string[] = [];
      const start = Number(line.match(/^\s*(\d+)[.)]/)?.[1] || 1);
      while (index < lines.length && isOrderedListItem(lines[index])) {
        items.push(lines[index].replace(/^\s*\d+[.)]\s+/, ""));
        index += 1;
      }
      blocks.push(<ol key={index} start={start} className="list-decimal space-y-1 pr-6">{items.map((item, itemIndex) => <li key={itemIndex}>{renderInline(item)}</li>)}</ol>);
      continue;
    }

    const paragraph: string[] = [];
    while (index < lines.length && lines[index].trim()
      && !/^(#{1,6} |[-*] |> |\$\$)/.test(lines[index].trim())
      && !isOrderedListItem(lines[index])
      && !(index + 1 < lines.length && lines[index].includes("|") && isTableDelimiter(lines[index + 1]))) {
      paragraph.push(lines[index].trim());
      index += 1;
    }
    blocks.push(<p key={index}>{paragraph.map((part, partIndex) => <span key={partIndex}>{renderInline(part)}{partIndex < paragraph.length - 1 ? <br /> : null}</span>)}</p>);
  }
  return <div className="markdown-content">{blocks}</div>;
}
