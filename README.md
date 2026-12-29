# Venera comic source configuration

Independent repository starter. Venera's actual Comic Source UI consumes
a JSON array containing name, key, version and fileName, plus optional
absolute url. Relative JS files are resolved next to index.json. Never add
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
   xkcd adapter is run against synthetic fixtures.
3. Run python3 validate.py to generate the compatible index; run
   python3 -m unittest discover -s tests, python3 validate.py --check and
   node --test tests/xkcd.test.js.
4. Configure the index URL in Venera's Comic Source settings only after the
   repository is actually hosted and accessible. Private raw URLs may require
   authentication; never embed tokens in URLs. Host only approved metadata
   when using a public index.

Weekly CI validates syntax, uniqueness, local file existence, generated index
and review age (90 days). It does not automatically test third-party websites
or assume availability; manually check documented source URLs and terms,
disable stale/broken/unauthorized sources, increment version of changed plugins.
