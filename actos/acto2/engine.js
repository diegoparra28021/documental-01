window.__timelines = window.__timelines || {};
const tl = gsap.timeline({ paused: true });
window.__timelines["root"] = tl;

if (!document.getElementById('a2-3d-styles')) {
  const st = document.createElement('style');
  st.id = 'a2-3d-styles';
  st.textContent = `
    .wrap-3d { position:absolute; inset:0; perspective:1450px; overflow:hidden; display:flex; align-items:center; justify-content:center; }
    .card-3d { transform-style:preserve-3d; will-change:transform; }
    .light-sweep { position:absolute; inset:-40%; background:radial-gradient(ellipse at center, rgba(229,185,92,0.20) 0%, rgba(229,185,92,0.04) 38%, rgba(0,0,0,0) 70%); pointer-events:none; mix-blend-mode:screen; }
    .cap-mono { position:absolute; bottom:52px; left:0; right:0; text-align:center; font-family:'Courier Prime',monospace; font-size:22px; letter-spacing:5px; color:#E5B95C; text-shadow:0 4px 18px rgba(0,0,0,0.95); z-index:25; }
    .top-mono { position:absolute; top:56px; left:0; right:0; text-align:center; font-family:'Courier Prime',monospace; font-size:22px; letter-spacing:5px; color:#E5B95C; text-shadow:0 4px 18px rgba(0,0,0,0.95); z-index:25; }
    .k3d-box { display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; max-width:1480px; padding:0 80px; }
    .k3d-box .pure-title { text-align:center !important; line-height:1.15; margin:0 auto; }
    .k3d-rule { width:260px; height:2px; background:linear-gradient(90deg, rgba(229,185,92,0) 0%, #E5B95C 50%, rgba(229,185,92,0) 100%); margin:26px auto; }
    .pill-row { position:absolute; bottom:108px; left:0; right:0; display:flex; justify-content:center; gap:26px; z-index:26; }
    .clin-pill { padding:10px 26px; border:1px solid rgba(229,185,92,0.55); background:rgba(12,9,7,0.88); font-family:'Courier Prime',monospace; font-size:21px; letter-spacing:4px; color:#F2ECE1; border-radius:4px; opacity:0; }
    .triage-grid { display:flex; gap:34px; width:1540px; justify-content:center; align-items:stretch; }
    .triage-card { flex:1; background:linear-gradient(180deg, rgba(28,22,18,0.96) 0%, rgba(12,9,7,0.98) 100%); border:1px solid rgba(200,155,60,0.34); padding:44px 34px; border-radius:6px; box-shadow:0 36px 80px rgba(0,0,0,0.92); display:flex; flex-direction:column; justify-content:space-between; }
    .triage-card.active { border-color:#D93238; box-shadow:0 0 60px rgba(217,50,56,0.28), 0 40px 90px rgba(0,0,0,0.95); }
    .strata-bar { position:absolute; bottom:102px; left:50%; transform:translateX(-50%); width:780px; border:1px solid rgba(229,185,92,0.45); background:rgba(10,8,6,0.92); padding:14px 18px; z-index:26; }
    .strata-row { height:24px; margin:5px 0; border-radius:2px; display:flex; align-items:center; padding-left:14px; font-family:'Courier Prime',monospace; font-size:15px; font-weight:700; letter-spacing:3px; color:#F2ECE1; }
  `;
  document.head.appendChild(st);
}

const stage = document.getElementById('stage');
const mergedLand = topojson.merge(window.WORLD_TOPO_50M, window.WORLD_TOPO_50M.objects.countries.geometries);
const graticuleData = d3.geoGraticule().step([3, 3])();

function el(tag, cls, html) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (html !== undefined) n.innerHTML = html;
  return n;
}

function makeRng(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => (s = s * 16807 % 2147483647) / 2147483647;
}

function addDust(parent, t0, d, count = 20, color = 'rgba(229,185,92,0.42)') {
  const rng = makeRng(Math.floor(t0 * 100) + 1348);
  const layer = el('div');
  layer.style.cssText = 'position:absolute;inset:0;pointer-events:none;overflow:hidden;z-index:22;';
  for (let i = 0; i < count; i++) {
    const p = el('div');
    const sz = 2 + rng() * 4.5;
    p.style.cssText = `position:absolute;left:${rng()*100}%;top:${rng()*100}%;width:${sz}px;height:${sz}px;border-radius:50%;background:${color};opacity:${0.16+rng()*0.38};`;
    layer.appendChild(p);
    tl.to(p, { x: (rng()-0.5)*110, y: -45 - rng()*85, duration: d, ease: 'none' }, t0);
  }
  parent.appendChild(layer);
}

