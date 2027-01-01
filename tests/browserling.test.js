const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const test = require("node:test");

const plugin = fs.readFileSync(path.join(__dirname, "..", "browserling_official_personal.js"), "utf8");
const site = "https://comic.browserling.com";
const index = site + "/cartoons.json";
function setup(rows, reply) {
    const calls = [];
    const context = vm.createContext({
        sendMessage: async message => {
            assert.equal(message.method,"http");
            assert.equal(message.http_method,"GET");
            assert.equal(message.url,index);
            calls.push(message.url);
            return reply ?? {status:200, body:JSON.stringify(rows)};
        },
    });
    if (process.env.VENERA_INIT_JS) {
        vm.runInContext(fs.readFileSync(process.env.VENERA_INIT_JS,"utf8"),context);
    } else {
        vm.runInContext(`
            class ComicSource {}
            function Comic(data) { Object.assign(this, data); }
            function ComicDetails(data) { Object.assign(this, data); }
            const Network = {get:(url,headers)=>sendMessage({method:"http",http_method:"GET",url,headers})};
        `,context);
    }
    const source = vm.runInContext(`(() => { ${plugin}
      return new BrowserlingOfficialPersonal();
    })()`,context);
    return {source,calls};
}
const row = n => ({id:n,title:"Synthetic title "+n,url:site+"/"+n,
    cartoon_png:site+"/synthetic-"+n+".png",tags:[{name:"Test keyword"}]});
const ids = list => Array.from(list.comics,c=>c.id);

test("browse, search by exact number/title/tag and paginate without image previews", async () => {
    const rows = Array.from({length:35},(_,i)=>row(i+1));
    const {source,calls} = setup(rows);
    const first = await source.explore[0].load(1);
    assert.equal(first.maxPage,2);
    assert.equal(first.comics.length,30);
    assert.ok(first.comics.every(c=>c.cover===""));
    assert.deepEqual(ids(await source.explore[0].load(2)),["5","4","3","2","1"]);
    assert.deepEqual(ids(await source.search.load("  12 ",[],1)),["12"]);
    assert.deepEqual(ids(await source.search.load("sYnThEtIc TiTlE 12",[],1)),["12"]);
    assert.equal((await source.search.load("KEYWORD",[],2)).comics.length,5);
    assert.equal((await source.search.load("unknown",[],1)).comics.length,0);
    assert.equal((await source.search.load("",[],1)).comics.length,0);
    assert.equal((await source.explore[0].load(-1)).comics.length,0);
    assert.equal(calls.length,6);
});

test("details preserve original creator and license; only reader returns one original static image URL",async()=>{
    const {source,calls}=setup([row(12)]);
    const info=await source.comic.loadInfo("12");
    assert.match(info.description,/Browserling.*CC BY-NC 4.0/);
    assert.ok(info.description.includes("https://creativecommons.org/licenses/by-nc/4.0/"));
    assert.equal(info.url,site+"/12");
    assert.equal(info.cover,"");
    assert.deepEqual(Array.from((await source.comic.loadEp("12")).images),[row(12).cartoon_png]);
    assert.equal(source.comic.link.linkToId(site+"/12"),"12");
    assert.equal(source.comic.link.linkToId(site+"/12?redirect=x"),null);
    assert.equal(calls.length,2);
});

test("reject malformed, oversized, duplicate or unsafe API data; no invalid ID network requests", async ()=>{
    const {source,calls}=setup([row(1)]);
    for(const bad of ["0","01","1/..",1,"1\n"]) await assert.rejects(source.comic.loadEp(bad));
    assert.equal(calls.length,0);
    for(const patch of [{id:0},{id:"12"},{title:""},{url:"https://evil.example/1"},
        {cartoon_png:"https://evil.example/a.png"},{cartoon_png:site+"/../a.png"},
        {cartoon_png:site+"/a.png?other=1"},{tags:[{name:""}]}]) {
        await assert.rejects(setup([{...row(1),...patch}]).source.explore[0].load(1));
    }
    await assert.rejects(setup([row(1),row(1)]).source.explore[0].load(1));
    for(const reply of [{status:403,body:"forbidden"},{status:200,body:"not-json"},
        {status:200,body:" ".repeat(524289)}]) {
        await assert.rejects(setup([],reply).source.explore[0].load(1));
    }
    await assert.rejects(source.comic.loadInfo("2"));
});

if(process.env.BROWSERLING_METADATA_FILE) test("actual official metadata projection, all rows and original PNG URLs", async()=>{
    const rows=JSON.parse(fs.readFileSync(process.env.BROWSERLING_METADATA_FILE,"utf8"));
    const {source,calls}=setup(rows);
    const first=await source.explore[0].load(1);
    let count=first.comics.length;
    for(let i=2;i<=first.maxPage;i++) count+=(await source.explore[0].load(i)).comics.length;
    assert.equal(count,rows.length);
    for(const row of rows) {
        const item=await source.comic.loadEp(String(row.id));
        assert.deepEqual(Array.from(item.images),[row.cartoon_png]);
    }
    assert.ok(calls.every(u=>u===index));
    console.log(count,"official metadata rows and PNG links; no image requests");
});
