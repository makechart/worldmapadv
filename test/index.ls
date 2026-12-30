# worldmapadv 的 test case ( @makechart/viewer 的 mctest )
# 資料大多來自範例資料 ( dist/sample/world.json ), 跟 mod.sample 一樣.
# 以 suite.data 給 ( 不在 steps 裡載入 ), playground 選了 case 就有資料. data 的 function 是同步的, 所以用同步的 XHR
world = null
load = ->
  if world => return world
  x = new XMLHttpRequest!
  x.open \GET, "/assets/lib/#{mctest.info.name}/main/sample/world.json", false
  x.send!
  if x.status != 200 => throw new Error("範例資料載入失敗: #{x.status}")
  world := JSON.parse x.responseText

# kind: 上層欄位 ( continent / subregion ), 沒給時只有國家一層. only: 只取這一洲 ( 分區 ) 的國家. fn: 改資料
sample = ({kind, only, fn} = {}) -> ->
  {head, units, rows} = load!
  col = Object.fromEntries head.map (h, i) -> [h, i]
  if only => rows = rows.filter (r) -> r[col.continent] == only or r[col.subregion] == only
  d =
    raw: rows.map (r) -> Object.fromEntries head.map (h, i) -> [h, r[i]]
    binding: {
      town: {key: (kind or \country)}
      value: {key: 'GDP per capita', unit: units['GDP per capita']}
      size: {key: \population}
      cat: {key: 'income group'}
    } <<< (if kind => {village: {key: \country}} else {})
  if fn => fn d
  d

# 人口: 跨好幾個數量級
population = (d) !-> d.binding.value = {key: \population}
# 洲的列 ( 國家欄空白 ), 值是各國加總
continent-rows = (d) !->
  sum = {}
  for r in d.raw => sum[r.continent] = (sum[r.continent] or 0) + r.population
  d.raw = [{continent: k, population: v} for k, v of sum]
  d.binding = {town: {key: \continent}, value: {key: \population}}

# 用各種寫法造資料, 值用固定種子的亂數
from-names = (names, seed = 1) -> (c) ->
  r = mctest.random seed
  c.set-raw names.map((n) -> {key: n, val: Math.round(r! * 1000) / 10}), {town: {key: \key}, value: {key: \val}}

# parse 之後對到哪些國家 ( 代碼 )
matched-codes = (want) -> (c) ->
  got = [k for k of c.rec].sort!
  w = want.slice!sort!
  if JSON.stringify(got) != JSON.stringify(w) => throw new Error("對到 #{got.join ' '}, 應為 #{w.join ' '}")
matched = (n) -> (c) ->
  k = [k for k of c.rec].length
  if k < n => throw new Error("只對到 #k 個單位, 應有 #n 個以上")

click = (code, shift = false) -> (c, ctx) ->
  n = c.node[code].top
  n.dispatchEvent new MouseEvent(\click, {bubbles: true, shift-key: shift})

# 某個觀點下, 國家有沒有形狀
has-shape = (code, want) -> (c) ->
  f = c.geo.feat[code]
  got = !!(f and f.area > 0)
  if got != want => throw new Error("#code #{if want => '應該' else '不應'}有形狀")

style = (id) -> (c) ->
  c.config c.mod.styles.find(-> it.id == id).config
  c.resize!
  c.render!

