const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const test = require("node:test");

const plugin = fs.readFileSync(path.join(__dirname, "..", "peppercarrot_official.js"), "utf8");

function instance(reply) {
    const calls = [];
    const context = vm.createContext({
        sendMessage: async (message) => {
            assert.equal(message.method, "http");
            assert.equal(message.http_method, "GET");
            calls.push(message.url);
            return reply(message.url);
        },
    });
    // Parent staging CI supplies Venera's actual assets/init.js; the independent
    // repo can run the same fixtures with a small documented API stand-in.
    if (process.env.VENERA_INIT_JS) {
        vm.runInContext(fs.readFileSync(process.env.VENERA_INIT_JS, "utf8"), context);
    } else {
        vm.runInContext(`
            class ComicSource {}
            function Comic(data) { Object.assign(this, data); }
            function ComicDetails(data) { Object.assign(this, data); }
            const Network = {get: (url, headers) => sendMessage({method:"http",
                http_method:"GET", url, headers})};
        `, context);
    }
    assert.match(plugin.split("\n")[0], /^class PepperCarrotOfficial extends ComicSource/);
    const source = vm.runInContext(`(() => { ${plugin}
      return new PepperCarrotOfficial();
    })()`, context);
    // Mirror the Dart parser's registry assignment and search invocation.
    context.fixtureSource = source;
    vm.runInContext(`
      ComicSource.sources ??= {};
      ComicSource.sources.peppercarrot_official = fixtureSource;
    `, context);
    const search = query => vm.runInContext(
        `ComicSource.sources.peppercarrot_official.search.load(${JSON.stringify(query)}, [], 1)`,
        context);
    return {source, calls, search};
}

const site = "https://www.peppercarrot.com";
const index = site + "/0_sources/episodes-v1.json";
const stem = "Pepper-and-Carrot_by-David-Revoy_E07P";
const row = {name: "ep07_Test-Story", translated_languages: ["cn", "en", "fr"],
    total_pages: 2, pages: {title: stem+"00.jpg", 1: stem+"01.gif", credits: stem+"02.jpg"}};
const setup = (rows = [row]) => instance(() => ({status:200, body: JSON.stringify(rows)}));

test("browse and search use only metadata, with exact numbers and available translations", async () => {
    const {source, calls} = setup();
    const list = await source.explore[0].load(1);
    assert.deepEqual(Array.from(list.comics, c => c.id), ["en-7","cn-7"]);
    assert.ok(list.comics.every(c => c.cover === "" && c.maxPage === 3));
    for (const q of ["Test story", "ep07", "#7", "第7话", "Pepper&Carrot"]) {
        assert.equal((await source.search.load(q, [], 1)).comics.length, 2);
    }
    assert.equal((await source.search.load("17", [], 1)).comics.length, 0);
    assert.equal((await source.explore[0].load(2)).comics.length, 0);
    assert.deepEqual(calls, Array(7).fill(index));
    await assert.rejects(setup([{...row,translated_languages:["en"]}]).source.comic.loadEp("cn-7"));
});

test("official Chinese title, series and numbered aliases route to the correct bilingual episode", async () => {
    const officialRow = {...row, name: "ep07_The-Wish"};
    const {search, calls} = setup([officialRow]);
    for (const query of ["The Wish", "ep07", "第7话", "第7集", "第 ７ 集", "此心彼愿",
        "彼愿", "第7集：此心彼愿", "小辣椒与萝卜头"]) {
        const result = await search(query);
        assert.deepEqual(Array.from(result.comics, comic => comic.id), ["en-7", "cn-7"]);
        assert.equal(result.maxPage, 1);
    }
    for (const query of ["17", "第8集", "不存在的标题"]) {
        assert.equal((await search(query)).comics.length, 0);
    }
    assert.deepEqual(calls, Array(12).fill(index));
});

test("never assign an alias to an unreviewed directory or unavailable Chinese edition", async () => {
    assert.equal((await setup().search("此心彼愿")).comics.length, 0);
    const onlyEnglish = setup([{...row, name: "ep07_The-Wish", translated_languages: ["en"]}]);
    assert.equal((await onlyEnglish.search("此心彼愿")).comics.length, 0);
    assert.equal((await onlyEnglish.search("第7集")).comics.length, 1);
    const failure = instance(() => ({status:503, body:""}));
    await assert.rejects(failure.search("此心彼愿"), /index unavailable/);
    assert.deepEqual(failure.calls, [index]);
});

