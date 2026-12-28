#!/usr/bin/env node
// 由 Natural Earth 1:10m admin 0 countries ( 實際控制版與 31 國觀點版, tool/fetch.js 下載 ) 產生地圖檔:
//
//   node --max-old-space-size=8192 tool/map.js [簡化比例]       # 預設見 KEEP
//
//   src/map/world.json   topojson, 經緯度 ( 圖表執行時才投影 ). objects.piece: 不重疊的區塊
//   src/map/index.json   國家清單 ( 代碼、各語言名稱、洲、分區、標籤位置 ) 與各觀點的區塊歸屬
//
// 區塊: 把實際控制版和各觀點版疊起來切成不重疊的小塊 ( mapshaper mosaic ), 每小塊記下它在每個版本屬於哪一國,
// 歸屬完全相同的小塊合成一塊. 絕大多數區塊在所有版本都屬於同一國, id 就是該國代碼 ( ADM0_A3 );
// 歸屬會變的區塊 ( 爭議地區 ) id 是 "~" 開頭, index.json 的 piece 記它在實際控制版 ( tlc ) 與各觀點下屬於哪一國.
// 某觀點把它留白 ( 不歸任何國家 ) 時, 歸屬是 "".
// 國家由區塊合成 ( 圖表用 topojson mergeArcs ), 上下層共用 arc, 換觀點時界線對得上.
const fs = require('fs');
const path = require('path');
const mapshaper = require('mapshaper');
const fetch = require('./fetch');

const out = path.join(__dirname, '..', 'src', 'map');
const tmp = path.join(__dirname, '..', '.cache', 'build');
// 簡化: 保留的轉折點比例 ( mapshaper -simplify, 依球面面積 )
const KEEP = process.argv[2] || '4%';
const QUANT = 1e5;

// 國家的屬性 ( 實際控制版優先, 觀點版才有的國家 ( 例如阿布哈茲 ) 從觀點版補 )
const FIELDS = {
  a3: 'ADM0_A3', iso2: 'ISO_A2_EH', iso3: 'ISO_A3_EH', n3: 'ISO_N3_EH', sov: 'SOV_A3', type: 'TYPE',
  en: 'NAME', long: 'NAME_LONG', formal: 'FORMAL_EN', 'zh-TW': 'NAME_ZHT', 'zh-CN': 'NAME_ZH', ja: 'NAME_JA', ko: 'NAME_KO',
  continent: 'CONTINENT', region: 'REGION_UN', subregion: 'SUBREGION', lx: 'LABEL_X', ly: 'LABEL_Y', rank: 'LABELRANK',
  // 比對資料用的其他寫法
  admin: 'ADMIN', geounit: 'GEOUNIT', alt: 'NAME_ALT', ciawf: 'NAME_CIAWF', sort: 'NAME_SORT', wb: 'WB_A3', fips: 'FIPS_10'
};
// CONTINENT 是 "Seven seas (open ocean)" 的 ( 塞席爾、模里西斯、馬爾地夫等島國 ) 依 REGION_UN 歸到洲
const SEAS = { Africa: 'Africa', Asia: 'Asia', Europe: 'Europe', Oceania: 'Oceania', Americas: 'South America', Antarctica: 'Antarctica' };
// SUBREGION 是 "Seven seas (open ocean)" 的屬地, 依聯合國 M49 的分區 ( 洲跟著分區 )
const M49 = {
  ATF: ['Eastern Africa', 'Africa'], IOT: ['Eastern Africa', 'Africa'], SGS: ['South America', 'South America'],
  HMD: ['Australia and New Zealand', 'Oceania'], IOA: ['Australia and New Zealand', 'Oceania'], UMI: ['Micronesia', 'Oceania']
};

const run = (cmd) => mapshaper.runCommands(cmd);

