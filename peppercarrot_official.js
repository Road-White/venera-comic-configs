class PepperCarrotOfficial extends ComicSource {
    name = "Pepper&Carrot (unofficial reader)"
    key = "peppercarrot_official"
    version = "1.1.0"
    minAppVersion = "1.6.3"
    url = "https://raw.githubusercontent.com/Road-White/venera-comic-configs/main/peppercarrot_official.js"
    _site = "https://www.peppercarrot.com"
    _credit = "Pepper&Carrot © David Revoy and contributors · CC BY 4.0"
    _id = /^(en|cn)-([1-9][0-9]{0,2})$/

    // Existing official Simplified Chinese episode titles (metadata only).
    // Verified 2027-01-01 against the official Chinese directory and v1 index:
    // https://www.peppercarrot.com/cn/webcomics/peppercarrot.html
    // David Revoy and contributors, CC BY 4.0. No title translation generated.
    // Bind to the full official directory name, never guess future titles.
    _cnTitles = {
        "ep01_Potion-of-Flight": "飞行魔药",
        "ep02_Rainbow-potions": "彩虹魔药",
        "ep03_The-secret-ingredients": "秘方",
        "ep04_Stroke-of-genius": "灵光一闪",
        "ep05_Special-holiday-episode": "圣诞特集",
        "ep06_The-Potion-Contest": "魔药大赛",
        "ep07_The-Wish": "此心彼愿",
        "ep08_Pepper-s-Birthday-Party": "小辣椒的生日",
        "ep09_The-Remedy": "亡羊补牢",
        "ep10_Summer-Special": "夏日特辑",
        "ep11_The-Witches-of-Chaosah": "浑沌女巫",
        "ep12_Autumn-Clearout": "秋季大扫除",
        "ep13_The-Pyjama-Party": "睡衣聚会",
        "ep14_The-Dragon-s-Tooth": "龙牙",
        "ep15_The-Crystal-Ball": "水晶球",
        "ep16_The-Sage-of-the-Mountain": "山神",
        "ep17_A-Fresh-Start": "新的开始",
        "ep18_The-Encounter": "萍水相逢",
        "ep19_Pollution": "环境污染",
        "ep20_The-Picnic": "野炊",
        "ep21_The-Magic-Contest": "魔法大赛",
        "ep22_The-Voting-System": "投票系统",
        "ep23_Take-a-Chance": "机不可失",
        "ep24_The-Unity-Tree": "团结树",
        "ep25_There-are-no-Shortcuts": "成功无捷径",
        "ep26_Books-Are-Great": "有书真好",
        "ep27_Coriander-s-Invention": "香菜叶的小发明",
        "ep28_The-Festivities": "盛宴",
        "ep29_Destroyer-of-Worlds": "世界毁灭者",
        "ep30_Need-a-Hug": "求抱抱",
        "ep31_The-Fight": "战斗",
        "ep32_The-Battlefield": "战场",
        "ep33_Spell-of-War": "战争大魔咒",
        "ep34_The-Knighting-of-Shichimi": "七味粉的册封仪式",
        "ep35_The-Reflection": "倒影",
        "ep36_The-Surprise-Attack": "奇袭",
        "ep37_The-Tears-of-the-Phoenix": "神凰泪",
        "ep38_The-Healer": "愈疗师",
        "ep39_The-Tavern": "客栈",
    }

    // v1 names title and credits separately. total_pages is the last P number.
    _files(row, code) {
        const pages = row.pages
        const last = row.total_pages
        if (!pages || typeof pages !== "object" || Array.isArray(pages) ||
            !Number.isSafeInteger(last) || last < 2 || last > 99) {
            throw Error("Invalid page count or map")
        }
        const files = []
        for (let i = 0; i <= last; i++) {
            const key = i === 0 ? "title" : i === last ? "credits" : String(i)
            const stem = "Pepper-and-Carrot_by-David-Revoy_E" + code + "P" + String(i).padStart(2, "0")
            const file = pages[key]
            if (file !== stem + ".jpg" && file !== stem + ".gif") {
                throw Error("Missing or unexpected Pepper&Carrot page")
            }
            files.push(file)
        }
        if (Object.keys(pages).some(k => !["cover", "credits", "title"].includes(k) &&
            (!/^[1-9][0-9]?$/.test(k) || Number(k) >= last))) throw Error("Unexpected extra page")
        return files
    }

    async _index() {
        const response = await Network.get(this._site + "/0_sources/episodes-v1.json",
            {Accept: "application/json"})
        if (response.status !== 200 || typeof response.body !== "string" ||
            response.body.length > 524288) throw Error("Pepper&Carrot index unavailable")
        const rows = JSON.parse(response.body)
        if (!Array.isArray(rows) || !rows.length || rows.length > 999) throw Error("Invalid index")
        const seen = new Set()
        const items = []
        for (const row of rows) {
            const match = typeof row?.name === "string" &&
                /^ep(0[1-9]|[1-9][0-9]{1,2})_([A-Za-z0-9-]{1,120})$/.exec(row.name)
            if (!match || seen.has(match[1]) || !Array.isArray(row.translated_languages)) {
                throw Error("Invalid or duplicate episode")
            }
            seen.add(match[1])
            const number = Number(match[1])
            const files = this._files(row, match[1])
            const cnTitle = row.translated_languages.includes("cn") ? this._cnTitles[row.name] : undefined
            for (const lang of ["en", "cn"]) {
                if (!row.translated_languages.includes(lang)) continue
                const label = lang === "en" ? "English" : "简体中文"
                const title = "Pepper&Carrot #" + number + " " + match[2].replace(/-/g, " ") + " · " + label
                items.push({id: lang + "-" + number, number, lang, title, cnTitle, files, dir: row.name,
                    link: this._site + "/" + lang + "/webcomic/" + row.name + ".html",
                    attribution: this._site + "/" + lang + "/webcomic-sources/" + row.name + "__files.html"})
            }
        }
        return items.sort((a, b) => b.number - a.number)
    }

    async _list(page, keyword = "") {
        const query = keyword.normalize("NFKC").trim().toLowerCase()
        if (page !== 1 || query.length > 160) return {comics: [], maxPage: 1}
        const numeric = /^(?:#|ep|第)?\s*0*([1-9][0-9]{0,2})\s*[话集]?$/.exec(query)
        const words = query.replace(/-/g, " ")
        const rows = await this._index()
        const matches = rows.filter(item => numeric ? item.number === Number(numeric[1]) :
            words === "小辣椒与萝卜头" ||
            item.title.toLowerCase().includes(words) ||
            (item.cnTitle !== undefined &&
                ("第" + item.number + "集：" + item.cnTitle).normalize("NFKC").toLowerCase().includes(words)))
        return {maxPage: 1, comics: matches.map(item => new Comic({
            id: item.id, title: item.title, subtitle: this._credit, cover: "",
            language: item.lang === "cn" ? "zh" : "en", maxPage: item.files.length,
            description: this._credit + "\n" + item.link + "\n" + item.attribution
        }))}
    }

    async _find(id) {
        if (typeof id !== "string" || !this._id.test(id)) throw Error("Invalid episode ID")
        const item = (await this._index()).find(entry => entry.id === id)
        if (!item) throw Error("Episode or translation unavailable")
        return item
    }

    explore = [{title: "Pepper&Carrot", type: "multiPageComicList",
        load: page => this._list(page)}]
    search = {load: (keyword, options, page) => this._list(page, keyword)}
    comic = {
        idMatch: this._id.source,
        loadInfo: async id => {
            const item = await this._find(id)
            return new ComicDetails({title: item.title, cover: "", subtitle: this._credit,
                url: item.link, maxPage: item.files.length, tags: {License: ["CC BY 4.0"]},
                description: this._credit + "\n" + item.link + "\n" + item.attribution +
                    "\nhttps://creativecommons.org/licenses/by/4.0/" +
                    "\nUnmodified artwork. Translation and proofreading credits on the final page." +
                    "\nIndependent reader, no affiliation or endorsement."})
        },
        loadEp: async id => {
            const item = await this._find(id)
            const prefix = this._site + "/0_sources/" + item.dir + "/low-res/" + item.lang + "_"
            return {images: item.files.map(file => prefix + file)}
        },
    }
}
