# Venera comic source configuration

Independent repository starter. Venera's actual Comic Source UI consumes
a JSON array containing name, key, version and fileName, plus optional
absolute url and bounded plain-text description. Relative JS files are resolved next to index.json. Never add
unreviewed or unauthorized plugins. Only reviewed, active entries in catalog.json are generated into index.json.

## First reviewed source: xkcd (personal, noncommercial)

The original adapter uses the documented official JSON API
(https://xkcd.com/json.html). Its static comics are by Randall Munroe under
[CC BY-NC 2.5](https://xkcd.com/license.html); the source is intended only for
noncommercial personal reading and preserves attribution and original links.
Latest comic and exact numeric search use one metadata request each. Static
images only; interactive comics are not supported. No accounts, scraping,
archive crawl, mirrored images or bulk downloads. Published config contains
only the adapter and source metadata, not any comics. The plugin URL can be
filled in when the independent repository is created; users can import the
local JS for testing in the meantime.

Local fixture tests exercise the actual Venera JS API through assets/init.js
in staging CI, and a documented mock in the independent repository. These are
protocol/contract tests with synthetic data, not live source or phone tests.
Do not claim actual QuickJS device verification until performed.

1. Review the source's terms, copyright and plugin license, then record
   rightsUrl and lastReviewed (UTC date), and bump version.
2. Add an approved local JS file or approved HTTPS plugin URL. Read and verify
   the code before publication; CI does not execute arbitrary or download plugins; only the named reviewed
   xkcd, Pepper&Carrot and Browserling adapters are run against synthetic fixtures.
3. Run python3 validate.py to generate the compatible index; run
   python3 -m unittest discover -s tests, python3 validate.py --check and
   node --test tests/*.test.js.
4. Configure the index URL in Venera's Comic Source settings only after the
   repository is actually hosted and accessible. Private raw URLs may require
   authentication; never embed tokens in URLs. Host only approved metadata
   when using a public index.

Weekly CI validates syntax, uniqueness, local file existence, generated index
and review age (90 days). It does not automatically test third-party websites
or assume availability; manually check documented source URLs and terms,
disable stale/broken/unauthorized sources, increment version of changed plugins.

## Pepper&Carrot (independent reader)

[Pepper&Carrot](https://www.peppercarrot.com/en/webcomics/peppercarrot.html)
by David Revoy and contributors is licensed under
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
The artwork is unchanged. Each edition retains the full final credits page,
including translation and proofreading credits. No affiliation or endorsement.
See the author's [attribution guidance](https://www.peppercarrot.com/en/documentation/120_License_best_practices.html)
and [October 2026 statement against AI-generated derivatives](https://www.davidrevoy.com/article1178/license-update-ai-derivation-prohibited-on-all-my-art-lore-stories-and-comics).
This independent adapter is software for displaying original, unmodified image
files only; no AI-generated artwork, story, translation or derivative is made.
Episode details also link to the official edition's full attribution page.

Browse or search by English directory title, official Simplified Chinese
episode title (e.g. 此心彼愿), series name (Pepper&Carrot / 小辣椒与萝卜头),
or episode number (e.g. ep07, 第7话 or 第7集). English and 简体中文 appear
separately only when listed; the existing result titles and IDs are unchanged.
The adapter embeds the official titles for the 39 Simplified Chinese editions
verified on 2027-01-01 against the [official Chinese directory](https://www.peppercarrot.com/cn/webcomics/peppercarrot.html)
and v1 metadata. Titles are existing official metadata by David Revoy and
contributors (CC BY 4.0), with per-edition attribution links retained.
No title translation was generated. Match by full episode directory name and
use aliases only when the current API confirms that a Chinese edition exists.
Future episodes can still be found by English title or number until their
official Chinese metadata is explicitly reviewed and added.
The [official API guide](https://www.peppercarrot.com/go/documentation/130_API.html)
describes the low-res path and inclusive numbering. Use the current
[v1 metadata](https://www.peppercarrot.com/0_sources/episodes-v1.json)
with name, translated_languages and explicit pages, including GIFs.
The [official site](https://www.peppercarrot.com/en/) labels cn as Chinese
(Simplified). One metadata GET per operation. Covers are intentionally blank.
Only opening an edition returns its page URLs. No image mirror or crawler.

To check an already saved metadata snapshot offline with the real JS API,
run `VENERA_INIT_JS=/path/to/assets/init.js PEPPER_INDEX_FILE=/path/to/episodes-v1.json node --test tests/peppercarrot.test.js`.
An optional `PEPPER_CN_TITLES_FILE` JSON object mapping official episode directory
names to the Chinese directory's existing titles independently checks the embedded
alias table. Keep source snapshots local, not mirrored in this repository.
This checks metadata search and URL generation only. It does not verify live image
delivery or device rendering.

## Browserling Webcomic (personal, noncommercial)

[Browserling's webcomic](https://comic.browserling.com/) expressly licenses
its cartoons and jokes under [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/).
Use this independent adapter only for noncommercial personal reading.
Attribution, link to the original cartoon and license remain visible in details;
the original image is displayed unchanged. No affiliation, image mirroring,
archive download, proxy circumvention, account or paid service.

The [author's official API manual](https://comic.browserling.com/manual)
documents [cartoons.json](https://comic.browserling.com/cartoons.json). One GET
per explicit browse, search, details or reader operation; title/tag matching
is performed locally in returned metadata. Search by English title, topic
(e.g. math), or exact positive ID (e.g. 103), no general Chinese-title search.
The archive contains 103 cartoons as of review; latest existing entry is 2019,
not a live weekly release promise. Pagination is local to each response;
covers are blank to avoid prefetching images. Only the selected reader returns
a single same-host static PNG URL.

Reviewed 2027-01-01. On macOS a normal anonymous GET obtained HTTP 200,
application/json, 346,015 bytes and 103 IDs (1–103), all PNG URLs on the
official host. An earlier cloud GET returned 403; access can differ by
environment, and the plugin surfaces errors rather than bypassing them.
No image was downloaded during validation. Synthetic tests use the actual
Venera JS API when VENERA_INIT_JS is provided. A local, uncommitted projection
of the observed official metadata also verified all 103 original page URLs
via that API; no real QuickJS device or image delivery test yet.
No third-party website is contacted by CI.