// 1. MAPA 3D 50M SIN FRONTERAS MODERNAS (1 o varias rutas + brotes en tierra)
function buildMap3D(sc, cut, t0, d) {
  const s3d = el('div', 'stage-3d');
  const pl = el('div', 'plane-3d');
  const svgEl = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svgEl.setAttribute('viewBox', '0 0 2800 1900');
  svgEl.setAttribute('class', 'map-layer');
  pl.appendChild(svgEl);
  s3d.appendChild(pl);
  sc.appendChild(s3d);

  const svg = d3.select(svgEl);
  const defs = svg.append('defs');
  const oid = `oc_${cut.id}`, hid = `ht_${cut.id}`;
  const oc = defs.append('radialGradient').attr('id', oid).attr('cx', '50%').attr('cy', '50%').attr('r', '58%');
  if (cut.night) {
    oc.append('stop').attr('offset', '0%').attr('stop-color', '#101B29');
    oc.append('stop').attr('offset', '100%').attr('stop-color', '#030508');
  } else {
    oc.append('stop').attr('offset', '0%').attr('stop-color', '#192836');
    oc.append('stop').attr('offset', '100%').attr('stop-color', '#060A0E');
  }
  const ht = defs.append('radialGradient').attr('id', hid);
  ht.append('stop').attr('offset', '0%').attr('stop-color', '#E0343B').attr('stop-opacity', '0.68');
  ht.append('stop').attr('offset', '55%').attr('stop-color', '#9E1C20').attr('stop-opacity', '0.26');
  ht.append('stop').attr('offset', '100%').attr('stop-color', '#9E1C20').attr('stop-opacity', '0');

  svg.append('rect').attr('width', 2800).attr('height', 1900).attr('fill', `url(#${oid})`);
  const proj = d3.geoMercator().center(cut.center).scale(cut.scale).translate([1400, 950]);
  const geoPath = d3.geoPath().projection(proj);
  svg.append('path').datum(graticuleData).attr('d', geoPath).attr('fill', 'none').attr('stroke', '#C89B3C').attr('stroke-opacity', 0.08).attr('stroke-width', 1.2);
  for (let a = 0; a < 16; a++) {
    const ang = a * Math.PI / 8;
    svg.append('line').attr('x1', 1400).attr('y1', 950).attr('x2', 1400 + Math.cos(ang)*2600).attr('y2', 950 + Math.sin(ang)*2600).attr('stroke', '#C89B3C').attr('stroke-opacity', 0.045).attr('stroke-width', 1);
  }
  // 3 anillos de batimetria + sombra continental + tierra historica sin fronteras modernas
  svg.append('path').datum(mergedLand).attr('d', geoPath).attr('fill', 'none').attr('stroke', '#4A6E8A').attr('stroke-opacity', 0.11).attr('stroke-width', 32);
  svg.append('path').datum(mergedLand).attr('d', geoPath).attr('fill', 'none').attr('stroke', '#5E85A3').attr('stroke-opacity', 0.18).attr('stroke-width', 15);
  svg.append('path').datum(mergedLand).attr('d', geoPath).attr('fill', '#040608').attr('transform', 'translate(7,11)').attr('opacity', 0.65);
  svg.append('path').datum(mergedLand).attr('d', geoPath).attr('fill', cut.night ? '#1B1612' : '#261F17').attr('stroke', '#C8B088').attr('stroke-width', 1.8);

  // Brotes localizados estrictamente en tierra (validados con d3.geoContains)
  if (cut.outbreak) {
    cut.outbreak.forEach((ll, idx) => {
      const [bx, by] = proj(ll);
      const st = t0 + 0.35 + idx * (d * 0.11);
      const bloom = svg.append('circle').attr('cx', bx).attr('cy', by).attr('r', 10).attr('fill', `url(#${hid})`).attr('opacity', 0);
      const wave = svg.append('circle').attr('cx', bx).attr('cy', by).attr('r', 10).attr('fill', 'none').attr('stroke', '#FF555C').attr('stroke-width', 2.4).attr('opacity', 0);
      tl.to(bloom.node(), { attr: { r: cut.bloomR || 95 }, opacity: 0.90, duration: 1.6, ease: 'power2.out' }, st);
      tl.fromTo(wave.node(), { attr: { r: 12 }, opacity: 0.9 }, { attr: { r: (cut.bloomR || 95) * 0.92 }, opacity: 0, duration: 1.7, ease: 'power1.out' }, st);
    });
  }

  // Rutas (una sola o multiples ramas)
  const routeList = cut.routes || (cut.route ? [cut.route] : []);
  const lineGen = d3.line().x(p => proj(p)[0]).y(p => proj(p)[1]).curve(d3.curveCatmullRom.alpha(0.5));
  const rdTotal = Math.max(1.2, Math.min(d * (cut.routeRatio || 0.62), d - 1.0));
  routeList.forEach((pts, ri) => {
    const dStr = lineGen(pts);
    const rG = svg.append('g').attr('opacity', 0);
    const pGlow = rG.append('path').attr('d', dStr).attr('fill', 'none').attr('stroke', '#C92A30').attr('stroke-width', 20).attr('stroke-linecap', 'round').attr('opacity', 0.28);
    const pMain = rG.append('path').attr('d', dStr).attr('fill', 'none').attr('stroke', '#D93238').attr('stroke-width', 5.5).attr('stroke-linecap', 'round');
    const pCore = rG.append('path').attr('d', dStr).attr('fill', 'none').attr('stroke', '#FFF1D6').attr('stroke-width', 1.6).attr('stroke-linecap', 'round').attr('opacity', 0.85);
    const tip = rG.append('circle').attr('r', 8.5).attr('fill', '#FFF5E0').attr('stroke', '#FF4D54').attr('stroke-width', 3.5);
    const len = pMain.node().getTotalLength();
    [pGlow, pMain, pCore].forEach(p => p.attr('stroke-dasharray', len).attr('stroke-dashoffset', len));
    const st = t0 + 0.35 + (routeList.length > 1 ? ri * (rdTotal * 0.20) : 0);
    const durR = routeList.length > 1 ? rdTotal * 0.72 : rdTotal;
    const prog = { v: 0 };
    tl.set(rG.node(), { opacity: 1 }, st);
    tl.to([pGlow.node(), pMain.node(), pCore.node()], { strokeDashoffset: 0, duration: durR, ease: 'power2.inOut' }, st);
    tl.to(prog, { v: 1, duration: durR, ease: 'power2.inOut', onUpdate: () => {
      const pt = pMain.node().getPointAtLength(prog.v * len);
      tip.attr('cx', pt.x).attr('cy', pt.y);
    } }, st);
  });

  // Etiquetas de ciudad sin colisiones
  (cut.cities || []).forEach((ct, ci) => {
    const [x, y] = proj(ct.ll);
    const g = svg.append('g').attr('opacity', 0);
    g.append('circle').attr('cx', x).attr('cy', y).attr('r', ct.hit ? 9.5 : 7.5).attr('fill', ct.hit ? '#FF4D54' : '#D93238').attr('stroke', '#F2ECE1').attr('stroke-width', 2.4);
    const tw = Math.max(120, ct.name.length * 16 + 34);
    const ox = ct.ox !== undefined ? ct.ox : 24, oy = ct.oy !== undefined ? ct.oy : -36;
    const bx = ox < 0 ? x + ox - tw : x + ox, by = y + oy;
    g.append('line').attr('x1', x).attr('y1', y).attr('x2', ox < 0 ? bx + tw : bx).attr('y2', by + 20).attr('stroke', '#E5B95C').attr('stroke-width', 1.6);
    g.append('rect').attr('x', bx).attr('y', by).attr('width', tw).attr('height', 40).attr('rx', 4).attr('fill', 'rgba(8,11,15,0.93)').attr('stroke', ct.hit ? 'rgba(255,95,95,0.85)' : 'rgba(229,185,92,0.75)').attr('stroke-width', 1.5);
    g.append('text').attr('x', bx + 17).attr('y', by + 27).attr('fill', '#F2ECE1').attr('font-family', 'Courier Prime').attr('font-size', '23px').attr('font-weight', '700').text(ct.name);
    const delay = ct.delay !== undefined ? ct.delay : Math.min(d - 0.9, 0.25 + ci * 0.55);
    tl.to(g.node(), { opacity: 1, duration: 0.4 }, t0 + delay);
  });

  if (cut.topBanner) sc.appendChild(el('div', 'top-mono', cut.topBanner));
  if (cut.botBanner) sc.appendChild(el('div', 'cap-mono', cut.botBanner));
  tl.fromTo(pl,
    { rotateX: 28, rotateZ: -3, scale: 1.03, x: -50, y: 24 },
    { rotateX: 16, rotateZ: 2, scale: 1.15, x: 46, y: -34, duration: d, ease: 'power1.inOut' }, t0);
}

