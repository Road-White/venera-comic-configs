class XkcdOfficialPersonal extends ComicSource {
    name = "xkcd (personal, noncommercial)"
    key = "xkcd_official_personal"
    version = "1.0.0"
    minAppVersion = "1.6.3"
    url = "" // Set update URL when the independent repository is created.

    // Official documented JSON interface: https://xkcd.com/json.html
    // Comics: Randall Munroe, CC BY-NC 2.5, https://xkcd.com/license.html.
    // One metadata GET per explicit operation. No archive crawling, cookies,
    // account, ads, bulk downloads, executable content, or image rewriting.
    _id(value) {
        const text = String(value)
        if (!/^[1-9][0-9]{0,8}$/.test(text)) {
            throw new Error("Enter a positive xkcd comic number")
        }
        return text
    }

    _image(value) {
        if (typeof value !== "string" ||
            !/^https:\/\/imgs\.xkcd\.com\/comics\/[A-Za-z0-9_./%+-]+\.(?:png|jpe?g|gif)$/i.test(value) ||
            value.includes("..") || /%2f|%5c|%2e/i.test(value)) {
            throw new Error("This comic is not a supported official static image")
        }
        return value
    }

    async _load(id = null) {
        const number = id === null ? null : this._id(id)
        const target = number === null
            ? "https://xkcd.com/info.0.json"
            : `https://xkcd.com/${number}/info.0.json`
        const response = await Network.get(target, {"Accept": "application/json"})
        if (response.status === 404) return null
        if (response.status !== 200 || typeof response.body !== "string" ||
            response.body.length > 65536) {
            throw new Error("Official xkcd API unavailable or malformed")
        }
        const data = JSON.parse(response.body)
        if (!Number.isSafeInteger(data.num) || data.num < 1 ||
            (number !== null && String(data.num) !== number) ||
            typeof data.title !== "string" || !data.title.trim() ||
            data.title.length > 300) {
            throw new Error("Malformed xkcd comic metadata")
        }
        const image = this._image(data.img)
        const alt = typeof data.alt === "string" ? data.alt.slice(0, 3000) : ""
        const credit = "Randall Munroe · xkcd.com · CC BY-NC 2.5 (noncommercial)"
        return {id: String(data.num), title: data.title, image, alt, credit,
            link: `https://xkcd.com/${data.num}/`}
    }

    _summary(item) {
        return new Comic({id: item.id, title: item.title, subtitle: item.credit,
            cover: item.image, description: item.credit + "\n" + item.link,
            maxPage: 1, language: "en"})
    }

    explore = [{
        title: "Latest comic",
        type: "multiPageComicList",
        load: async (page) => {
            if (page !== 1) return {comics: [], maxPage: 1}
            const item = await this._load()
            return {comics: item ? [this._summary(item)] : [], maxPage: 1}
        },
    }]

    search = {
        load: async (keyword, options, page) => {
            const value = String(keyword).trim()
            if (page !== 1 || !/^[1-9][0-9]{0,8}$/.test(value)) {
                return {comics: [], maxPage: 1}
            }
            const item = await this._load(value)
            return {comics: item ? [this._summary(item)] : [], maxPage: 1}
        },
    }

    comic = {
        loadInfo: async (id) => {
            const item = await this._load(id)
            if (!item) throw new Error("Comic not found")
            return new ComicDetails({title: item.title, subtitle: item.credit,
                cover: item.image, description: item.credit + "\n" + item.link +
                  "\nhttps://xkcd.com/license.html\n" + item.alt,
                url: item.link, maxPage: 1,
                tags: {"License": ["CC BY-NC 2.5"]}})
        },
        loadEp: async (id) => {
            const item = await this._load(id)
            if (!item) throw new Error("Comic not found")
            return {images: [item.image]}
        },
        idMatch: "^[1-9][0-9]{0,8}$",
        link: {
            domains: ["xkcd.com", "www.xkcd.com"],
            linkToId: (url) => {
                const match = /^https:\/\/(?:www\.)?xkcd\.com\/([1-9][0-9]{0,8})\/?$/.exec(url)
                return match ? match[1] : null
            },
        },
    }
}
