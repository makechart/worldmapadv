#!/usr/bin/env node
// 圖表圖示: 國家 ( 或洲、分區 ) 簡化後平塗, 白色細邊, 相鄰的不同色. 給 makechart 的 @makechart/iconset
//
//   node tool/icon.js <iconset 的 src/flat 目錄> [地圖目錄, 預設 dist/map]
//   e.g. node tool/icon.js ../../server/module/makechart/iconset/src/flat
//
// 輸出 ( 256x256, 與 iconset 其他圖示相同 ), 並更新同目錄的 index.json ( set: worldmap ). 比照 japanmapadv 的 tool/icon.js:
//  - worldmap-world.svg       全世界, 國家
//  - worldmap-continent.svg   全世界, 洲合併
//  - worldmap-subregion.svg   全世界, 聯合國分區合併
//  - worldmap-<slug>.svg      每個洲 ( 不含南極洲 ) 與分區 ( 不含南極洲、與洲同名的南美洲, 以及畫不出形狀的密克羅尼西亞、玻里尼西亞 ) 的國家.
//                             slug: 英文名小寫, 空白換 -
// 界線依實際控制 ( tlc ). 全世界不畫南極洲 ( 一長條, 佔掉圖示的高度 ).
// 地圖檔是經緯度: 全世界用 Equal Earth; 單一洲 ( 分區 ) 以該區國家的平均經度為中心.
// 顏色用 icon-gen 的原色 ( teal / coral / gold + 兩種灰 ), iconset 的 build.ls 會換成 logo 色
const fs = require('fs');
const path = require('path');
const topojson = require('topojson-client');
const simplify = require('topojson-simplify');

const [out, src = path.join(__dirname, '..', 'dist', 'map')] = process.argv.slice(2);
if (!out) {
  console.error('usage: node tool/icon.js <iconset src/flat dir> [map dir]');
  process.exit(1);
}

const SIZE = 256;
const PAD = 20;
const colors = ['#158b89', '#ec6948', '#dfac28', '#c8c8c8', '#d7d7d7'];
// 每張圖留下的點數 ( 大約 ); 單位多的圖每個單位至少平均 PER 點
const POINTS = 500;
const PER = 6;
const slug = (s) => s.toLowerCase().replace(/\s+/g, '-');
// 島太小、散得太開, 256px 裡畫不出形狀的分區, 不做
const SKIP = new Set(['micronesia', 'polynesia']);

