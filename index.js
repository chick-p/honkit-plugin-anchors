const { loadHtml } = require("@honkit/html");
const { default: GithubSlugger, slug } = require("github-slugger");

const TEXT_ESCAPES = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  "\u00a0": "&nbsp;",
};

// The htmlparser2 serializer writes the text of these elements as it is, although the parser has
// decoded it, so "&lt;/iframe&gt;" would close the iframe. HonKit does the same.
// <xmp> is left out because the parser does not decode its text, so it would be escaped twice.
function escapeRawText($) {
  $("noscript,iframe,noembed,noframes,plaintext")
    .contents()
    .each(function (_i, node) {
      if (node.type === "text") {
        node.data = node.data.replace(/[&<>\u00a0]/g, (c) => TEXT_ESCAPES[c]);
      }
    });
}

function serialize($) {
  escapeRawText($);
  // loadHtml reads with htmlparser2, but $.html() writes with the parse5 serializer by default, which
  // turns <br> into <br></br>. HonKit reads that as two line breaks. These are the options HonKit uses.
  // https://github.com/honkit/honkit/issues/417
  return $.html({
    _useHtmlParser2: true,
    encodeEntities: "utf8",
    emptyAttrs: true,
  });
}

// insert anchor link into section
function insertAnchors(content, config) {
  const $ = loadHtml(content);
  const { position } = config;
  // HonKit 8 assigns heading ids only after the page hook and keeps ids that are already set,
  // so the ids made here must follow the same rules as HonKit's addHeadingId modifier.
  const slugger = new GithubSlugger();
  const headers = $(":header");
  headers.each(function (_i, elem) {
    const id = $(elem).attr("id");
    if (id) {
      slugger.occurrences[id] ??= 0;
    }
  });
  headers.each(function (_i, elem) {
    const header = $(elem);
    let id = header.attr("id");
    if (!id) {
      // A heading without letters or numbers (e.g. emoji only) gets no id in HonKit 8.
      if (slug(header.text()) === "") {
        return;
      }
      id = slugger.slug(header.text());
      header.attr("id", id);
    }
    const anchor = `<a name="${id}" class="plugin-anchor plugin-anchor--${position}" href="#${id}">
                      <i class="fa fa-link ${position}" aria-hidden="true"></i>
                    </a>`;
    if (position === "before") {
      header.prepend(anchor);
    } else if (position === "after") {
      header.append(anchor);
    }
  });
  return serialize($);
}

module.exports = {
  book: {
    assets: "./assets",
    css: ["plugin.css"],
  },
  hooks: {
    init: function () {
      if (
        !Object.keys(this.book.config.get("pluginsConfig.anchors", {})).length
      ) {
        this.book.config.set("pluginsConfig.anchors", {
          position: "before",
        });
      }
    },
    page: function (page) {
      const config = this.book.config.get("pluginsConfig.anchors", {});
      page.content = insertAnchors(page.content, config);
      return page;
    },
  },
};
