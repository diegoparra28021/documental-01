window.__timelines = window.__timelines || {};
const tl = gsap.timeline({ paused: true });
window.__timelines["root"] = tl;

const feats = topojson.feature(window.WORLD_TOPO, window.WORLD_TOPO.objects.countries).features;
const graticule = d3.geoGraticule().step([4, 4]);

function prepPath(sel, d, col, sw, op = 1) {
  const p = sel.append('path').attr('d', d).attr('fill', 'none').attr('stroke', col).attr('stroke-width', sw).attr('stroke-linecap', 'round').attr('stroke-linejoin', 'round').attr('opacity', op);
  const node = p.node(), l = node.getTotalLength();
  p.attr('stroke-dasharray', l).attr('stroke-dashoffset', l);
  return node;
}

// HELPER: MAPA 3D CARTOGRAFICO PORTULANO (SIN TITULOS ENCIMA)
function build3DMap(svgId, planeId, cfg, t0, d) {
  const svg = d3.select('#' + svgId);
  const defs = svg.append('defs');
  const g = defs.append('radialGradient').attr('id', 'oc-' + svgId).attr('cx', '50%').attr('cy', '48%').attr('r', '65%');
  g.append('stop').attr('offset', '0%').attr('stop-color', '#182430');
  g.append('stop').attr('offset', '100%').attr('stop-color', '#070B0F');
  svg.append('rect').attr('width', 2240).attr('height', 1400).attr('fill', `url(#oc-${svgId})`);

  const proj = d3.geoMercator().center(cfg.center).scale(cfg.scale).translate([1120, 700]);
  const geoPath = d3.geoPath().projection(proj);

  svg.append('path').datum(graticule()).attr('d', geoPath).attr('fill', 'none').attr('stroke', '#C89B3C').attr('stroke-opacity', 0.09).attr('stroke-width', 1.1);
  // Lineas de rumbo portulanas
  for (let a = 0; a < 16; a++) {
    const ang = a * Math.PI / 8;
    svg.append('line').attr('x1', 1120).attr('y1', 700).attr('x2', 1120 + Math.cos(ang) * 2600).attr('y2', 700 + Math.sin(ang) * 2600).attr('stroke', '#C89B3C').attr('stroke-opacity', 0.045).attr('stroke-width', 1);
  }
  // Relieve costero en 3 capas (sombra, halo marino, tierra grabada)
  const land = svg.append('g');
  land.selectAll('path.sh').data(feats).enter().append('path').attr('d', geoPath).attr('fill', '#05070A').attr('transform', 'translate(6,10)').attr('opacity', 0.65);
  land.selectAll('path.hl').data(feats).enter().append('path').attr('d', geoPath).attr('fill', 'none').attr('stroke', '#5D809B').attr('stroke-opacity', 0.24).attr('stroke-width', 8);
  land.selectAll('path.ln').data(feats).enter().append('path').attr('d', geoPath).attr('fill', '#241E17').attr('stroke', '#B8A27E').attr('stroke-width', 1.5);

  const lineGen = d3.line().x(p => proj(p)[0]).y(p => proj(p)[1]).curve(d3.curveCatmullRom.alpha(0.5));
  cfg.routes.forEach((r, ri) => {
    const dStr = lineGen(r.pts), col = r.col || '#C92A30';
    const glow = prepPath(svg, dStr, col, 18, 0.28);
    const main = prepPath(svg, dStr, col, 5.2, 0.96);
    const core = prepPath(svg, dStr, '#FFF0D4', 1.5, 0.72);
    tl.to([glow, main, core], { strokeDashoffset: 0, duration: d * 0.72, ease: 'power2.inOut' }, t0 + 0.25 + ri * 0.45);
  });

  cfg.cities.forEach((ct, ci) => {
    const [x, y] = proj(ct.ll);
    const cg = svg.append('g').attr('opacity', 0);
    [0, 1].forEach(w => {
      const ring = cg.append('circle').attr('cx', x).attr('cy', y).attr('r', 6).attr('fill', 'none').attr('stroke', '#FF4D54').attr('stroke-width', 2.4).attr('opacity', 0.9);
      tl.to(ring.node(), { attr: { r: 52 }, opacity: 0, duration: 1.8, ease: 'power1.out', repeat: 3 }, t0 + 0.35 + ci * 0.9 + w * 0.7);
    });
    cg.append('circle').attr('cx', x).attr('cy', y).attr('r', 6).attr('fill', '#D93238').attr('stroke', '#F2ECE1').attr('stroke-width', 1.8);
    const tw = ct.name.length * 12 + 24, bx = x + (ct.ox || 18), by = y + (ct.oy || -26);
    cg.append('rect').attr('x', bx).attr('y', by).attr('width', tw).attr('height', 28).attr('rx', 3).attr('fill', 'rgba(8,11,15,0.86)').attr('stroke', 'rgba(200,155,60,0.55)').attr('stroke-width', 1.2);
    cg.append('text').attr('x', bx + 12).attr('y', by + 19).attr('fill', '#F2ECE1').attr('font-family', 'Courier Prime').attr('font-size', '16px').attr('font-weight', '700').text(ct.name);
    tl.to(cg.node(), { opacity: 1, duration: 0.35 }, t0 + 0.3 + ci * 0.85);
  });

  // Movimiento de camara 3D continuo (inclinacion + paneo + zoom real)
  tl.fromTo('#' + planeId,
    { rotateX: cfg.rx0, rotateZ: cfg.rz0, scale: cfg.s0, x: cfg.x0, y: cfg.y0 },
    { rotateX: cfg.rx1, rotateZ: cfg.rz1, scale: cfg.s1, x: cfg.x1, y: cfg.y1, duration: d, ease: 'power1.inOut' }, t0);
}

