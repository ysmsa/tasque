import { describe, expect, it } from "vitest";
import { renderMarkdownHtml } from "./markdown";

describe("renderMarkdownHtml", () => {
  it("escapes unsafe HTML while rendering headings and wiki links", () => {
    const html = renderMarkdownHtml("# Title\n<script>alert(1)</script>\nSee [[Project Alpha|Alpha]]");
    expect(html).toContain("<h1>Title</h1>");
    expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(html).toContain('data-wikilink="Project Alpha"');
    expect(html).toContain(">Alpha</button>");
  });
});
