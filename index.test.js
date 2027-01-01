import { expect, test } from "vitest";
import { buildBook, extractPageContent } from "./test-helpers/build-book.js";

const build = (content) => {
  const output = buildBook({
    pluginDir: __dirname,
    bookJson: {
      title: "Test Book",
      plugins: ["anchors"],
    },
    files: {
      "README.md": content,
      "SUMMARY.md": "# Summary\n\n* [Introduction](README.md)",
    },
  });
  return extractPageContent(output.get("index.html"));
};

const headingIds = (content) =>
  [...content.matchAll(/<h[1-6](?: id="([^"]*)")?>/g)].map(([, id]) => id);

test("Generate anchor link", () => {
  const content = build("# Title {#title}");
  expect(
    content,
  ).toEqual(`<h1 id="title"><a name="title" class="plugin-anchor plugin-anchor--before" href="#title">
                      <i class="fa fa-link before" aria-hidden="true"></i>
                    </a>Title</h1>`);
});

test("Generate heading ids as HonKit 8 does", () => {
  const content = build(
    [
      "## The post_new view",
      "## Example",
      "## Example",
      "## Party 🎉 time",
      "## 日本語の見出し",
    ].join("\n\n"),
  );
  expect(headingIds(content)).toEqual([
    "the-post_new-view",
    "example",
    "example-1",
    "party--time",
    "日本語の見出し",
  ]);
});

test("Do not reuse an id that is written in the source", () => {
  const content = build("## Example\n\n## Other {#example}");
  expect(headingIds(content)).toEqual(["example-1", "example"]);
});

test("Do not add an anchor to a heading without letters or numbers", () => {
  const content = build("## 🎉");
  expect(content).toEqual("<h2>🎉</h2>");
});

test("Keep void elements and escaped text as they are", () => {
  const content = build('a<br>b &lt;i&gt; 日本語\n\n<img src="a.png">');
  expect(content.match(/<br\s*\/?>/g)).toHaveLength(1);
  expect(content.match(/<img/g)).toHaveLength(1);
  expect(content).toContain("b &lt;i&gt; 日本語");
});

test("Keep text escaped inside iframe and noscript", () => {
  const source = [
    '<iframe src="x">a &lt;/iframe&gt; &amp;amp; b</iframe>',
    "<noscript>&lt;b&gt;</noscript>",
  ];
  const content = build(source.join("\n\n"));
  for (const html of source) {
    expect(content).toContain(html);
  }
});
