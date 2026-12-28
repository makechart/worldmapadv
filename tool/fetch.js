#!/usr/bin/env node
// 下載地圖的原始資料到 .cache/ ( 已有就不重抓 ). tool/map.js 會先呼叫它
//
//   node tool/fetch.js
//
//  - .cache/ne/countries/       Natural Earth 1:10m admin 0 countries ( 公有領域 ), 依實際控制畫界線
//  - .cache/ne/pov/<國碼>/       Natural Earth 1:10m admin 0 countries 各國觀點版 ( point of view ), 只有 1:10m
//  - .cache/ne/disputed/        Natural Earth 1:10m admin 0 disputed areas, 用來核對爭議區塊
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const cache = path.join(__dirname, '..', '.cache', 'ne');
const BASE = 'https://naciscdn.org/naturalearth/10m/cultural/';
const POV = 'arg bdg bra chn deu egy esp fra gbr grc idn ind isr ita jpn kor mar nep nld pak pol prt pse rus sau swe tur twn ukr usa vnm'.split(' ');

const download = async (url, out) => {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  fs.writeFileSync(out, Buffer.from(await r.arrayBuffer()));
};

const get = async (name, dir) => {
  if (fs.existsSync(path.join(dir, '.done'))) return dir;
  fs.mkdirSync(dir, { recursive: true });
  const zip = path.join(dir, `${name}.zip`);
  if (!fs.existsSync(zip)) {
    console.log(`download ${name} ...`);
    await download(`${BASE}${name}.zip`, zip + '.part');
    fs.renameSync(zip + '.part', zip);
  }
  execFileSync('unzip', ['-o', '-q', zip, '-d', dir]);
  fs.writeFileSync(path.join(dir, '.done'), '');
  return dir;
};

const run = async () => {
  const ret = { pov: {} };
  ret.countries = await get('ne_10m_admin_0_countries', path.join(cache, 'countries'));
  ret.disputed = await get('ne_10m_admin_0_disputed_areas', path.join(cache, 'disputed'));
  for (const c of POV) ret.pov[c] = await get(`ne_10m_admin_0_countries_${c}`, path.join(cache, 'pov', c));
  return ret;
};

module.exports = run;
module.exports.POV = POV;
if (require.main === module) run().catch((e) => { console.error(e); process.exit(1); });