// 2. MESA DE LUZ 3D (con soporte para marcos verticales, panoramicas, paneo y pills)
function buildDesk3D(sc, cut, t0, d) {
  sc.classList.add('bg-obsidian');
  const s3d = el('div', 'stage-3d');
  const dp = el('div', 'desk-plane');
  cut.docs.forEach((doc, di) => {
    const pf = el('div', 'plate-folio');
    pf.style.cssText = `left:${doc.x}px;top:${doc.y}px;width:${doc.w}px;height:${doc.h}px;transform:rotate(${doc.rot||0}deg) translateZ(${di*24}px);`;
    const im = el('img');
    im.src = `assets/clean/${doc.img}`;
    if (doc.dark) im.style.filter = 'sepia(0.28) contrast(1.16) brightness(0.84)';
    if (doc.pos) im.style.objectPosition = doc.pos;
    pf.appendChild(im);
    dp.appendChild(pf);
    tl.from(pf, { opacity: 0, y: 40, scale: 0.96, duration: 0.65, ease: 'power2.out' }, t0 + di * 0.28);
    if (doc.panX) {
      tl.fromTo(im, { scale: 1.24, xPercent: doc.panX[0] }, { scale: 1.24, xPercent: doc.panX[1], duration: d, ease: 'none' }, t0);
    } else {
      tl.fromTo(im, { scale: 1.01 }, { scale: 1.07, duration: d, ease: 'none' }, t0);
    }
  });
  s3d.appendChild(dp);
  s3d.appendChild(el('div', 'desk-spot'));
  sc.appendChild(s3d);

  if (cut.topBanner) sc.appendChild(el('div', 'top-mono', cut.topBanner));
  if (cut.pills) {
    const row = el('div', 'pill-row');
    cut.pills.forEach((lbl, pi) => {
      const p = el('div', 'clin-pill', lbl);
      row.appendChild(p);
      const frac = 0.50 + pi * 0.12;
      tl.to(p, { opacity: 1, y: -4, duration: 0.45, ease: 'power2.out' }, t0 + Math.min(d - 0.8, d * frac));
    });
    sc.appendChild(row);
  }
  if (cut.strata) {
    const box = el('div', 'strata-bar');
    const layers = [
      ['CUBIERTA DE TIERRA', '#4A3C2B', 0.22],
      ['CAPA DE CUERPOS', '#7A2024', 0.34],
      ['CUBIERTA DE TIERRA', '#4A3C2B', 0.46],
      ['CAPA DE CUERPOS', '#5E181B', 0.58],
    ];
    layers.forEach(([txt, col, fr]) => {
      const r = el('div', 'strata-row', txt);
      r.style.background = col; r.style.opacity = '0';
      box.appendChild(r);
      tl.to(r, { opacity: 1, duration: 0.42, ease: 'power2.out' }, t0 + Math.min(d - 0.9, d * fr));
    });
    sc.appendChild(box);
    tl.from(box, { opacity: 0, y: 18, duration: 0.45 }, t0 + d * 0.18);
  }
  if (cut.botBanner) sc.appendChild(el('div', 'cap-mono', cut.botBanner));
  addDust(sc, t0, d, 18);
  tl.fromTo(dp,
    { rotateX: 14, rotateY: -2.5, rotateZ: 0.8, scale: 0.98, x: 20, y: 10 },
    { rotateX: 6, rotateY: 2.0, rotateZ: -0.6, scale: 1.03, x: -20, y: -10, duration: d, ease: 'power1.inOut' }, t0);
}

// 3. GALERAS EN SILUETA 3D
function buildFleet3D(sc, cut, t0, d) {
  sc.classList.add('bg-obsidian');
  sc.appendChild(el('div', 'top-mono', cut.header || 'DOCE GALERAS GENOVESAS'));
  const wrap = el('div', 'wrap-3d');
  const card = el('div', 'card-3d');
  const svgEl = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svgEl.setAttribute('viewBox', '0 0 1560 660');
  svgEl.setAttribute('width', '1560'); svgEl.setAttribute('height', '660');
  card.appendChild(svgEl); wrap.appendChild(card); sc.appendChild(wrap);
  sc.appendChild(el('div', 'cap-mono', cut.label || ''));
  const svg = d3.select(svgEl);
  svg.append('rect').attr('width', 1560).attr('height', 660).attr('fill', 'rgba(10,16,24,0.86)').attr('stroke', 'rgba(200,155,60,0.28)').attr('stroke-width', 2).attr('rx', 10);
  // Mar y ondas suaves
  for (let wy = 490; wy < 620; wy += 28) {
    const p = svg.append('path').attr('d', `M 0 ${wy} Q 390 ${wy-14} 780 ${wy} T 1560 ${wy}`).attr('fill', 'none').attr('stroke', '#3C5E78').attr('stroke-width', 2.2).attr('stroke-opacity', 0.35);
    tl.fromTo(p.node(), { x: -22 }, { x: 22, duration: d, ease: 'none' }, t0);
  }
  const nShips = cut.count || 12;
  const cols = cut.still ? 4 : 6;
  for (let i = 0; i < nShips; i++) {
    const row = Math.floor(i / cols), col = i % cols;
    const x = 180 + col * (1200 / (cols - 0.6)) + (row % 2) * 32;
    const y = 320 + row * 120;
    const g = svg.append('g').attr('transform', `translate(${x},${y})`).attr('opacity', 0);
    g.append('path').attr('d', 'M -64 10 L 64 10 L 44 36 L -44 36 Z').attr('fill', '#221C16').attr('stroke', '#C8B088').attr('stroke-width', 1.8);
    g.append('line').attr('x1', 0).attr('y1', 10).attr('x2', 0).attr('y2', -62).attr('stroke', '#C8B088').attr('stroke-width', 2.5);
    g.append('path').attr('d', 'M -2 -58 Q 38 -36 28 -4 Q 4 -10 -2 -10 Z').attr('fill', cut.still ? '#3A322A' : '#E5B95C').attr('opacity', cut.still ? 0.72 : 0.85);
    if (!cut.still) g.append('circle').attr('cx', 0).attr('cy', 22).attr('r', 4.5).attr('fill', '#D93238');
    tl.to(g.node(), { opacity: 1, x: x + (cut.still ? 0 : 75), duration: cut.still ? 0.8 : d, ease: cut.still ? 'power2.out' : 'none' }, t0 + i * 0.08);
  }
  addDust(sc, t0, d, 20, 'rgba(200,155,60,0.34)');
  tl.fromTo(card, { rotateX: 10, scale: 0.96 }, { rotateX: 3, scale: 1.04, duration: d, ease: 'power1.inOut' }, t0);
}