function showCut(id, t0, t1, lightVig = false) {
  tl.set('#vig', { opacity: lightVig ? 0.32 : 0.86 }, t0);
  tl.set(id, { opacity: 1 }, t0);
  if (t1 < 44.9) tl.to(id, { opacity: 0, duration: 0.18 }, t1 - 0.18);
}

// CORTE 1 (0.0 - 6.5s): MAPA 3D MESINA -> GENOVA / VENECIA / MARSELLA
showCut('#c1', 0.0, 6.5, false);
build3DMap('map1-svg', 'map1-plane', {
  center: [11.2, 41.8], scale: 2650,
  rx0: 36, rx1: 22, rz0: -7, rz1: 2, s0: 1.05, s1: 1.28, x0: -90, x1: 60, y0: 40, y1: -50,
  routes: [
    { pts: [[15.55,38.19],[12.5,41.3],[8.93,44.41],[5.37,43.30]], col: '#C92A30' },
    { pts: [[15.55,38.19],[16.6,41.6],[12.33,45.44]], col: '#E5B95C' }
  ],
  cities: [
    { name: 'MESINA', ll: [15.55,38.19], ox: 18, oy: 10 },
    { name: 'GÉNOVA', ll: [8.93,44.41], ox: -118, oy: -22 },
    { name: 'VENECIA', ll: [12.33,45.44], ox: 18, oy: -18 },
    { name: 'MARSELLA', ll: [5.37,43.30], ox: -135, oy: 12 }
  ]
}, 0.0, 6.5);

// CORTE 2 (6.5 - 9.2s): TIPOGRAFIA PURA RAPIDA
showCut('#c2', 6.5, 9.2, false);
tl.fromTo('#c2-txt', { opacity: 0, scale: 0.92, letterSpacing: '14px' }, { opacity: 1, scale: 1.04, letterSpacing: '4px', duration: 2.6, ease: 'power3.out' }, 6.55);

// CORTE 3 (9.2 - 14.8s): RECURSO 02 - MESA DE LUZ 3D Y ARCHIVOS
showCut('#c3', 9.2, 14.8, false);
const deskInk = d3.select('#desk-ink');
const redCircle = rough.svg(deskInk.node()).ellipse(1400, 580, 340, 220, { stroke: '#9E1C20', strokeWidth: 5, roughness: 2.3, seed: 33 });
deskInk.node().appendChild(redCircle);
tl.fromTo('#desk-plane', { rotateX: 34, rotateY: -8, rotateZ: 3, scale: 0.96, x: 90, y: 40 }, { rotateX: 16, rotateY: 6, rotateZ: -2, scale: 1.18, x: -110, y: -45, duration: 5.6, ease: 'power1.inOut' }, 9.2);
tl.from('#doc1', { y: 80, opacity: 0, duration: 0.7, ease: 'power3.out' }, 9.25);
tl.from('#doc2', { y: 110, opacity: 0, duration: 0.8, ease: 'power3.out' }, 9.65);
tl.from(redCircle, { opacity: 0, scale: 0.75, transformOrigin: '1400px 580px', duration: 0.55, ease: 'power2.out' }, 11.4);

