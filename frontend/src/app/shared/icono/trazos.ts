// Los trazos de los iconos de Lucide (https://lucide.dev, licencia ISC) que usa la tienda, copiados de @lucide/angular.
// No se importan de ahí porque cada icono de la librería es un componente con su plantilla entera, unos 4 kB: los 37
// ocupaban un tercio del paquete inicial. icono.spec.ts los compara con los de la librería
/*!
 * ISC License
 *
 * Copyright (c) 2026 Lucide Icons and Contributors
 *
 * Permission to use, copy, modify, and/or distribute this software for any
 * purpose with or without fee is hereby granted, provided that the above
 * copyright notice and this permission notice appear in all copies.
 *
 * THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES
 * WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF
 * MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR
 * ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES
 * WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN
 * ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF
 * OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.
 *
 * ---
 *
 * The following Lucide icons are derived from the Feather project:
 *
 * airplay, alert-circle, alert-octagon, alert-triangle, aperture, arrow-down-circle, arrow-down-left, arrow-down-right, arrow-down, arrow-left-circle, arrow-left, arrow-right-circle, arrow-right, arrow-up-circle, arrow-up-left, arrow-up-right, arrow-up, at-sign, calendar, cast, check, chevron-down, chevron-left, chevron-right, chevron-up, chevrons-down, chevrons-left, chevrons-right, chevrons-up, circle, clipboard, clock, code, columns, command, compass, corner-down-left, corner-down-right, corner-left-down, corner-left-up, corner-right-down, corner-right-up, corner-up-left, corner-up-right, crosshair, database, divide-circle, divide-square, dollar-sign, download, external-link, feather, frown, hash, headphones, help-circle, info, italic, key, layout, life-buoy, link-2, link, loader, lock, log-in, log-out, maximize, meh, minimize, minimize-2, minus-circle, minus-square, minus, monitor, moon, more-horizontal, more-vertical, move, music, navigation-2, navigation, octagon, pause-circle, percent, plus-circle, plus-square, plus, power, radio, rss, search, server, share, shopping-bag, sidebar, smartphone, smile, square, table-2, tablet, target, terminal, trash-2, trash, triangle, tv, type, upload, x-circle, x-octagon, x-square, x, zoom-in, zoom-out
 *
 * The MIT License (MIT) (for the icons listed above)
 *
 * Copyright (c) 2013-present Cole Bemis
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */
export type Trazo = readonly [etiqueta: string, atributos: Readonly<Record<string, string>>];