// 4. NUEVO ACTO 2: CONTAGIO EN AMARRAS -> MUELLE DE MESINA (dock3d)
function buildDock3D(sc, cut, t0, d) {
  sc.classList.add('bg-obsidian');
  sc.appendChild(el('div', 'top-mono', cut.header || 'VECTOR DE CONTAGIO · MESINA, 1347'));
  const wrap = el('div', 'wrap-3d');
  const card = el('div', 'card-3d');
  const svgEl = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svgEl.setAttribute('viewBox', '0 0 1520 620'); svgEl.setAttribute('width', '1520'); svgEl.setAttribute('height', '620');
  card.appendChild(svgEl); wrap.appendChild(card); sc.appendChild(wrap);
  sc.appendChild(el('div', 'cap-mono', cut.label || ''));
  const svg = d3.select(svgEl);
  svg.append('rect').attr('width', 1520).attr('height', 620).attr('fill', 'rgba(11,13,18,0.92)').attr('stroke', 'rgba(200,155,60,0.34)').attr('stroke-width', 2).attr('rx', 10);

  // Casco de galera a la izquierda
  svg.append('path').attr('d', 'M 110 260 L 500 260 L 440 390 L 145 390 Z').attr('fill', '#251C14').attr('stroke', '#C8B088').attr('stroke-width', 2.4);
  svg.append('line').attr('x1', 300).attr('y1', 260).attr('x2', 300).attr('y2', 110).attr('stroke', '#C8B088').attr('stroke-width', 4);
  svg.append('path').attr('d', 'M 300 120 Q 410 175 385 245 Q 325 235 300 235 Z').attr('fill', 'rgba(229,185,92,0.22)').attr('stroke', '#E5B95C').attr('stroke-width', 1.6);
  // Muelle de piedra a la derecha
  svg.append('rect').attr('x', 1020).attr('y', 290).attr('width', 390).attr('height', 165).attr('fill', '#2D261F').attr('stroke', '#C8B088').attr('stroke-width', 2.2);
  // Agua
  svg.append('rect').attr('x', 20).attr('y', 390).attr('width', 1480).attr('height', 210).attr('fill', 'rgba(22,42,60,0.48)');
  // Amarras / cabos curvos
  const rope1 = svg.append('path').attr('d', 'M 470 290 Q 745 355 1020 315').attr('fill', 'none').attr('stroke', '#B89B6A').attr('stroke-width', 4);
  const rope2 = svg.append('path').attr('d', 'M 455 322 Q 735 392 1020 342').attr('fill', 'none').attr('stroke', '#8E734B').attr('stroke-width', 3);
  const redFlow = svg.append('path').attr('d', 'M 470 290 Q 745 355 1020 315').attr('fill', 'none').attr('stroke', '#FF4D54').attr('stroke-width', 7).attr('stroke-linecap', 'round');
  const len = redFlow.node().getTotalLength();
  redFlow.attr('stroke-dasharray', len).attr('stroke-dashoffset', len);
  tl.to(redFlow.node(), { strokeDashoffset: 0, duration: d * 0.62, ease: 'power1.inOut' }, t0 + 0.55);

  // Nodos viajando por la amarra (pulgas / ratas simbolizadas)
  for (let i = 0; i < 6; i++) {
    const dot = svg.append('circle').attr('r', 8).attr('fill', '#FF686E').attr('opacity', 0);
    const pr = { v: 0 };
    const st = t0 + 0.65 + i * 0.42;
    tl.set(dot.node(), { opacity: 1 }, st);
    tl.to(pr, { v: 1, duration: 2.0, ease: 'none', onUpdate: () => {
      const pt = rope1.node().getPointAtLength(pr.v * len);
      dot.attr('cx', pt.x).attr('cy', pt.y);
    } }, st);
    tl.to(dot.node(), { opacity: 0, duration: 0.2 }, st + 2.0);
  }

  // Etiquetas de 3 etapas
  const stages = [[305, 480, '01 · BODEGAS', '#E5B95C'], [745, 480, '02 · AMARRAS', '#FF686E'], [1215, 480, '03 · MUELLE', '#FF4D54']];
  stages.forEach(([sx, sy, txt, col], si) => {
    const tg = svg.append('g').attr('opacity', 0);
    tg.append('rect').attr('x', sx - 140).attr('y', sy - 28).attr('width', 280).attr('height', 52).attr('rx', 6).attr('fill', 'rgba(8,7,6,0.92)').attr('stroke', col).attr('stroke-width', 1.8);
    tg.append('text').attr('x', sx).attr('y', sy + 6).attr('text-anchor', 'middle').attr('fill', col).attr('font-family', 'Courier Prime').attr('font-size', '21px').attr('font-weight', '700').text(txt);
    tl.to(tg.node(), { opacity: 1, duration: 0.42 }, t0 + 0.2 + si * (d * 0.24));
  });
  tl.fromTo(card, { rotateX: 9, scale: 0.96 }, { rotateX: 3, scale: 1.03, duration: d, ease: 'power1.inOut' }, t0);
}