// CORTE 4 (14.8 - 17.2s): SELLO PERGAMINO 100% LEGIBLE
showCut('#c4', 14.8, 17.2, true);
const stSvg = document.getElementById('stamp-svg'), rSt = rough.svg(stSvg);
stSvg.appendChild(rSt.rectangle(18, 16, 784, 138, { stroke: '#8F181C', strokeWidth: 5.5, roughness: 2.5, seed: 44 }));
stSvg.appendChild(rSt.rectangle(30, 26, 760, 118, { stroke: '#8F181C', strokeWidth: 2, roughness: 2.2, seed: 45 }));
tl.fromTo('#stamp-box', { scale: 2.1, opacity: 0 }, { scale: 1.02, opacity: 1, duration: 0.32, ease: 'power4.out' }, 14.85);
tl.to('#stamp-box', { scale: 1.07, duration: 2.0, ease: 'none' }, 15.2);

// CORTE 5 (17.2 - 23.5s): RECURSO 03 - LENTE MICROSCOPICA ORGANICA (CANVAS 2D DETERMINISTA)
showCut('#c5', 17.2, 23.5, false);
const canvas = document.getElementById('scope-canvas'), ctx = canvas.getContext('2d');
const cells = Array.from({ length: 46 }, (_, i) => ({
  x: 560 + ((i * 197) % 800), y: 140 + ((i * 131) % 800),
  r: 12 + (i % 5) * 9, vx: ((i % 7) - 3) * 18, vy: ((i % 5) - 2) * 14,
  bac: i % 3 === 0, ang: (i * 0.7) % 6.28, depth: 0.4 + (i % 4) * 0.2
}));
function renderScope(t) {
  ctx.clearRect(0, 0, 1920, 1080);
  const bg = ctx.createRadialGradient(960, 540, 40, 960, 540, 460);
  bg.addColorStop(0, '#382B1E'); bg.addColorStop(0.65, '#1D1410'); bg.addColorStop(1, '#080504');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, 1920, 1080);
  cells.forEach(c => {
    const px = c.x + c.vx * t * c.depth + Math.sin(t * 1.4 + c.ang) * 16;
    const py = c.y + c.vy * t * c.depth + Math.cos(t * 1.1 + c.ang) * 14;
    ctx.save(); ctx.translate(px, py); ctx.rotate(c.ang + t * 0.35 * c.depth);
    if (c.bac) {
      // Bacilo Yersinia pestis (baston bipolar teñido)
      ctx.fillStyle = `rgba(184,41,47,${0.42 + c.depth * 0.45})`;
      ctx.beginPath(); ctx.roundRect(-c.r * 1.4, -c.r * 0.42, c.r * 2.8, c.r * 0.84, c.r * 0.42); ctx.fill();
      ctx.strokeStyle = 'rgba(255,140,130,0.45)'; ctx.lineWidth = 1.6; ctx.stroke();
    } else {
      // Globulo / vesicula organica desenfocada
      ctx.fillStyle = `rgba(218,186,138,${0.12 + c.depth * 0.14})`;
      ctx.beginPath(); ctx.arc(0, 0, c.r * 1.1, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = `rgba(229,185,92,${0.18 * c.depth})`; ctx.lineWidth = 1.4; ctx.stroke();
    }
    ctx.restore();
  });
  // Reticula optica sutil del microscopio
  ctx.strokeStyle = 'rgba(229,185,92,0.18)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(960, 130); ctx.lineTo(960, 950); ctx.moveTo(550, 540); ctx.lineTo(1370, 540); ctx.stroke();
}
renderScope(0);
const scopeState = { t: 0 };
tl.to(scopeState, { t: 6.3, duration: 6.3, ease: 'none', onUpdate: () => renderScope(scopeState.t) }, 17.2);
tl.fromTo('#scope-ring', { scale: 0.94, rotate: -6 }, { scale: 1.04, rotate: 6, duration: 6.3, ease: 'none' }, 17.2);

// CORTE 6 (23.5 - 26.5s): PANTALLA DIVIDIDA EDITORIAL VISUAL
showCut('#c6', 23.5, 26.5, true);
tl.from('#c6-hair', { scaleY: 0, duration: 0.45, ease: 'power3.out' }, 23.55);
tl.fromTo('#c6-img', { scale: 1.12 }, { scale: 1.02, duration: 3.0, ease: 'none' }, 23.5);
tl.from('#c6-num', { y: 36, opacity: 0, duration: 0.45, ease: 'power3.out' }, 23.7);