const TODOS = {
	'arrow-left': [
		['path', { d: 'm12 19-7-7 7-7' }],
		['path', { d: 'M19 12H5' }],
	],
	'arrow-right': [
		['path', { d: 'M5 12h14' }],
		['path', { d: 'm12 5 7 7-7 7' }],
	],
	'arrow-up': [
		['path', { d: 'm5 12 7-7 7 7' }],
		['path', { d: 'M12 19V5' }],
	],
	box: [
		['path', { d: 'M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z' }],
		['path', { d: 'm3.3 7 8.7 5 8.7-5' }],
		['path', { d: 'M12 22V12' }],
	],
	'chevron-down': [
		['path', { d: 'm6 9 6 6 6-6' }],
	],
	'chevron-left': [
		['path', { d: 'm15 18-6-6 6-6' }],
	],
	'chevron-right': [
		['path', { d: 'm9 18 6-6-6-6' }],
	],
	'circle-check': [
		['circle', { cx: '12', cy: '12', r: '10' }],
		['path', { d: 'm16 9-5.5 5.5L8 12' }],
	],
	'circle-slash': [
		['circle', { cx: '12', cy: '12', r: '10' }],
		['line', { x1: '9', x2: '15', y1: '15', y2: '9' }],
	],
	clock: [
		['circle', { cx: '12', cy: '12', r: '10' }],
		['path', { d: 'M12 6v6l4 2' }],
	],
	eye: [
		['path', { d: 'M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0' }],
		['circle', { cx: '12', cy: '12', r: '3' }],
	],
	'eye-off': [
		['path', { d: 'M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.8 10.8 0 0 1-1.444 2.49' }],
		['path', { d: 'M14.084 14.158a3 3 0 0 1-4.242-4.242' }],
		['path', { d: 'M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143' }],
		['path', { d: 'm2 2 20 20' }],
	],
	'file-spreadsheet': [
		['path', { d: 'M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z' }],
		['path', { d: 'M14 2v5a1 1 0 0 0 1 1h5' }],
		['path', { d: 'M8 13h2' }],
		['path', { d: 'M14 13h2' }],
		['path', { d: 'M8 17h2' }],
		['path', { d: 'M14 17h2' }],
	],
	'file-text': [
		['path', { d: 'M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z' }],
		['path', { d: 'M14 2v5a1 1 0 0 0 1 1h5' }],
		['path', { d: 'M10 9H8' }],
		['path', { d: 'M16 13H8' }],
		['path', { d: 'M16 17H8' }],
	],
	house: [
		['path', { d: 'M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8' }],
		['path', { d: 'M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z' }],
	],
	image: [
		['rect', { width: '18', height: '18', x: '3', y: '3', rx: '2', ry: '2' }],
		['circle', { cx: '9', cy: '9', r: '2' }],
		['path', { d: 'm21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21' }],
	],
	mail: [
		['path', { d: 'm22 7-8.991 5.727a2 2 0 0 1-2.009 0L2 7' }],
		['rect', { x: '2', y: '4', width: '20', height: '16', rx: '2' }],
	],
	'map-pin': [
		['path', { d: 'M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0' }],
		['circle', { cx: '12', cy: '10', r: '3' }],
	],
	maximize: [
		['path', { d: 'M8 3H5a2 2 0 0 0-2 2v3' }],
		['path', { d: 'M21 8V5a2 2 0 0 0-2-2h-3' }],
		['path', { d: 'M3 16v3a2 2 0 0 0 2 2h3' }],
		['path', { d: 'M16 21h3a2 2 0 0 0 2-2v-3' }],
	],
	'message-circle': [
		[
			'path',
			{ d: 'M2.992 16.342a2 2 0 0 1 .094 1.167l-1.065 3.29a1 1 0 0 0 1.236 1.168l3.413-.998a2 2 0 0 1 1.099.092 10 10 0 1 0-4.777-4.719' },
		],
	],
	minimize: [
		['path', { d: 'M8 3v3a2 2 0 0 1-2 2H3' }],
		['path', { d: 'M21 8h-3a2 2 0 0 1-2-2V3' }],
		['path', { d: 'M3 16h3a2 2 0 0 1 2 2v3' }],
		['path', { d: 'M16 21v-3a2 2 0 0 1 2-2h3' }],
	],
	minus: [
		['path', { d: 'M5 12h14' }],
	],
	moon: [
		['path', { d: 'M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401' }],
	],
	package: [
		['path', { d: 'M11 21.73a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73z' }],
		['path', { d: 'M12 22V12' }],
		['polyline', { points: '3.29 7 12 12 20.71 7' }],
		['path', { d: 'm7.5 4.27 9 5.15' }],
	],
	pencil: [
		['path', { d: 'M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z' }],
		['path', { d: 'm15 5 4 4' }],
	],
	plus: [
		['path', { d: 'M5 12h14' }],
		['path', { d: 'M12 5v14' }],
	],
	'qr-code': [
		['rect', { width: '5', height: '5', x: '3', y: '3', rx: '1' }],
		['rect', { width: '5', height: '5', x: '16', y: '3', rx: '1' }],
		['rect', { width: '5', height: '5', x: '3', y: '16', rx: '1' }],
		['path', { d: 'M21 16h-3a2 2 0 0 0-2 2v3' }],
		['path', { d: 'M21 21v.01' }],
		['path', { d: 'M12 7v3a2 2 0 0 1-2 2H7' }],
		['path', { d: 'M3 12h.01' }],
		['path', { d: 'M12 3h.01' }],
		['path', { d: 'M12 16v.01' }],
		['path', { d: 'M16 12h1' }],
		['path', { d: 'M21 12v.01' }],
		['path', { d: 'M12 21v-1' }],
	],
	search: [
		['path', { d: 'm21 21-4.34-4.34' }],
		['circle', { cx: '11', cy: '11', r: '8' }],
	],
	'shopping-cart': [
		['path', { d: 'm2.05 2.05 1.099-.028a1 1 0 0 1 1.008.815l2.69 14.347A1 1 0 0 0 7.83 18H18' }],
		['path', { d: 'M4.563 5h16.435a1 1 0 0 1 .981 1.204l-1.026 6.226A2 2 0 0 1 18.962 14H6.25' }],
		['circle', { cx: '18', cy: '20', r: '2' }],
		['circle', { cx: '8', cy: '20', r: '2' }],
	],
	'sliders-horizontal': [
		['path', { d: 'M10 5H3' }],
		['path', { d: 'M12 19H3' }],
		['path', { d: 'M14 3v4' }],
		['path', { d: 'M16 17v4' }],
		['path', { d: 'M21 12h-9' }],
		['path', { d: 'M21 19h-5' }],
		['path', { d: 'M21 5h-7' }],
		['path', { d: 'M8 10v4' }],
		['path', { d: 'M8 12H3' }],
	],
	store: [
		['path', { d: 'M15 21v-5a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v5' }],
		['path', { d: 'M17.774 10.31a1.12 1.12 0 0 0-1.549 0 2.5 2.5 0 0 1-3.451 0 1.12 1.12 0 0 0-1.548 0 2.5 2.5 0 0 1-3.452 0 1.12 1.12 0 0 0-1.549 0 2.5 2.5 0 0 1-3.77-3.248l2.889-4.184A2 2 0 0 1 7 2h10a2 2 0 0 1 1.653.873l2.895 4.192a2.5 2.5 0 0 1-3.774 3.244' }],
		['path', { d: 'M4 10.95V19a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8.05' }],
	],
	star: [
		['path', { d: 'M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.12 2.12 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.12 2.12 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.12 2.12 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.12 2.12 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.12 2.12 0 0 0 1.597-1.16z' }],
	],
	sun: [
		['circle', { cx: '12', cy: '12', r: '4' }],
		['path', { d: 'M12 2v2' }],
		['path', { d: 'M12 20v2' }],
		['path', { d: 'm4.93 4.93 1.41 1.41' }],
		['path', { d: 'm17.66 17.66 1.41 1.41' }],
		['path', { d: 'M2 12h2' }],
		['path', { d: 'M20 12h2' }],
		['path', { d: 'm6.34 17.66-1.41 1.41' }],
		['path', { d: 'm19.07 4.93-1.41 1.41' }],
	],
	tag: [
		['path', { d: 'M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z' }],
		['circle', { cx: '7.5', cy: '7.5', r: '.5', fill: 'currentColor' }],
	],
	trash: [
		['path', { d: 'M10 11v6' }],
		['path', { d: 'M14 11v6' }],
		['path', { d: 'M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6' }],
		['path', { d: 'M3 6h18' }],
		['path', { d: 'M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2' }],
	],
	'triangle-exclamation-point': [
		['path', { d: 'm21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3' }],
		['path', { d: 'M12 9v4' }],
		['path', { d: 'M12 17h.01' }],
	],
	truck: [
		['path', { d: 'M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2' }],
		['path', { d: 'M15 18H9' }],
		['path', { d: 'M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14' }],
		['circle', { cx: '17', cy: '18', r: '2' }],
		['circle', { cx: '7', cy: '18', r: '2' }],
	],
	user: [
		['path', { d: 'M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2' }],
		['circle', { cx: '12', cy: '7', r: '4' }],
	],
	view: [
		['path', { d: 'M21 17v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2' }],
		['path', { d: 'M21 7V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v2' }],
		['circle', { cx: '12', cy: '12', r: '1' }],
		['path', { d: 'M18.944 12.33a1 1 0 0 0 0-.66 7.5 7.5 0 0 0-13.888 0 1 1 0 0 0 0 .66 7.5 7.5 0 0 0 13.888 0' }],
	],
	wrench: [
		['path', { d: 'M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.106-3.105c.32-.322.863-.22.983.218a6 6 0 0 1-8.259 7.057l-7.91 7.91a1 1 0 0 1-2.999-3l7.91-7.91a6 6 0 0 1 7.057-8.259c.438.12.54.662.219.984z' }],
	],
	x: [
		['path', { d: 'M18 6 6 18' }],
		['path', { d: 'm6 6 12 12' }],
	],
} satisfies Record<string, readonly Trazo[]>;

export type NombreDeIcono = keyof typeof TODOS;

export const TRAZOS: Readonly<Record<NombreDeIcono, readonly Trazo[]>> = TODOS;
