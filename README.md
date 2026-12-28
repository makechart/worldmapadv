# @makechart/worldmapadv

世界地圖: 國家, 也可以分洲 ( 或聯合國分區 ) 合併上色. 由 `@makechart/usmapadv` 移植, 畫法 ( 地圖 / 變形地圖 / 泡泡 / 圓餅 / 立體 )、
設定與其他 adv 地圖相同; 不同的是地圖存經緯度, 執行時才依設定投影 ( d3-geo ), 以及有爭議地區的各國觀點.

block data `level` 決定畫哪一張 ( 程式、維度與設定裡上層一律叫 `town`、下層 `village`, 與其他 adv 地圖相同 ):

| level | 上層 / 下層 |
| --- | --- |
| `world` ( 預設 ) | 國家 ( 只有一層 ) |
| `continent` | 洲 / 國家. 洲由國家合成 ( Natural Earth 的 CONTINENT, 7 洲 ) |
| `subregion` | 聯合國分區 ( M49, 例如 Eastern Asia ) / 國家 |
| `continent/<洲>`、`subregion/<分區>` | 只畫那一區的國家 ( 一層 ), 自動以該區為中心. 名稱可以是英文或中日韓文 ( `continent/非洲` ) |


## 資料

| 維度 | 型別 | 說明 |
| --- | --- | --- |
| `town` | N | 國家, 或分洲 ( 分區 ) 地圖的洲名 ( 分區名 ). 國家也可以寫在這一欄 ( 那一列就是該國的值 ) |
| `village` | N | 分洲 ( 分區 ) 地圖才有: 國家. 空白或 `total` / `all` / `world` 的那一列就是洲的值 |
| `value` / `size` / `cat` / `parts` | | 同 twmapadv |

國家可以寫成:

 - ISO 3166 代碼: 二碼 ( `TW` )、三碼 ( `TWN` )、數字碼 ( `158`, 數字也行 ), 以及 Natural Earth 的 ADM0_A3 與世界銀行代碼
 - 英文名 ( 一般名稱、全名、正式名稱 ) 與中文 ( 繁、簡 )、日文、韓文名
 - 常見的其他寫法: 世界銀行 / 聯合國的寫法 ( `Korea, Rep.`、`Iran, Islamic Rep.`、`Congo, Dem. Rep.` )、慣用名 ( `UK`、`Türkiye`、`南韓`、`台灣` ),
   見 `src/index.ls` 的 `alias`

比對不分大小寫、重音與標點 ( `Cote d'Ivoire` = `Côte d'Ivoire` ), `Saint` 與 `St.` 視為相同.


## 投影與觀點

 - `projection.kind`: equal-earth ( 預設, 面積正確 ) / natural-earth / mercator / equirectangular / orthographic ( 地球儀 )
 - `projection.center`: 中央的經度, `150` 時太平洋在中間; `projection.tilt`: 地球儀中央的緯度
 - `projection.antarctica`: auto 時 mercator 不畫南極洲
 - `pov`: 有爭議的界線依誰的觀點. `tlc` ( 預設 ) 依實際控制, 其他是 Natural Earth 的 31 國觀點 ( ISO 國碼, 例如 `chn`、`ind`、`twn` ).
   某觀點不歸給任何國家的地區畫成無主的區塊 ( 虛線框 ).
   台灣觀點 ( `twn` ) 在 Natural Earth 依中華民國憲法把中國大陸也畫給台灣; 這裡先把兩者分開: 大陸上的區塊依中國觀點,
   島嶼 ( 釣魚台、南沙群島 ) 照台灣觀點.

單位 ( 國家 ) 與投影無關, 換觀點時某些國家沒有形狀 ( 例如中國觀點下的台灣 ), 照樣是單位, 只是不畫.


## 地圖資料

    npm run data

下載 Natural Earth 1:10m admin 0 countries 的實際控制版與 31 國觀點版 ( 公有領域, 約 150 MB, 快取在 `.cache/`, 不進 git 也不發佈 ),
產生 `src/map/`:

 - `world.json`: topojson, 經緯度. 把各版本疊起來切成不重疊的區塊 ( mapshaper mosaic ), 每塊記下在各版本屬於哪一國,
   歸屬完全相同的合成一塊. 絕大多數區塊的 id 就是國家代碼; 歸屬會變的 ( 爭議地區, 約 50 塊 ) id 是 `~` 開頭.
   簡化到約 1:50m 的精細度 ( 4% 的轉折點 ).
 - `index.json`: 國家清單 ( 代碼、各語言名稱、洲、分區、標籤位置 ) 與爭議區塊在各觀點的歸屬.

國家由區塊合成 ( 圖表用 topojson mergeArcs ), 共用 arc, 換觀點時界線對得上. 見 `tool/map.js`.


## 範例資料

    npm run sample

Natural Earth 同一個檔附的人口估計、GDP 與所得分組 ( 大多是 2019 年 ), 產生 `src/sample/world.json`. 要先跑 `npm run data`.