// CORTE 7 (26.5 - 32.8s): RECURSO 08 - CRONOLOGIA HORIZONTAL 1347-1353
showCut('#c7', 26.5, 32.8, false);
const tlSvg = d3.select('#tl-svg');
const track = tlSvg.append('g').attr('id', 'tl-track');
track.append('line').attr('x1', 100).attr('y1', 540).attr('x2', 3900).attr('y2', 540).attr('stroke', '#574E40').attr('stroke-width', 2);
const progLine = prepPath(track, 'M 260 540 L 3520 540', '#C92A30', 5.5);
for (let x = 200; x <= 3800; x += 60) {
  track.append('line').attr('x1', x).attr('y1', 530).attr('x2', x).attr('y2', x % 300 === 0 ? 575 : 552).attr('stroke', '#8E7D63').attr('stroke-opacity', 0.45).attr('stroke-width', 1.4);
}
[[420,'OCT 1347','MESINA'],[1060,'NOV 1347','MARSELLA'],[1720,'PRIM 1348','FLORENCIA'],[2380,'JUN 1348','LONDRES'],[3020,'1349','BERGEN'],[3520,'1353','MOSCÚ']].forEach((m, i) => {
  track.append('circle').attr('cx', m[0]).attr('cy', 540).attr('r', 11).attr('fill', '#C92A30').attr('stroke', '#F2ECE1').attr('stroke-width', 2.5);
  track.append('text').attr('x', m[0]).attr('y', i % 2 === 0 ? 455 : 655).attr('text-anchor', 'middle').attr('fill', '#E5B95C').attr('font-family', 'Courier Prime').attr('font-size', '26px').attr('font-weight', '700').text(m[1]);
  track.append('text').attr('x', m[0]).attr('y', i % 2 === 0 ? 500 : 700).attr('text-anchor', 'middle').attr('fill', '#F2ECE1').attr('font-family', 'Libre Baskerville').attr('font-size', '42px').attr('font-weight', '700').text(m[2]);
});
tl.fromTo('#tl-track', { x: 260 }, { x: -2060, duration: 6.3, ease: 'power1.inOut' }, 26.5);
tl.to(progLine, { strokeDashoffset: 0, duration: 5.8, ease: 'power1.inOut' }, 26.6);

// CORTE 8 (32.8 - 35.5s): CONTADOR BRUTALISTA PURO
showCut('#c8', 32.8, 35.5, false);
const c8Obj = { v: 0 };
tl.to(c8Obj, { v: 800, duration: 1.7, ease: 'power3.out', onUpdate: () => { document.getElementById('c8-val').textContent = Math.round(c8Obj.v); } }, 32.9);

// CORTE 9 (35.5 - 41.5s): MAPA 3D NOCTURNO RODANO -> PARIS -> LONDRES
showCut('#c9', 35.5, 41.5, false);
build3DMap('map2-svg', 'map2-plane', {
  center: [2.2, 47.8], scale: 2900,
  rx0: 38, rx1: 20, rz0: 6, rz1: -3, s0: 1.06, s1: 1.28, x0: 60, x1: -70, y0: 50, y1: -60,
  routes: [{ pts: [[5.37,43.30],[4.80,43.95],[4.83,45.76],[2.35,48.85],[-0.12,51.51]], col: '#C92A30' }],
  cities: [
    { name: 'AVIÑÓN', ll: [4.80,43.95], ox: 18, oy: 8 },
    { name: 'PARÍS', ll: [2.35,48.85], ox: 22, oy: -12 },
    { name: 'LONDRES', ll: [-0.12,51.51], ox: -130, oy: -22 }
  ]
}, 35.5, 6.0);

// CORTE 10 (41.5 - 45.0s): CIERRE EDITORIAL LIMPIO
showCut('#c10', 41.5, 45.0, false);
tl.fromTo('#c10-img', { scale: 1.0 }, { scale: 1.12, duration: 3.5, ease: 'none' }, 41.5);
tl.fromTo('#c10-txt', { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 0.9, ease: 'power2.out' }, 41.8);
tl.to('#root', { opacity: 0, duration: 0.7, ease: 'power1.in' }, 44.3);