// 5. NUEVO ACTO 2: TRES ROSTROS CLINICOS (triage3d)
function buildTriage3D(sc, cut, t0, d) {
  sc.classList.add('bg-obsidian');
  sc.appendChild(el('div', 'top-mono', cut.header || 'TRES ROSTROS DE LA ENFERMEDAD'));
  const wrap = el('div', 'wrap-3d');
  const grid = el('div', 'triage-grid');
  const cards = [
    { k: 'I', title: 'BUBÓNICA', meta: 'PULGA → GANGLIOS', stat: '> 50%', sub: 'MENOS DE 1 SEMANA', desc: 'Inflamaciones negras en cuello, axilas e ingles.' },
    { k: 'II', title: 'NEUMÓNICA', meta: 'TOS → PULMONES', stat: '48 H', sub: 'CONTAGIO POR AIRE', desc: 'Sin ratas ni pulgas. Mortalidad casi total.' },
    { k: 'III', title: 'SEPTICÉMICA', meta: 'TORRENTE SANGUÍNEO', stat: 'FULMINANTE', sub: 'SIN SÍNTOMAS PREVIOS', desc: 'Invasión directa y colapso circulatorio.' },
  ];
  cards.forEach((c, idx) => {
    const isAct = cut.focus === undefined || cut.focus === idx;
    const isHi = cut.focus === idx;
    const cd = el('div', 'triage-card' + (isHi ? ' active' : ''));
    cd.style.opacity = isAct ? '1' : '0.32';
    const statSize = c.stat.length > 6 ? '54px' : '78px';
    cd.innerHTML = `
      <div>
        <div style="font-family:'Courier Prime',monospace;font-size:20px;letter-spacing:5px;color:${isHi?'#FF5E65':'#E5B95C'}">FORMA ${c.k}</div>
        <div style="font-size:44px;font-weight:700;margin-top:12px;color:#F2ECE1">${c.title}</div>
        <div style="font-family:'Courier Prime',monospace;font-size:18px;letter-spacing:3px;color:#C8B088;margin-top:12px">${c.meta}</div>
        <div style="height:2px;width:80px;background:${isHi?'#D93238':'rgba(229,185,92,0.45)'};margin:24px 0"></div>
        <div style="font-size:24px;line-height:1.45;color:#DFD6C5">${c.desc}</div>
      </div>
      <div style="margin-top:34px">
        <div style="font-family:'Libre Baskerville',serif;font-size:${statSize};font-weight:700;color:${isHi?'#D93238':'#E5B95C'};line-height:1">${c.stat}</div>
        <div style="font-family:'Courier Prime',monospace;font-size:18px;letter-spacing:3px;color:#C8B088;margin-top:10px">${c.sub}</div>
      </div>`;
    grid.appendChild(cd);
    tl.from(cd, { y: 34, opacity: 0, duration: 0.55, ease: 'power2.out' }, t0 + 0.1 + idx * 0.16);
    if (isHi) {
      tl.fromTo(cd, { scale: 0.98 }, { scale: 1.03, duration: d, ease: 'power1.inOut' }, t0);
    }
  });
  wrap.appendChild(grid); sc.appendChild(wrap);
  if (cut.label) sc.appendChild(el('div', 'cap-mono', cut.label));
  addDust(sc, t0, d, 18, cut.focus !== undefined ? 'rgba(217,50,56,0.38)' : 'rgba(229,185,92,0.32)');
}

// 6. MICROSCOPIO YERSINIA PESTIS (margen inferior amplio)
function buildScope(sc, cut, t0, d) {
  sc.style.background = '#050403';
  const layer = el('div'); layer.style.cssText = 'position:absolute;inset:0;background:radial-gradient(circle at 50% 50%, #3A0E12 0%, #140507 52%, #050403 100%);';
  const svgEl = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svgEl.setAttribute('viewBox', '0 0 1920 1080'); svgEl.setAttribute('width', '1920'); svgEl.setAttribute('height', '1080');
  layer.appendChild(svgEl); sc.appendChild(layer);
  sc.appendChild(el('div', 'scope-mask'));
  sc.appendChild(el('div', 'scope-ring'));
  const capS = el('div', 'cap-mono', cut.label || 'YERSINIA PESTIS · INVASIÓN SANGUÍNEA');
  capS.style.bottom = '34px'; sc.appendChild(capS);
  const svg = d3.select(svgEl);
  const rng = makeRng(Math.floor(t0 * 100) + 77);
  for (let i = 0; i < 38; i++) {
    const x = 580 + rng() * 760, y = 160 + rng() * 760, r = 18 + rng() * 26;
    const rb = svg.append('circle').attr('cx', x).attr('cy', y).attr('r', r).attr('fill', 'rgba(130,22,28,0.45)').attr('stroke', 'rgba(220,90,95,0.28)').attr('stroke-width', 2);
    tl.to(rb.node(), { x: (rng()-0.5)*70, y: (rng()-0.5)*50, duration: d, ease: 'none' }, t0);
  }
  for (let i = 0; i < 18; i++) {
    const x = 640 + rng() * 640, y = 210 + rng() * 660, ang = rng() * 360;
    const bac = svg.append('g').attr('transform', `translate(${x},${y}) rotate(${ang})`).attr('opacity', 0);
    bac.append('rect').attr('x', -18).attr('y', -5).attr('width', 36).attr('height', 10).attr('rx', 5).attr('fill', '#E5B95C').attr('stroke', '#FFF1D6').attr('stroke-width', 1.1);
    tl.to(bac.node(), { opacity: 0.92, duration: 0.5 }, t0 + 0.15 + i * 0.14);
    tl.to(bac.node(), { x: (rng()-0.5)*90, y: (rng()-0.5)*70, duration: d, ease: 'none' }, t0);
  }
}

