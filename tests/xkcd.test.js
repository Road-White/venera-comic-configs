const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const test = require("node:test");

const plugin = fs.readFileSync(path.join(__dirname, "..", "xkcd_official_personal.js"), "utf8");
const fixture = {num: 123, title: "Original synthetic comic", alt: "Original alt text",
    img: "https://imgs.xkcd.com/comics/original-fixture.png"};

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
    assert.match(plugin.split("\n")[0], /^class XkcdOfficialPersonal extends ComicSource/);
    const source = vm.runInContext(`(() => { ${plugin}
      return new XkcdOfficialPersonal();
    })()`, context);
    return {source, calls};
}

const ok = (data = fixture) => ({status: 200, body: JSON.stringify(data)});

test("latest and exact numeric lookup use the documented official API", async () => {
    const {source, calls} = instance(() => ok());
    assert.equal(source.key, "xkcd_official_personal");
    const latest = await source.explore[0].load(1);
    assert.equal(latest.comics[0].id, "123");
    assert.match(latest.comics[0].subtitle, /Randall Munroe.*CC BY-NC/);
    const results = await source.search.load("123", [], 1);
    assert.equal(results.comics[0].title, fixture.title);
    assert.deepEqual(calls, ["https://xkcd.com/info.0.json", "https://xkcd.com/123/info.0.json"]);
    await source.search.load("arbitrary text", [], 1);
    await source.explore[0].load(2);
    assert.equal(calls.length, 2);
});

test("details retain attribution and official URL; reader returns one validated image", async () => {
    const {source, calls} = instance(() => ok());
    const details = await source.comic.loadInfo("123");
    assert.equal(details.url, "https://xkcd.com/123/");
    assert.match(details.description, /https:\/\/xkcd\.com\/license\.html/);
    assert.match(details.description, /Original alt text/);
    const chapter = await source.comic.loadEp("123");
    assert.deepEqual(Array.from(chapter.images), [fixture.img]);
    assert.equal(source.comic.link.linkToId("https://xkcd.com/123/"), "123");
    assert.equal(source.comic.link.linkToId("https://evil.example/123/"), null);
    assert.equal(calls.length, 2);
});

test("404, invalid IDs and malformed or off-site images fail safely", async () => {
    const missing = instance(() => ({status: 404, body: ""}));
    assert.equal((await missing.source.search.load("404", [], 1)).comics.length, 0);
    await assert.rejects(missing.source.comic.loadInfo("404"), /not found/);
    const noRequest = instance(() => { throw Error("Unexpected request"); });
    await assert.rejects(noRequest.source.comic.loadEp("../secret"), /positive xkcd comic number/);
    assert.equal(noRequest.calls.length, 0);
    for (const bad of [
        {...fixture, num: 456},
        {...fixture, img: "https://evil.example/comic.png"},
        {...fixture, img: "https://imgs.xkcd.com/comics/../secret.png"},
        {...fixture, img: "https://imgs.xkcd.com/comics/%2e%2e/secret.png"},
        {...fixture, img: "https://imgs.xkcd.com/comics/interact.html"},
    ]) {
        const {source} = instance(() => ok(bad));
        await assert.rejects(source.comic.loadEp("123"));
    }
});