(async () => {
  const src = await fetch();
  const povs = Object.keys(src.pov).sort();
  fs.mkdirSync(tmp, { recursive: true });
  const shp = (dir, name) => path.join(dir, `${name}.shp`);
  const layers = [['tlc', shp(src.countries, 'ne_10m_admin_0_countries')], ...povs.map((c) => [c, shp(src.pov[c], `ne_10m_admin_0_countries_${c}`)])];

  // 屬性
  const country = {};
  for (const [pov, file] of layers) {
    const csv = path.join(tmp, `attr-${pov}.json`);
    await run(`-i "${file}" -o "${csv}" format=json`);
    for (const r of JSON.parse(fs.readFileSync(csv))) {
      if (!r.ADM0_A3 || country[r.ADM0_A3]) continue;
      const o = {};
      for (const [k, f] of Object.entries(FIELDS)) {
        let v = r[f];
        if (v === -99 || v === '-99' || v === '' || v == null) continue;
        if (k === 'lx' || k === 'ly') v = Math.round(v * 100) / 100;
        o[k] = v;
      }
      if (/^Seven seas/.test(o.continent)) o.continent = SEAS[o.region] || o.region;
      if (M49[o.a3]) [o.subregion, o.continent] = M49[o.a3];
      if (/^Seven seas/.test(o.subregion)) throw new Error(`${o.a3}: no subregion`);
      // 跟其他名稱重複的別名不存
      for (const k of ['admin', 'geounit', 'alt', 'ciawf', 'sort', 'long', 'formal']) {
        if (o[k] && ['en', 'admin', 'geounit', 'alt', 'ciawf', 'sort', 'long', 'formal'].some((j) => j !== k && o[j] === o[k] && Object.keys(FIELDS).indexOf(j) < Object.keys(FIELDS).indexOf(k))) delete o[k];
      }
      if (o.wb === o.iso3) delete o.wb;
      o.pov = pov;
      country[r.ADM0_A3] = o;
    }
  }

  // 疊合切塊
  const atoms = path.join(tmp, 'atoms.json');
  const cmd = layers.map(([pov, file]) => `-i "${file}" name=${pov} -each "pov='${pov}',a3=ADM0_A3||''" -filter-fields pov,a3`);
  cmd.push('-merge-layers target=* force name=all');
  cmd.push(`-mosaic calc="own=collect(pov+':'+a3)"`);
  cmd.push(`-o "${atoms}" format=geojson`);
  await run(cmd.join(' '));

  // 每小塊在每個版本的歸屬 → 區塊 id
  const fc = JSON.parse(fs.readFileSync(atoms));
  const names = ['tlc', ...povs];
  const sigs = {};
  for (const f of fc.features) {
    const own = {};
    for (const s of f.properties.own || []) { const i = s.indexOf(':'); own[s.slice(0, i)] = s.slice(i + 1); }
    const v = names.map((p) => (own[p] == null ? '' : own[p]));
    // 台灣觀點 ( 依中華民國憲法 ) 把中國大陸也畫給台灣. 中國與台灣先分開: 大陸上的 ( 實際控制版屬於中國、印度、不丹的 )
    // 改依中國觀點的歸屬; 島嶼 ( 釣魚台、南沙群島 ) 是台灣自己的主張, 照原樣
    const it = names.indexOf('twn'), ic = names.indexOf('chn');
    if (v[it] === 'TWN' && ['CHN', 'IND', 'BTN'].includes(v[0])) v[it] = v[ic];
    const key = v.join(',');
    sigs[key] = sigs[key] || v;
    f.properties = { sig: key };
  }
  // 沒有任何版本認領的小塊 ( 理論上沒有 ) 丟掉
  fc.features = fc.features.filter((f) => sigs[f.properties.sig].some((x) => x));
  const piece = {};
  const ids = {};
  let n = 0;
  const vary = Object.entries(sigs).filter(([, v]) => new Set(v).size > 1)
    .sort((a, b) => a[1][0].localeCompare(b[1][0]) || a[0].localeCompare(b[0]));
  for (const [key, v] of Object.entries(sigs)) if (new Set(v).size === 1) ids[key] = v[0];
  for (const [key, v] of vary) {
    const id = ids[key] = `~${(++n).toString(36)}`;
    const o = { tlc: v[0] };
    names.forEach((p, i) => { if (i && v[i] !== v[0]) o[p] = v[i]; });
    piece[id] = o;
  }
  for (const f of fc.features) f.properties = { id: ids[f.properties.sig] };
  fs.writeFileSync(atoms, JSON.stringify(fc));

  // 合塊、簡化、轉 topojson
  const topo = path.join(tmp, 'world.json');
  await run([
    `-i "${atoms}" -dissolve2 id`,
    `-simplify ${KEEP} keep-shapes`,
    '-filter-slivers',
    `-rename-layers piece`,
    `-o "${topo}" format=topojson quantization=${QUANT}`
  ].join(' '));
  const t = JSON.parse(fs.readFileSync(topo));
  const used = new Set();
  for (const g of t.objects.piece.geometries) {
    const id = g.properties.id;
    if (piece[id]) Object.values(piece[id]).forEach((a) => a && used.add(a)); else used.add(id);
  }
  const missing = [...used].filter((a) => !country[a]);
  if (missing.length) throw new Error(`no attributes for ${missing.join(' ')}`);
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, 'world.json'), JSON.stringify(t));
  const list = [...used].sort().map((a) => country[a]);
  fs.writeFileSync(path.join(out, 'index.json'), JSON.stringify({ pov: povs, country: list, piece }));

  const kb = (f) => `${(fs.statSync(path.join(out, f)).size / 1024).toFixed(0)}KB`;
  console.log(`${t.objects.piece.geometries.length} pieces ( ${vary.length} disputed ), ${list.length} countries; world.json ${kb('world.json')}, index.json ${kb('index.json')}`);
})().catch((e) => { console.error(e); process.exit(1); });
