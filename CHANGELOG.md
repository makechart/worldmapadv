# Change Logs

## v0.0.1

 - init release: world map ported from usmapadv ( map / cartogram / bubble / pie / 3D, same config ). Countries ( `level: world` ), continents or UN subregions over countries ( `continent` / `subregion` ), or the countries of one continent or subregion ( `continent/<name>` )
 - the map is stored in longitude / latitude and projected at runtime with d3-geo: `projection.kind` ( equal-earth, natural-earth, mercator, equirectangular, orthographic ), `projection.center` / `tilt`, `projection.antarctica`
 - disputed borders by point of view ( `pov` ): as actually controlled ( default ) or the official view of 31 countries, from Natural Earth. In Taiwan's view ( `twn` ), mainland China and Taiwan are kept apart: areas on the mainland follow China's view, the islands ( Senkaku, Spratly ) stay with Taiwan
 - countries matched by ISO codes, English / Chinese / Japanese / Korean names and common alternatives ( World Bank and UN styles ); `label.lang` picks the language of the names
 - `ocean`: the shape of the earth behind the countries
 - `heat.scale` defaults to log, since figures across countries often differ by orders of magnitude
 - labels that overlap a larger country's label are hidden ( with `label.fit` )
 - `palette` declares `inactive` rules for the editor, same as the other adv maps
