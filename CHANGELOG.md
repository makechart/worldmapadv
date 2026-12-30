# Change Logs

## v0.0.3

 - the color bar's cell widens to fit its labels, so long ones ( `2.08MUSD` ) are no longer cut off on the right
 - maps of one continent or subregion ( `continent/<name>`, `subregion/<name>` ) and zooming into a continent frame only the main body: parts at least a quarter of the largest one, and smaller ones near them. Before, French Guiana ( part of France ) pulled Western Europe out into the Atlantic
 - `tool/icon.js`: chart icons for @makechart/iconset ( world, continents, subregions, and each continent / subregion except Micronesia and Polynesia, whose islands are too small to draw )

## v0.0.2

 - dependencies: d3-array 3.2.4 and d3-geo 3.1.1 ( same as twmapadv ). 0.0.1 asked for 3.2.5 / 3.1.2, which the site does not serve, so it could not load there
 - Taiwan's point of view ( `pov: twn` ): mainland China and Taiwan are kept apart. Natural Earth draws the mainland as part of Taiwan in this view; now areas on the mainland follow China's view, and the islands ( Senkaku, Spratly ) stay with Taiwan

## v0.0.1

 - init release: world map ported from usmapadv ( map / cartogram / bubble / pie / 3D, same config ). Countries ( `level: world` ), continents or UN subregions over countries ( `continent` / `subregion` ), or the countries of one continent or subregion ( `continent/<name>` )
 - the map is stored in longitude / latitude and projected at runtime with d3-geo: `projection.kind` ( equal-earth, natural-earth, mercator, equirectangular, orthographic ), `projection.center` / `tilt`, `projection.antarctica`
 - disputed borders by point of view ( `pov` ): as actually controlled ( default ) or the official view of 31 countries, from Natural Earth
 - countries matched by ISO codes, English / Chinese / Japanese / Korean names and common alternatives ( World Bank and UN styles ); `label.lang` picks the language of the names
 - `ocean`: the shape of the earth behind the countries
 - `heat.scale` defaults to log, since figures across countries often differ by orders of magnitude
 - labels that overlap a larger country's label are hidden ( with `label.fit` )
 - `palette` declares `inactive` rules for the editor, same as the other adv maps
