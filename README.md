# Venera 漫画源配置

个人维护的 Venera 漫画源配置仓库。提供可导入的漫画源列表和 JavaScript 适配器。漫画原图由各作品的官方站点提供，授权见各来源说明。适配器由本仓库独立维护，与作品作者及站点无隶属关系。

## 在 Venera 中添加

1. 打开「漫画源」→「漫画源列表」。
2. 在「仓库地址」填入下方链接，点「刷新」。
3. 找到想用的来源，点「添加」。

```text
https://raw.githubusercontent.com/Road-White/venera-comic-configs/main/index.json
```

也可以下载单个 `.js` 文件，在「漫画源」→「使用配置文件」中选择它。漫画源脚本会在应用中执行，请只导入你信任的配置。

## 当前来源

### Pepper&Carrot（小辣椒与萝卜头）

可按英文标题、官方简体中文标题、系列名或话数查找，例如 `此心彼愿`、`ep07`、`第7话`。英文版和简体中文版按官方目录分别列出。截至 2027 年 1 月 1 日，适配器已核对 39 话的官方简体中文标题。新话可先用英文标题或话数查找。

作品由 David Revoy 及贡献者创作，采用 CC BY 4.0。适配器展示官方原图，保留译者、校对者等完整署名页，并在详情链接到相应官方版本。简体中文标题沿用官方译名。每次操作读取一次官方元数据，打开某个版本时才返回该版本的页面地址。 [官方中文目录](https://www.peppercarrot.com/cn/webcomics/peppercarrot.html) · [API 文档](https://www.peppercarrot.com/go/documentation/130_API.html) · [授权与署名指南](https://www.peppercarrot.com/en/documentation/120_License_best_practices.html) · [作者关于 AI 衍生作品的说明](https://www.davidrevoy.com/article1178/license-update-ai-derivation-prohibited-on-all-my-art-lore-stories-and-comics)

### xkcd

可查看最新一幅漫画，或输入准确编号查找，例如 `123`。每次查询向官方 JSON API 请求一次元数据。适配器支持静态漫画，详情保留 Randall Munroe 的署名和原作链接。作品采用 CC BY-NC 2.5，供个人非商业阅读。 [官方 API](https://xkcd.com/json.html) · [作品许可](https://xkcd.com/license.html)

### Browserling Webcomic

可按英文标题、主题或准确编号查找，例如 `math`、`103`。每次操作读取一次官方索引，搜索和分页在本地完成，打开漫画时才返回对应的原始 PNG 地址。作品采用 CC BY-NC 4.0，供个人非商业阅读，详情保留署名、原作链接和许可。截至 2027 年 1 月 1 日复核，索引包含 103 幅漫画，最后一幅发布于 2019 年。站点访问情况可能因网络而异。 [官方漫画站与许可](https://comic.browserling.com/) · [官方 API 手册](https://comic.browserling.com/manual)

## 维护与验证

[`catalog.json`](catalog.json) 记录来源状态、授权地址和复核日期。运行 `python3 validate.py`，将已复核且启用的条目生成到 [`index.json`](index.json)。Venera 根据列表加载脚本，相对路径以 `index.json` 所在目录为基准。

变更来源前，先人工复核站点使用条款、作品许可和脚本。确认后填写 `rightsUrl`、更新 UTC 日期 `lastReviewed`，并提高变更条目的版本号。复核过期、不可用或缺少授权的来源应停用。请勿在列表地址中嵌入访问令牌。

```sh
python3 validate.py
python3 -m unittest discover -s tests
python3 validate.py --check
node --test tests/*.test.js
```

每周 CI 检查目录结构、键唯一性、脚本文件、索引一致性和 90 天复核期限。适配器测试使用合成样本，覆盖元数据、搜索和页面地址生成。站点可达性和设备渲染需单独验证。

如已在本地保存官方 Pepper&Carrot 元数据，可结合 Venera 的实际 JS API 复查搜索和地址生成。可选的 `PEPPER_CN_TITLES_FILE` 指向官方话目目录名到简体中文标题的本地 JSON 映射。快照留在本地。

```sh
VENERA_INIT_JS=/path/to/assets/init.js \
PEPPER_INDEX_FILE=/path/to/episodes-v1.json \
node --test tests/peppercarrot.test.js
```