// 7. NUEVO ACTO 2: CAMARA DE CLEMENTE VI ENTRE DOS HOGUERAS (hearth3d)
function buildHearth3D(sc, cut, t0, d) {
  sc.classList.add('bg-obsidian');
  sc.appendChild(el('div', 'top-mono', cut.header || 'AVIÑÓN · SEDE DEL PAPADO, 1348'));
  const fL = el('div');
  fL.style.cssText = 'position:absolute;left:-10%;top:12%;width:58%;height:88%;background:radial-gradient(circle at 38% 68%, rgba(255,140,42,0.58) 0%, rgba(180,50,18,0.28) 38%, rgba(0,0,0,0) 70%);pointer-events:none;';
  const fR = el('div');
  fR.style.cssText = 'position:absolute;right:-10%;top:12%;width:58%;height:88%;background:radial-gradient(circle at 62% 68%, rgba(255,140,42,0.58) 0%, rgba(180,50,18,0.28) 38%, rgba(0,0,0,0) 70%);pointer-events:none;';
  sc.appendChild(fL); sc.appendChild(fR);
  // Flicker suave y organico
  const cycles = Math.max(2, Math.floor(d / 0.85));
  for (let i = 0; i < cycles; i++) {
    tl.to(fL, { opacity: 0.72 + (i % 2) * 0.28, scale: 0.96 + (i % 3) * 0.04, duration: 0.82, ease: 'sine.inOut' }, t0 + i * 0.82);
    tl.to(fR, { opacity: 0.95 - (i % 2) * 0.24, scale: 1.03 - (i % 3) * 0.03, duration: 0.82, ease: 'sine.inOut' }, t0 + i * 0.82);
  }
  const wrap = el('div', 'wrap-3d');
  const box = el('div', 'k3d-box');
  box.innerHTML = `
    <div style="border:2px solid rgba(229,185,92,0.55);padding:56px 96px;background:rgba(10,7,5,0.82);box-shadow:0 40px 100px rgba(0,0,0,0.92)">
      <div style="font-family:'Courier Prime',monospace;font-size:22px;letter-spacing:6px;color:#E5B95C">PAPA CLEMENTE VI</div>
      <div style="font-size:66px;font-weight:700;color:#F2ECE1;margin:18px 0 12px;line-height:1.15">ENTRE DOS HOGUERAS</div>
      <div style="width:200px;height:2px;background:#FF8A38;margin:18px auto"></div>
      <div style="font-family:'Courier Prime',monospace;font-size:21px;letter-spacing:4px;color:#D8C9AE">ENCENDIDAS DÍA Y NOCHE</div>
    </div>`;
  wrap.appendChild(box); sc.appendChild(wrap);
  addDust(sc, t0, d, 34, 'rgba(255,165,70,0.55)');
  sc.appendChild(el('div', 'cap-mono', cut.label || 'AISLAMIENTO Y CALOR PARA PURIFICAR EL AIRE'));
  tl.fromTo(box, { opacity: 0, scale: 0.93, rotateX: 8 }, { opacity: 1, scale: 1.02, rotateX: 0, duration: d, ease: 'power1.out' }, t0);
}

// 8. LINEA DE TIEMPO 3D (ultimo hito garantizado >= 1.8s visible)
function buildTimeline3D(sc, cut, t0, d) {
  sc.classList.add('bg-obsidian');
  sc.appendChild(el('div', 'top-mono', cut.header || 'CRONOLOGÍA DE LA TORMENTA'));
  const wrap = el('div', 'wrap-3d');
  const box = el('div', 'card-3d');
  box.style.cssText = 'width:1540px;height:400px;position:relative;';
  const axis = el('div'); axis.style.cssText = 'position:absolute;left:80px;right:80px;top:200px;height:3px;background:linear-gradient(90deg, rgba(229,185,92,0.18), #E5B95C, rgba(217,50,56,0.92));transform-origin:left center;';
  box.appendChild(axis);
  const items = cut.items || [];
  const lastFrac = Math.min(0.56, Math.max(0.42, (d - 2.1) / d));
  items.forEach(([yr, lbl], idx) => {
    const frac = items.length > 1 ? idx / (items.length - 1) : 0.5;
    const x = 110 + frac * 1320;
    const nd = el('div'); nd.style.cssText = `position:absolute;left:${x}px;top:186px;width:30px;height:30px;margin-left:-15px;border-radius:50%;background:#D93238;border:3px solid #F2ECE1;`;
    const yt = el('div', '', yr); yt.style.cssText = `position:absolute;left:${x-120}px;top:114px;width:240px;text-align:center;font-family:'Libre Baskerville',serif;font-size:46px;font-weight:700;color:#F2ECE1;`;
    const lb = el('div', '', lbl); lb.style.cssText = `position:absolute;left:${x-140}px;top:236px;width:280px;text-align:center;font-family:'Courier Prime',monospace;font-size:21px;letter-spacing:4px;color:#E5B95C;`;
    box.appendChild(nd); box.appendChild(yt); box.appendChild(lb);
    const delay = 0.25 + frac * (d * lastFrac);
    tl.from([nd, yt, lb], { opacity: 0, y: 18, duration: 0.42, ease: 'power2.out' }, t0 + delay);
  });
  wrap.appendChild(box); sc.appendChild(wrap);
  addDust(sc, t0, d, 16);
  tl.from(axis, { scaleX: 0, duration: d * lastFrac + 0.35, ease: 'power2.inOut' }, t0 + 0.15);
  tl.fromTo(box, { rotateX: 11, scale: 0.96 }, { rotateX: 4, scale: 1.03, duration: d, ease: 'power1.inOut' }, t0);
}

