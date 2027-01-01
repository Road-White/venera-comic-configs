class BrowserlingOfficialPersonal extends ComicSource {
    name = "Browserling Webcomic (personal, noncommercial)"
    key = "browserling_official_personal"
    version = "1.0.0"
    minAppVersion = "1.6.3"
    url = ""

    // Official author API: https://comic.browserling.com/manual
    // Noncommercial only, CC BY-NC 4.0: https://comic.browserling.com/
    // One metadata request per explicit action; no mirrored or transformed images.
    _origin = "https://comic.browserling.com"
    _credit = "Browserling · CC BY-NC 4.0 · personal/noncommercial"
    _license = "https://creativecommons.org/licenses/by-nc/4.0/"
    _pageSize = 30

    _id(value) {
        if (typeof value !== "string" || value.trim() !== value || !/^[1-9][0-9]{0,7}$/.test(value)) {
            throw new Error("Invalid Browserling comic number")
        }
        return value
    }

    _text(value, max) {
        return typeof value === "string" && value.trim().length > 0 &&
            value.length <= max && !/[\u0000-\u001f\u007f]/.test(value)
    }

    async _load() {
        const reply = await Network.get(this._origin + "/cartoons.json", {"Accept":"application/json"})
        if (reply.status !== 200 || typeof reply.body !== "string" ||
            reply.body.length > 524288) throw new Error("Official Browserling API unavailable or too large")
        const data = JSON.parse(reply.body)
        if (!Array.isArray(data) || data.length > 500) throw new Error("Malformed Browserling metadata")
        const ids = new Set()
        const results = []
        for (const row of data) {
            if (!row || !Number.isSafeInteger(row.id) || row.id < 1 ||
                ids.has(row.id) || !this._text(row.title, 300) ||
                row.url !== this._origin + "/" + row.id ||
                typeof row.cartoon_png !== "string" || row.cartoon_png.trim() !== row.cartoon_png ||
                !/^https:\/\/comic\.browserling\.com\/[A-Za-z0-9_-]+\.png$/.test(row.cartoon_png) ||
                !Array.isArray(row.tags) || row.tags.length > 100 ||
                !row.tags.every(tag => tag && this._text(tag.name, 200))) {
                throw new Error("Unsafe or incomplete Browserling metadata")
            }
            const id = this._id(String(row.id))
            ids.add(row.id)
            results.push({id, title: row.title, link: row.url, image: row.cartoon_png,
                tags: row.tags.map(t => t.name)})
        }
        return results.sort((a,b) => Number(b.id)-Number(a.id))
    }

    _summary(row) {
        return new Comic({id:row.id, title:row.title, subtitle:this._credit,
            cover:"", description:this._credit + "\n" + row.link, maxPage:1, language:"en"})
    }

    _list(rows, page) {
        const offset = (page - 1) * this._pageSize
        return {comics:rows.slice(offset,offset+this._pageSize).map(r => this._summary(r)),
            maxPage:Math.max(1, Math.ceil(rows.length / this._pageSize))}
    }

    async _item(id) {
        this._id(id)
        const found = (await this._load()).find(r => r.id === id)
        if (!found) throw new Error("Comic not found")
        return found
    }

    explore = [{
        title:"Browserling archive",
        type:"multiPageComicList",
        load:async page => {
            if (!Number.isSafeInteger(page) || page < 1 || page > 17) return {comics:[], maxPage:1}
            return this._list(await this._load(),page)
        },
    }]

    search = {
        load:async (keyword,options,page) => {
            const q = String(keyword).trim().toLowerCase()
            if (!q || q.length > 200 || !Number.isSafeInteger(page) || page < 1 || page > 17)
                return {comics:[], maxPage:1}
            const rows = await this._load()
            const filtered = /^[1-9][0-9]{0,7}$/.test(q)
                ? rows.filter(r => r.id === q)
                : rows.filter(r => r.title.toLowerCase().includes(q) ||
                    r.tags.some(tag => tag.toLowerCase().includes(q)))
            return this._list(filtered,page)
        },
    }

    comic = {
        loadInfo:async id => {
            const row = await this._item(id)
            return new ComicDetails({title:row.title, subtitle:this._credit, cover:"",
                description:this._credit+"\n"+row.link+"\n"+this._license,
                url:row.link, tags:{"License":["CC BY-NC 4.0"],"Topics":row.tags}, maxPage:1})
        },
        loadEp:async id => ({images:[(await this._item(id)).image]}),
        idMatch:"^[1-9][0-9]{0,7}$",
        link:{
            domains:["comic.browserling.com"],
            linkToId:url => {
                if (typeof url !== "string" || url.trim() !== url) return null
                const m = /^https:\/\/comic\.browserling\.com\/([1-9][0-9]{0,7})\/?$/.exec(url)
                return m ? m[1] : null
            },
        },
    }
}
