import { Fragment, type ReactNode } from "react";

export function renderCmsInline(value: string) {
  const parts = value.split(/(\*\*[^*]+\*\*|\*[^*]+\*|\x60[^\x60]+\x60|\[[^\]]+\]\(https:\/\/[^)\s]+\))/g);
  return parts.map((part, index) => {
    if (part.startsWith("**") && part.endsWith("**")) return <strong key={index}>{part.slice(2, -2)}</strong>;
    if (part.startsWith("*") && part.endsWith("*")) return <em key={index}>{part.slice(1, -1)}</em>;
    if (part.startsWith("\x60") && part.endsWith("\x60")) return <code key={index}>{part.slice(1, -1)}</code>;
    const link = part.match(/^\[([^\]]+)\]\((https:\/\/[^)\s]+)\)$/);
    if (link) return <a key={index} href={link[2]} target="_blank" rel="noopener noreferrer">{link[1]}</a>;
    return part;
  });
}

/** Render the deliberately small, safe Markdown subset supported by the CMS editor. */
export function renderCmsMarkdown(value: string) {
  const lines = value.replace(/\r\n?/g, "\n").split("\n");
  const output: ReactNode[] = [];
  for (let index = 0; index < lines.length;) {
    const line = lines[index];
    if (!line.trim()) {
      index += 1;
      continue;
    }

    if (/^\x60{3}/.test(line)) {
      const language = line.slice(3).trim();
      const code: string[] = [];
      index += 1;
      while (index < lines.length && !/^\x60{3}\s*$/.test(lines[index])) {
        code.push(lines[index]);
        index += 1;
      }
      if (index < lines.length) index += 1;
      output.push(<pre key={index} data-language={language || undefined}><code>{code.join("\n")}</code></pre>);
      continue;
    }

    if (/^(?:---+|___+|\*\*\*+)\s*$/.test(line)) {
      output.push(<hr key={index} />);
      index += 1;
      continue;
    }

    const heading = line.match(/^(#{1,3})\s+(.+)$/);
    if (heading) {
      const Tag = heading[1].length === 1 ? "h2" : heading[1].length === 2 ? "h3" : "h4";
      output.push(<Tag key={index}>{renderCmsInline(heading[2])}</Tag>);
      index += 1;
      continue;
    }

    if (/^>\s?/.test(line)) {
      const quote: string[] = [];
      while (index < lines.length && /^>\s?/.test(lines[index])) {
        quote.push(lines[index].replace(/^>\s?/, ""));
        index += 1;
      }
      output.push(<blockquote key={index}>{quote.map((item, itemIndex) => <p key={itemIndex}>{renderCmsInline(item)}</p>)}</blockquote>);
      continue;
    }

    if (/^[-*]\s+/.test(line)) {
      const items: string[] = [];
      while (index < lines.length && /^[-*]\s+/.test(lines[index])) {
        items.push(lines[index].replace(/^[-*]\s+/, ""));
        index += 1;
      }
      output.push(<ul key={index}>{items.map((item, itemIndex) => <li key={itemIndex}>{renderCmsInline(item)}</li>)}</ul>);
      continue;
    }

    if (/^\d+\.\s+/.test(line)) {
      const items: string[] = [];
      while (index < lines.length && /^\d+\.\s+/.test(lines[index])) {
        items.push(lines[index].replace(/^\d+\.\s+/, ""));
        index += 1;
      }
      output.push(<ol key={index}>{items.map((item, itemIndex) => <li key={itemIndex}>{renderCmsInline(item)}</li>)}</ol>);
      continue;
    }

    const paragraph: string[] = [line];
    index += 1;
    while (
      index < lines.length &&
      lines[index].trim() &&
      !/^(#{1,3})\s+|^>\s?|^[-*]\s+|^\d+\.\s+|^\x60{3}|^(?:---+|___+|\*\*\*+)\s*$/.test(lines[index])
    ) {
      paragraph.push(lines[index]);
      index += 1;
    }
    output.push(
      <p key={index}>
        {paragraph.map((part, partIndex) => (
          <Fragment key={partIndex}>
            {partIndex ? <br /> : null}
            {renderCmsInline(part)}
          </Fragment>
        ))}
      </p>
    );
  }
  return output;
}
