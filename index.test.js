import path from "node:path";
import tester from "honkit-tester";
import { expect, test } from "vitest";

const build = (content) =>
  tester
    .builder()
    .withContent(content)
    .withLocalPlugin(path.join(__dirname, "."))
    .withBookJson({
      title: "Test Book",
      plugins: ["anchors"],
    })
    .create()
    .then((result) => result.get("index.html").content);

const headingIds = (content) =>
  [...content.matchAll(/<h[1-6](?: id="([^"]*)")?>/g)].map(([, id]) => id);

test("Generate anchor link", async () => {
  const content = await build("# Title {#title}");
  expect(
    content,
  ).toEqual(`<h1 id="title"><a name="title" class="plugin-anchor plugin-anchor--before" href="#title">
                      <i class="fa fa-link before" aria-hidden="true"></i>
                    </a>Title</h1>`);
});

test("Generate heading ids as HonKit 8 does", async () => {
  const content = await build(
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

test("Do not reuse an id that is written in the source", async () => {
  const content = await build("## Example\n\n## Other {#example}");
  expect(headingIds(content)).toEqual(["example-1", "example"]);
});

test("Do not add an anchor to a heading without letters or numbers", async () => {
  const content = await build("## 🎉");
  expect(content).toEqual("<h2>🎉</h2>");
});

test("Keep void elements and escaped text as they are", async () => {
  const content = await build('a<br>b &lt;i&gt; 日本語\n\n<img src="a.png">');
  expect(content.match(/<br\s*\/?>/g)).toHaveLength(1);
  expect(content.match(/<img/g)).toHaveLength(1);
  expect(content).toContain("b &lt;i&gt; 日本語");
});

test("Keep text escaped inside iframe and noscript", async () => {
  const source = [
    '<iframe src="x">a &lt;/iframe&gt; &amp;amp; b</iframe>',
    "<noscript>&lt;b&gt;</noscript>",
  ];
  const content = await build(source.join("\n\n"));
  for (const html of source) {
    expect(content).toContain(html);
  }
});