// 9. NUEVO ACTO 2: CAIDA DEMOGRAFICA DE EUROPA 1347-1353 (mortality_eu3d)
function buildMortalityEU3D(sc, cut, t0, d) {
  sc.classList.add('bg-obsidian');
  sc.appendChild(el('div', 'top-mono', 'POBLACIÓN EUROPEA · 1347 – 1353'));
  const wrap = el('div', 'wrap-3d');
  const card = el('div', 'card-3d');
  const svgEl = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svgEl.setAttribute('viewBox', '0 0 1440 620'); svgEl.setAttribute('width', '1440'); svgEl.setAttribute('height', '620');
  card.appendChild(svgEl); wrap.appendChild(card); sc.appendChild(wrap);
  sc.appendChild(el('div', 'cap-mono', 'ENTRE UN TERCIO Y LA MITAD DE LA POBLACIÓN DESAPARECIÓ'));

  const svg = d3.select(svgEl);
  svg.append('rect').attr('width', 1440).attr('height', 620).attr('fill', 'rgba(11,10,9,0.92)').attr('stroke', 'rgba(200,155,60,0.34)').attr('stroke-width', 2).attr('rx', 10);
  const xS = d3.scaleLinear().domain([1347, 1353]).range([130, 1290]);
  const yS = d3.scaleLinear().domain([30, 110]).range([510, 90]);
  [100, 80, 67, 50].forEach(val => {
    svg.append('line').attr('x1', 130).attr('x2', 1290).attr('y1', yS(val)).attr('y2', yS(val)).attr('stroke', val===50||val===67 ? '#D93238' : '#E5B95C').attr('stroke-opacity', val===50||val===67 ? 0.35 : 0.14).attr('stroke-dasharray', '6 8');
    svg.append('text').attr('x', 112).attr('y', yS(val) + 6).attr('text-anchor', 'end').attr('fill', '#C8B088').attr('font-family', 'Courier Prime').attr('font-size', '20px').text(`${val}%`);
  });
  for (let yr = 1347; yr <= 1353; yr++) {
    svg.append('text').attr('x', xS(yr)).attr('y', 558).attr('text-anchor', 'middle').attr('fill', '#E5B95C').attr('font-family', 'Courier Prime').attr('font-size', '22px').text(yr);
  }
  const hiPts = [[1347,100],[1348,88],[1349,78],[1350,72],[1351,69],[1352,67.5],[1353,67]];
  const loPts = [[1347,100],[1348,80],[1349,64],[1350,56],[1351,52],[1352,50.5],[1353,50]];
  const areaGen = d3.area().x(p => xS(p[0])).y0((_, i) => yS(loPts[i][1])).y1(p => yS(p[1])).curve(d3.curveMonotoneX);
  const band = svg.append('path').datum(hiPts).attr('d', areaGen).attr('fill', 'rgba(217,50,56,0.28)').attr('opacity', 0);
  const lineGen = d3.line().x(p => xS(p[0])).y(p => yS(p[1])).curve(d3.curveMonotoneX);
  const pHi = svg.append('path').datum(hiPts).attr('d', lineGen).attr('fill', 'none').attr('stroke', '#E5B95C').attr('stroke-width', 4);
  const pLo = svg.append('path').datum(loPts).attr('d', lineGen).attr('fill', 'none').attr('stroke', '#D93238').attr('stroke-width', 5);
  [pHi, pLo].forEach(p => {
    const l = p.node().getTotalLength();
    p.attr('stroke-dasharray', l).attr('stroke-dashoffset', l);
    tl.to(p.node(), { strokeDashoffset: 0, duration: d * 0.56, ease: 'power2.inOut' }, t0 + 0.35);
  });
  tl.to(band.node(), { opacity: 1, duration: 0.7 }, t0 + d * 0.44);
  const lbl = svg.append('g').attr('opacity', 0);
  lbl.append('rect').attr('x', 820).attr('y', 112).attr('width', 450).attr('height', 76).attr('rx', 6).attr('fill', 'rgba(184,41,47,0.24)').attr('stroke', '#D93238').attr('stroke-width', 2);
  lbl.append('text').attr('x', 1045).attr('y', 146).attr('text-anchor', 'middle').attr('fill', '#FF8288').attr('font-family', 'Courier Prime').attr('font-size', '21px').attr('font-weight', '700').text('PÉRDIDA ESTIMADA');
  lbl.append('text').attr('x', 1045).attr('y', 176).attr('text-anchor', 'middle').attr('fill', '#F2ECE1').attr('font-family', 'Libre Baskerville').attr('font-size', '24px').attr('font-weight', '700').text('33% – 50% DE EUROPA');
  tl.to(lbl.node(), { opacity: 1, duration: 0.55 }, t0 + d * 0.52);
  tl.fromTo(card, { rotateX: 9, scale: 0.96 }, { rotateX: 3, scale: 1.03, duration: d, ease: 'power1.inOut' }, t0);
}

// 10. CONTADOR NUMERICO
function buildCounter3D(sc, cut, t0, d) {
  sc.classList.add('bg-obsidian');
  const wrap = el('div', 'wrap-3d');
  const box = el('div', 'k3d-box');
  const num = el('div', 'pure-mega', String(cut.from || 0));
  if (cut.color) num.style.color = cut.color;
  const sub = el('div', 'pure-mono', cut.label || '');
  box.appendChild(num); box.appendChild(sub); wrap.appendChild(box); sc.appendChild(wrap);
  addDust(sc, t0, d, 18, 'rgba(217,50,56,0.38)');
  const obj = { v: cut.from || 0 };
  tl.to(obj, { v: cut.to, duration: Math.min(2.2, d * 0.55), ease: 'power2.out', onUpdate: () => {
    num.textContent = Math.round(obj.v).toLocaleString('es-ES') + (cut.suffix || '');
  } }, t0 + 0.15);
  tl.fromTo(box, { opacity: 0, scale: 0.92 }, { opacity: 1, scale: 1.04, duration: d, ease: 'power1.out' }, t0);
}

// 11. CITA HISTORICA (quote3d)
function buildQuote3D(sc, cut, t0, d) {
  sc.classList.add(cut.light ? 'bg-parchment' : 'bg-obsidian');
  if (cut.light) sc.appendChild(el('div', 'paper-grain'));
  const wrap = el('div', 'pure-center');
  const q = el('div', 'quote-pure');
  q.style.maxWidth = '1380px';
  q.innerHTML = `
    <div style="font-size:${cut.size||'52px'};line-height:1.34;color:${cut.light?'#1A1612':'#F2ECE1'};font-style:italic">${cut.quote}</div>
    <div style="font-family:'Courier Prime',monospace;font-size:22px;letter-spacing:5px;color:${cut.light?'#8C1D22':'#E5B95C'};margin-top:34px">${cut.author || ''}</div>`;
  wrap.appendChild(q); sc.appendChild(wrap);
  addDust(sc, t0, d, 14);
  tl.from(q, { opacity: 0, y: 24, duration: 0.72, ease: 'power2.out' }, t0 + 0.12);
  tl.fromTo(q, { scale: 0.98 }, { scale: 1.02, duration: d, ease: 'none' }, t0);
}

