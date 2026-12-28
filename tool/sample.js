#!/usr/bin/env node
// 產生範例資料 src/sample/world.json ( build 時複製到 dist/sample/, 圖表執行時才載入 ):
//
//   node tool/sample.js
//
// 資料來源: Natural Earth admin 0 countries 附的人口估計 ( POP_EST )、GDP ( GDP_MD, 百萬美元 ) 與所得分組 ( INCOME_GRP ),
// 年份見 POP_YEAR / GDP_YEAR ( 目前是 2019 ). 公有領域, 跟地圖同一個檔, 不用另外下載.
// 先跑 tool/map.js ( 它會下載 Natural Earth、產生 src/map/index.json ).
//
// 每個國家一列: 洲、分區、國家 ( 英文名 )、ISO 代碼、人口、GDP、人均 GDP、所得分組.
// 沒有人口的 ( 無人島、爭議地區 ) 不列
const fs = require('fs');
const path = require('path');
const mapshaper = require('mapshaper');

const root = path.join(__dirname, '..');
const INCOME = { 1: 'High income', 2: 'High income', 3: 'Upper middle income', 4: 'Lower middle income', 5: 'Low income' };

(async () => {
  const index = JSON.parse(fs.readFileSync(path.join(root, 'src/map/index.json')));
  const by = Object.fromEntries(index.country.map((c) => [c.a3, c]));
  const shp = path.join(root, '.cache/ne/countries/ne_10m_admin_0_countries.shp');
  const tmp = path.join(root, '.cache/build/sample-attr.json');
  await mapshaper.runCommands(`-i "${shp}" -filter-fields ADM0_A3,POP_EST,POP_YEAR,GDP_MD,GDP_YEAR,INCOME_GRP -o "${tmp}" format=json`);
  const recs = JSON.parse(fs.readFileSync(tmp));
  const years = {};
  const rows = [];
  for (const r of recs) {
    const c = by[r.ADM0_A3];
    // 南極洲 ( 研究站人口、GDP 0 ) 不列
    if (!c || !(r.POP_EST > 0) || c.a3 === 'ATA') continue;
    years[r.POP_YEAR] = (years[r.POP_YEAR] || 0) + 1;
    const gdp = r.GDP_MD > 0 ? r.GDP_MD : null;
    const income = INCOME[parseInt(r.INCOME_GRP)] || null;
    rows.push([c.continent, c.subregion, c.en, c.iso3 || c.a3, Math.round(r.POP_EST), gdp, gdp ? Math.round(gdp * 1e6 / r.POP_EST) : null, income]);
  }
  rows.sort((a, b) => a[0].localeCompare(b[0]) || a[1].localeCompare(b[1]) || a[2].localeCompare(b[2]));
  const out = {
    // 大多數國家的年份
    year: +Object.entries(years).sort((a, b) => b[1] - a[1])[0][0],
    head: ['continent', 'subregion', 'country', 'iso3', 'population', 'GDP', 'GDP per capita', 'income group'],
    units: { GDP: 'M USD', 'GDP per capita': 'USD' },
    rows
  };
  fs.mkdirSync(path.join(root, 'src/sample'), { recursive: true });
  fs.writeFileSync(path.join(root, 'src/sample/world.json'), JSON.stringify(out));
  console.log(`${rows.length} countries, year ${out.year}, ${(fs.statSync(path.join(root, 'src/sample/world.json')).size / 1024).toFixed(0)}KB`);
})().catch((e) => { console.error(e); process.exit(1); });