test("details link to original and reader preserves title, animation and final credits", async () => {
    const {source, calls} = setup();
    const info = await source.comic.loadInfo("cn-7");
    assert.equal(info.url, site+"/cn/webcomic/ep07_Test-Story.html");
    assert.match(info.description, /David Revoy.*CC BY 4.0/);
    assert.match(info.description, /creativecommons.org\/licenses\/by\/4.0/);
    assert.ok(info.description.includes(site+"/cn/webcomic-sources/ep07_Test-Story__files.html"));
    assert.equal(info.cover, "");
    const result = await source.comic.loadEp("cn-7");
    assert.deepEqual(Array.from(result.images), ["00.jpg","01.gif","02.jpg"].map(s =>
        site+"/0_sources/ep07_Test-Story/low-res/cn_"+stem+s));
    assert.deepEqual(calls, [index,index]);
});

test("reject invalid IDs before GET and fail closed on unsafe, incomplete or ambiguous metadata", async () => {
    const {source,calls} = setup();
    for (const id of ["cn-0","en-07","zh-7","en-7/..","en-7\n",7,null]) {
        await assert.rejects(source.comic.loadEp(id));
    }
    assert.equal(calls.length, 0);
    for (const patch of [{name:"ep07_../bad"},{name:"ep07_Test%2f"},{name:"ep00_Test"},
        {total_pages:0},{total_pages:100},{total_pages:2.5},{total_pages:"2"},
        {pages:{...row.pages,credits:null}},{pages:{...row.pages,1:"https://evil.example/x.jpg"}},
        {pages:{...row.pages,1:stem+"02.jpg"}},{pages:{...row.pages,2:stem+"02.jpg"}}]) {
        await assert.rejects(setup([{...row,...patch}]).source.comic.loadEp("en-7"));
    }
    await assert.rejects(setup([row,row]).source.comic.loadInfo("en-7"));
    for (const reply of [{status:503},{status:200,body:"bad"},{status:200,body:" ".repeat(524289)}]) {
        await assert.rejects(instance(()=>reply).source.explore[0].load(1));
    }
});

if (process.env.PEPPER_INDEX_FILE) test("offline official snapshot", async () => {
    const rows = JSON.parse(fs.readFileSync(process.env.PEPPER_INDEX_FILE, "utf8"));
    const {source,calls,search} = setup(rows);
    const {comics} = await source.explore[0].load(1);
    // Validate the versioned title table against the official snapshot when supplied.
    // The snapshot contains only metadata; these search calls use injected replies.
    if (process.env.PEPPER_CN_TITLES_FILE) {
        const officialTitles = JSON.parse(fs.readFileSync(process.env.PEPPER_CN_TITLES_FILE, "utf8"));
        assert.deepEqual(JSON.parse(JSON.stringify(source._cnTitles)), officialTitles);
    }
    for (const r of rows.filter(r => r.translated_languages.includes("cn"))) {
        const alias = source._cnTitles[r.name];
        if (!alias) continue; // Newly added episodes require an explicit title review.
        const id = "cn-" + Number(r.name.split("_")[0].slice(2));
        assert.ok((await search(alias)).comics.some(comic => comic.id === id));
    }
    assert.equal(comics.length, rows.reduce((n,r) => n+["en","cn"].filter(l=>r.translated_languages.includes(l)).length,0));
    let pages = 0;
    for (const comic of comics) {
        const {images} = await source.comic.loadEp(comic.id);
        const [lang,num] = comic.id.split("-");
        const r = rows.find(r=>Number(r.name.split("_")[0].slice(2))===Number(num));
        assert.equal(images.length, r.total_pages+1);
        assert.ok(images.at(-1).endsWith("/"+lang+"_"+r.pages.credits));
        pages += images.length;
    }
    assert.ok(calls.every(url=>url===index));
    console.log(comics.length, "editions,", pages, "page URLs");
});