// 12. SELLO EN PERGAMINO (stamp3d)
function buildStamp3D(sc, cut, t0, d) {
  sc.classList.add('bg-parchment');
  sc.appendChild(el('div', 'paper-grain'));
  const wrap = el('div', 'wrap-3d');
  const st = el('div', 'card-3d');
  const txt = cut.stamp || '';
  const fsz = parseInt(String(cut.size || '46').replace('px', ''), 10);
  const w = Math.min(1560, Math.max(820, txt.length * (fsz * 0.65 + 6) + 120));
  st.style.cssText = `width:${w}px;padding:42px 52px;border:5px solid #9E1C20;color:#9E1C20;font-family:'Courier Prime',monospace;font-size:${fsz}px;font-weight:700;letter-spacing:5px;text-align:center;background:rgba(245,239,224,0.88);box-shadow:0 36px 80px rgba(30,20,10,0.28);transform:rotate(-2.2deg);`;
  st.textContent = txt;
  if (cut.sub) {
    const sb = el('div', '', cut.sub);
    sb.style.cssText = 'font-size:21px;letter-spacing:5px;color:#3A2C1D;margin-top:16px;';
    st.appendChild(sb);
  }
  wrap.appendChild(st); sc.appendChild(wrap);
  tl.fromTo(st, { opacity: 0, scale: 1.28 }, { opacity: 1, scale: 1.0, duration: 0.34, ease: 'power3.out' }, t0 + 0.14);
  tl.to(st, { scale: 1.03, duration: d, ease: 'none' }, t0 + 0.48);
}

// 13. TITULAR CINETICO 3D (sin letterSpacing jitter)
function buildKinetic3D(sc, cut, t0, d) {
  sc.classList.add('bg-obsidian');
  const wrap = el('div', 'wrap-3d');
  const box = el('div', 'k3d-box');
  const rTop = el('div', 'k3d-rule');
  const txt = el('div', 'pure-title', cut.text);
  txt.style.textShadow = '0 14px 44px rgba(0,0,0,0.96)';
  if (cut.size) txt.style.fontSize = cut.size;
  if (cut.color) txt.style.color = cut.color;
  const rBot = el('div', 'k3d-rule');
  box.appendChild(rTop); box.appendChild(txt); box.appendChild(rBot);
  if (cut.sub) {
    const sb = el('div', 'pure-mono', cut.sub);
    sb.style.marginTop = '12px'; sb.style.opacity = '0';
    box.appendChild(sb);
    tl.to(sb, { opacity: 0.94, y: -4, duration: 0.55, ease: 'power2.out' }, t0 + Math.min(2.2, d * 0.34));
  }
  wrap.appendChild(box); sc.appendChild(wrap);
  addDust(sc, t0, d, 24, cut.crimson ? 'rgba(217,50,56,0.48)' : 'rgba(229,185,92,0.40)');
  tl.fromTo([rTop, rBot], { scaleX: 0, opacity: 0 }, { scaleX: 1, opacity: 0.85, duration: 0.52, ease: 'power2.out' }, t0 + 0.06);
  tl.fromTo(box, { opacity: 0, z: -100, rotateX: 12, y: 16 }, { opacity: 1, z: 0, rotateX: 0, y: 0, duration: 0.32, ease: 'power2.out' }, t0 + 0.02);
  tl.fromTo(box, { scale: 0.97 }, { scale: 1.04, duration: d, ease: 'none' }, t0);
}

// 14. CARTELA FINAL (4.0s cola sinfonica + fundido a negro)
function buildTitleCard(sc, cut, t0, d) {
  sc.style.background = '#090706';
  const img = el('img'); img.src = `assets/clean/${cut.img}`;
  img.style.cssText = 'position:absolute;inset:-6%;width:112%;height:112%;object-fit:cover;opacity:0.26;filter:sepia(0.45) contrast(1.2);';
  sc.appendChild(img);
  const scrim = el('div'); scrim.style.cssText = 'position:absolute;inset:0;background:radial-gradient(circle at center, rgba(8,7,6,0.72) 0%, rgba(8,7,6,0.44) 55%, rgba(8,7,6,0.94) 100%);';
  sc.appendChild(scrim);
  const box = el('div', 'pure-center');
  box.innerHTML = `<div class="pure-title" style="font-size:88px;letter-spacing:4px;text-align:center;text-shadow:0 8px 36px rgba(0,0,0,0.95)">${cut.title}</div><div class="pure-mono" style="margin-top:26px;text-shadow:0 4px 18px rgba(0,0,0,0.95)">${cut.sub}</div>`;
  sc.appendChild(box);
  addDust(sc, t0, d, 24);
  tl.fromTo(img, { scale: 1.0 }, { scale: 1.12, duration: d, ease: 'none' }, t0);
  tl.from(box.children, { y: 20, opacity: 0, duration: 0.65, stagger: 0.22, ease: 'power2.out' }, t0 + 0.12);
  tl.to('#root', { opacity: 0, duration: 1.1, ease: 'power1.in' }, Math.max(t0 + 0.5, t0 + d - 1.15));
}

window.CUTS.forEach((cut, idx) => {
  const sc = el('div', 'scene'); sc.id = 'c' + cut.id; stage.appendChild(sc);
  const t0 = cut.t0, t1 = cut.t1, d = Math.max(1.8, t1 - t0);
  const lightVig = cut.type === 'stamp3d' || (cut.type === 'quote3d' && cut.light);
  tl.set('#vig', { opacity: lightVig ? 0.28 : 0.85 }, t0);
  tl.set(sc, { opacity: 1 }, t0);
  if (idx < window.CUTS.length - 1) tl.to(sc, { opacity: 0, duration: 0.16 }, t1 - 0.16);

  const builders = {
    map3d: buildMap3D, desk3d: buildDesk3D, fleet3d: buildFleet3D,
    dock3d: buildDock3D, triage3d: buildTriage3D, scope: buildScope,
    hearth3d: buildHearth3D, timeline3d: buildTimeline3D,
    mortality_eu3d: buildMortalityEU3D, counter3d: buildCounter3D,
    quote3d: buildQuote3D, stamp3d: buildStamp3D,
    kinetic3d: buildKinetic3D, title_card: buildTitleCard
  };
  if (builders[cut.type]) builders[cut.type](sc, cut, t0, d);
});
tl.to('#root', { opacity: 0, duration: 0.05 }, window.TOTAL_DUR);
