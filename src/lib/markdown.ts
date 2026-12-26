/**
 * Lightweight, safe Markdown-to-HTML renderer with `[[Wiki Link]]` support.
 * Escapes all raw HTML first so user notes can never inject unsafe markup.
 */
function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function renderInline(line: string): string {
  let out = escapeHtml(line);
  // Inline code
  out = out.replace(/`([^`]+)`/g, "<code>$1</code>");
  // Bold + italic
  out = out.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  out = out.replace(/\*([^*]+)\*/g, "<em>$1</em>");
  // Wiki links [[Target]] or [[Target|Label]]
  out = out.replace(/\[\[([^\]]+)\]\]/g, (_match, inner: string) => {
    const [target, label] = inner.split("|");
    const cleanTarget = target.trim();
    const cleanLabel = (label ?? target).trim();
    return `<button type="button" class="wiki-link" data-wikilink="${cleanTarget}">${cleanLabel}</button>`;
  });
  // Standard markdown links [text](https://...)
  out = out.replace(
    /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,
    '<a href="$2" target="_blank" rel="noreferrer">$1</a>',
  );
  return out;
}

export function renderMarkdownHtml(markdown: string): string {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const html: string[] = [];
  let inCode = false;
  let inList = false;

  const closeList = () => {
    if (inList) {
      html.push("</ul>");
      inList = false;
    }
  };

  for (const line of lines) {
    if (line.trim().startsWith("```")) {
      closeList();
      if (!inCode) {
        inCode = true;
        html.push("<pre><code>");
      } else {
        inCode = false;
        html.push("</code></pre>");
      }
      continue;
    }

    if (inCode) {
      html.push(`${escapeHtml(line)}\n`);
      continue;
    }

    const heading = line.match(/^(#{1,3})\s+(.*)$/);
    if (heading) {
      closeList();
      const level = heading[1].length;
      html.push(`<h${level}>${renderInline(heading[2])}</h${level}>`);
      continue;
    }

    const taskItem = line.match(/^[-*]\s+\[( |x|X)\]\s+(.*)$/);
    if (taskItem) {
      if (!inList) {
        html.push('<ul class="md-list">');
        inList = true;
      }
      const checked = taskItem[1].toLowerCase() === "x" ? " checked" : "";
      html.push(`<li><input type="checkbox" disabled${checked} /> ${renderInline(taskItem[2])}</li>`);
      continue;
    }

    const listItem = line.match(/^[-*]\s+(.*)$/);
    if (listItem) {
      if (!inList) {
        html.push('<ul class="md-list">');
        inList = true;
      }
      html.push(`<li>${renderInline(listItem[1])}</li>`);
      continue;
    }

    closeList();
    if (!line.trim()) {
      html.push("<br />");
    } else if (line.startsWith("> ")) {
      html.push(`<blockquote>${renderInline(line.slice(2))}</blockquote>`);
    } else {
      html.push(`<p>${renderInline(line)}</p>`);
    }
  }

  closeList();
  if (inCode) html.push("</code></pre>");
  return html.join("\n");
}