(async () => {
  const d3 = await import('d3-geo');
  const read = (f) => JSON.parse(fs.readFileSync(path.join(src, f), 'utf8'));
  const world = read('world.json');
  const index = read('index.json');
  const info = Object.fromEntries(index.country.map((c) => [c.a3, c]));
  const owner = (id) => (index.piece[id] ? index.piece[id].tlc : id);

  // units: [{code, of: (國家代碼) -> 是否屬於這個單位}], name: 檔名, center: 中心經度 ( null = 全世界 )
  const icon = (units, name, subject, center) => {
    let topo = simplify.presimplify(JSON.parse(JSON.stringify(world)));
    const pieces = topo.objects.piece.geometries;
    // 每個單位用到的區塊 ( 索引 )
    const groups = units.map((u) => pieces.map((g, i) => i).filter((i) => { const o = owner(pieces[i].properties.id); return o && u.of(o); }));
    // 門檻只看用到的 arc: 權重第 n 大的值
    const used = new Set();
    const walk = (a) => (Array.isArray(a) ? a.forEach(walk) : used.add(a < 0 ? ~a : a));
    groups.forEach((ix) => ix.forEach((i) => walk(pieces[i].arcs || [])));
    const ws = [];
    for (const i of used) for (const p of topo.arcs[i]) if (isFinite(p[2])) ws.push(p[2]);
    ws.sort((a, b) => b - a);
    const n = Math.max(POINTS, PER * units.length);
    topo = simplify.simplify(topo, ws.length > n ? ws[n] : 0);
    const ps = topo.objects.piece.geometries;
    const objs = groups.map((ix) => topojson.mergeArcs(topo, ix.map((i) => ps[i])));
    const geoms = objs.map((o) => topojson.feature(topo, o).geometry);

    const proj = (center == null ? d3.geoEqualEarth() : d3.geoEqualEarth().rotate([-center, 0])).precision(0.2);
    // 範圍只看主體 ( 同圖表的 core ): 面積有最大那塊 25% 以上的連通塊, 與中心在它們範圍往外擴 50% 以內的.
    // 遠方的小島 ( 西歐的法屬圭亞那 ) 全部框進來主體會縮成一點; 框外的不畫. 全世界的圖不挑
    const all = geoms.filter((g) => g && g.coordinates.length);
    const polys = [];
    // 再簡化後, 很小的環可能翻面 ( 方向相反 ), d3 會當成「整個地球扣掉這個島」: 面積超過半個地球的丟掉
    const flipped = (p) => d3.geoArea({ type: 'Polygon', coordinates: p }) > 2 * Math.PI;
    for (const g of all) for (const p of (g.type === 'Polygon' ? [g.coordinates] : g.coordinates)) if (!flipped(p)) polys.push({ type: 'Polygon', coordinates: p });
    proj.fitExtent([[0, 0], [1000, 1000]], { type: 'GeometryCollection', geometries: polys });
    const area = d3.geoPath(proj).area;
    const amax = Math.max(0, ...polys.map(area));
    const bound = d3.geoPath(proj).bounds;
    const big = polys.filter((p) => area(p) >= amax * 0.25);
    let keep = polys;
    if (center != null && big.length) {
      const bs = big.map(bound);
      const B = [Math.min(...bs.map((b) => b[0][0])), Math.min(...bs.map((b) => b[0][1])), Math.max(...bs.map((b) => b[1][0])), Math.max(...bs.map((b) => b[1][1]))];
      const [mx, my] = [(B[2] - B[0]) * 0.5, (B[3] - B[1]) * 0.5];
      keep = polys.filter((p) => {
        if (area(p) >= amax * 0.25) return true;
        const [[x0, y0], [x1, y1]] = bound(p);
        const [x, y] = [(x0 + x1) / 2, (y0 + y1) / 2];
        return x >= B[0] - mx && x <= B[2] + mx && y >= B[1] - my && y <= B[3] + my;
      });
    }
    const main = { type: 'GeometryCollection', geometries: keep };
    proj.fitExtent([[PAD, PAD], [SIZE - PAD, SIZE - PAD]], main);
    const gp = d3.geoPath(proj).digits(0);
    const inside = (p) => {
      const [[x0, y0], [x1, y1]] = gp.bounds({ type: 'Polygon', coordinates: p });
      return x0 >= -1 && y0 >= -1 && x1 <= SIZE + 1 && y1 <= SIZE + 1;
    };
    // 太小的島 ( 畫出來不到 1.5px 見方 ) 不畫
    const feats = units.map((u, i) => {
      const g = geoms[i];
      if (!g || !g.coordinates.length) return null;
      const keep = (g.type === 'Polygon' ? [g.coordinates] : g.coordinates)
        .filter((p) => !flipped(p) && inside(p) && gp.area({ type: 'Polygon', coordinates: p }) > 2.25);
      if (!keep.length) return null;
      const geometry = { type: 'MultiPolygon', coordinates: keep };
      return { code: u.code, geometry, area: gp.area(geometry) };
    });
    // 著色: 由大到小, 避開相鄰的顏色, 其中挑用得最少的 ( 同樣少時依代碼輪替, 結果固定 )
    const nb = topojson.neighbors(objs);
    const count = colors.map(() => 0);
    const color = [];
    const order = feats.map((f, i) => i).filter((i) => feats[i]).sort((a, b) => feats[b].area - feats[a].area);
    const hash = (s) => [...s].reduce((a, c) => a + c.charCodeAt(0), 0);
    for (const i of order) {
      const ban = new Set(nb[i].map((j) => color[j]).filter((c) => c != null));
      const k = hash(feats[i].code);
      const ok = colors.map((c, ci) => ci).filter((ci) => !ban.has(ci));
      const pick = (ok.length ? ok : colors.map((c, ci) => ci))
        .sort((a, b) => (count[a] - count[b]) || (((a + k) % colors.length) - ((b + k) % colors.length)))[0];
      color[i] = pick;
      count[pick]++;
    }
    // 島又小又散的, 填色不到畫面的 5% 時, 用同色的粗邊把島加粗, 不畫白邊. 填色越少邊越粗
    const cover = order.reduce((a, i) => a + feats[i].area, 0) / (SIZE * SIZE);
    const sparse = cover < 0.05;
    const fat = Math.min(12, 6 * Math.sqrt(0.02 / cover)).toFixed(1);
    const paths = order.map((i) => {
      const c = colors[color[i]];
      return `    <path fill="${c}"${sparse ? ` stroke="${c}"` : ''} d="${gp(feats[i].geometry)}"/>`;
    });
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SIZE} ${SIZE}" width="${SIZE}" height="${SIZE}">\n` +
      `  <g id="unit"${sparse ? ` stroke-width="${fat}"` : ' stroke="#ffffff" stroke-width="1.5"'} stroke-linejoin="round" stroke-linecap="round">\n` +
      paths.join('\n') + '\n  </g>\n</svg>\n';
    fs.writeFileSync(path.join(out, `worldmap-${name}.svg`), svg);
    console.error(`${name}: ${paths.length} units${sparse ? ' ( sparse, cover ' + Math.round(cover * 100) + '% )' : ''}, ${Math.round(svg.length / 1024 * 10) / 10}KB`);
    return { name: `worldmap-${name}`, subject, set: 'worldmap' };
  };

  // 實際控制版有形狀的國家 ( 不含南極洲 )
  const tlc = new Set(world.objects.piece.geometries.map((g) => owner(g.properties.id)).filter((o) => o && o !== 'ATA'));
  const countries = [...tlc].sort().map((a) => info[a]);
  const byCountry = countries.map((c) => ({ code: c.a3, of: (o) => o === c.a3 }));
  const by = (k) => [...new Set(countries.map((c) => c[k]))].sort();
  const merged = (k) => by(k).map((g) => ({ code: g, of: (o) => info[o] && info[o][k] === g && o !== 'ATA' }));
  // 中心經度: 該區國家標籤位置的 ( 圓形 ) 平均
  const center = (cs) => {
    let [x, y] = [0, 0];
    for (const c of cs) { x += Math.cos(c.lx * Math.PI / 180); y += Math.sin(c.lx * Math.PI / 180); }
    return Math.atan2(y, x) * 180 / Math.PI;
  };

  const list = [
    icon(byCountry, 'world', 'world map by country'),
    icon(merged('continent'), 'continent', 'world map by continent'),
    icon(merged('subregion'), 'subregion', 'world map by UN subregion')
  ];
  const done = new Set();
  for (const k of ['continent', 'subregion']) {
    for (const g of by(k)) {
      const s = slug(g);
      if (g === 'Antarctica' || done.has(s) || SKIP.has(s)) continue;
      done.add(s);
      const cs = countries.filter((c) => c[k] === g);
      list.push(icon(cs.map((c) => ({ code: c.a3, of: (o) => o === c.a3 })), s, `map of ${g} by country`, center(cs)));
    }
  }

  const idx = path.join(out, 'index.json');
  const old = fs.existsSync(idx) ? JSON.parse(fs.readFileSync(idx, 'utf8')) : [];
  const names = new Set(list.map((d) => d.name));
  fs.writeFileSync(idx, JSON.stringify(old.filter((d) => !names.has(d.name)).concat(list), null, 1) + '\n');
  console.error(`${list.length} icons`);
})().catch((e) => { console.error(e); process.exit(1); });