mctest.suite do
  size: [600, 400]
  normalize: [[/tmap-grad-[a-z0-9]+/g, "tmap-grad-x"], [/tmap-clip-[a-z0-9]+/g, "tmap-clip-x"]]
  data:
    empty: {raw: [], binding: {}}
    world: sample!
    pop: sample fn: population
    gdp: sample fn: (d) !-> d.binding.value = {key: \GDP, unit: 'M USD'}
    continent: sample kind: \continent
    subregion: sample kind: \subregion
    'continent-rows': sample fn: continent-rows
    europe: sample only: \Europe
    africa: sample only: \Africa
  cases:
    # ---- 全球 ( 預設 level: world ): 國家
    * name: "world", data: \world, steps: [matched(200)]
    * name: "world:empty", data: \empty
    * name: "world:cat", config: {color-by: \cat}, data: \world
    * name: "world:log", config: {heat: {scale: \log}}, data: \pop
    * name: "world:quantile-steps", config: {heat: {scale: \quantile, steps: 5}}, data: \world
    * name: "world:natural-earth", config: {projection: {kind: \natural-earth}}, data: \world
    * name: "world:mercator", config: {projection: {kind: \mercator}}, data: \world
    * name: "world:equirectangular", config: {projection: {kind: \equirectangular}}, data: \world
    * name: "world:pacific", config: {projection: {center: 150}}, data: \world
    * name: "world:globe", config: {projection: {kind: \orthographic, center: 120, tilt: 20}}, data: \world
    * name: "world:no-ocean", config: {ocean: {enabled: false}}, data: \world
    * name: "world:lang-zh", config: {label: {lang: 'zh-TW'}}, data: \world
    * name: "world:lang-ja", config: {label: {lang: \ja}}, data: \world
    * name: "world:cartogram", config: {mode: \cartogram}, data: \pop
    * name: "world:extrude", config: {extrude: {enabled: true, rotate: \none}}, data: \world
    * name: "world:bubble", config: {mode: \bubble}, data: \pop
    * name: "world:legend-bottom", config: {legend: {position: \bottom}}, data: \world
    # 色條的刻度字很長 ( 21.4MM USD ): scale 格子撐開, 不被切掉
    * name: "world:long-unit", data: \gdp
    * name: "world:click", data: \world, steps: [click(\FRA)]
    * name: "world:click-shift", data: \world, steps: [click(\FRA), click(\DEU, true)]
    # ---- 觀點: 台灣、藏南、克里米亞的歸屬
    * name: "pov:tlc", data: \world, steps: [has-shape(\TWN, true)]
    * name: "pov:chn", config: {pov: \chn}, data: \world, steps: [has-shape(\TWN, false), has-shape(\CHN, true)]
    # 台灣觀點: 中國大陸與台灣分開 ( 見 tool/map.js )
    * name: "pov:twn", config: {pov: \twn}, data: \world, steps: [has-shape(\TWN, true), has-shape(\CHN, true)]
    * name: "pov:ind", config: {pov: \ind}, data: \world
    * name: "pov:rus", config: {pov: \rus}, data: \world
    # ---- 名稱與代碼的寫法
    * name: "names:codes"
      steps: [from-names(<[TW TWN 158 jpn KR USA 250]>), matched-codes(<[FRA JPN KOR TWN USA]>)]
    * name: "names:aliases"
      steps: [from-names(["Korea, Rep.", "Iran, Islamic Rep.", "Viet Nam", "Côte d'Ivoire", "Russian Federation", "Czech Republic", "Congo, Dem. Rep.", "St. Lucia", "Türkiye", "Hong Kong SAR, China"]), matched-codes(<[CIV COD CZE HKG IRN KOR LCA RUS TUR VNM]>)]
    * name: "names:cjk"
      steps: [from-names(<[台灣 臺灣 南韓 美國 日本 中国 アメリカ 대한민국 英國]>), matched-codes(<[CHN GBR JPN KOR TWN USA]>)]

    # ---- 分洲 / 分區: 洲 ( 分區 ) > 國家
    * name: "continent", block: {level: \continent}, data: \continent, steps: [matched(150)]
    * name: "continent:all", block: {level: \continent}, config: {village: {mode: \all}}, data: \continent
    * name: "continent:click", block: {level: \continent}, data: \continent, steps: [click('g:Africa')]
    * name: "continent:zoom", block: {level: \continent}, config: {village: {zoom: true}}, data: \continent, steps: [click('g:Europe')]
    * name: "continent:rows", block: {level: \continent}, data: \continent-rows, steps: [matched(6)]
    * name: "continent:extrude", block: {level: \continent}, config: {extrude: {enabled: true, rotate: \none}}, data: \continent-rows
    * name: "subregion", block: {level: \subregion}, data: \subregion, steps: [matched(150)]

    # ---- 單一洲 / 分區: 只有國家一層, 自動以該區為中心
    * name: "only:europe", block: {level: 'continent/Europe'}, data: \europe, steps: [matched(40)]
    * name: "only:africa-zh", block: {level: 'continent/非洲'}, data: \africa, steps: [matched(50)]
    * name: "only:oceania", block: {level: 'continent/Oceania'}
    * name: "only:eastern-asia", block: {level: 'subregion/Eastern Asia'}, config: {pov: \twn}
    # 法屬圭亞那 ( 法國的一部分 ) 不在範圍內
    * name: "only:western-europe", block: {level: 'subregion/Western Europe'}
    * name: "only:europe-bubble", block: {level: 'continent/Europe'}, config: {mode: \bubble}, data: \europe

    # 樣式
    * name: "style:default", data: \world, steps: [style('default')]
    * name: "style:classes", data: \world, steps: [style('classes')]
    * name: "style:diverging", data: \world, steps: [style('diverging')]
    * name: "style:cartogram", data: \pop, steps: [style('cartogram')]
    * name: "style:bubble", data: \pop, steps: [style('bubble')]
    * name: "style:3d", data: \world, steps: [style('3d')]
    * name: "style:globe", data: \world, steps: [style('globe')]
