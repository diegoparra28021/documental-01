window.__timelines = window.__timelines || {};
const tl = gsap.timeline({ paused: true });
window.__timelines["root"] = tl;

if (!document.getElementById('v7-3d-styles')) {
  const st = document.createElement('style');
  st.id = 'v7-3d-styles';
  st.textContent = `
    .wrap-3d { position:absolute; inset:0; perspective:1450px; overflow:hidden; display:flex; align-items:center; justify-content:center; }
    .card-3d { transform-style:preserve-3d; will-change:transform; }
    .light-sweep { position:absolute; inset:-40%; background:radial-gradient(ellipse at center, rgba(229,185,92,0.22) 0%, rgba(229,185,92,0.05) 38%, rgba(0,0,0,0) 70%); pointer-events:none; mix-blend-mode:screen; }
    .cap-mono { position:absolute; bottom:62px; left:0; right:0; text-align:center; font-family:'Courier Prime',monospace; font-size:23px; letter-spacing:6px; color:#E5B95C; text-shadow:0 4px 18px rgba(0,0,0,0.95); z-index:12; }
    .top-mono { position:absolute; top:62px; left:0; right:0; text-align:center; font-family:'Courier Prime',monospace; font-size:23px; letter-spacing:6px; color:#E5B95C; text-shadow:0 4px 18px rgba(0,0,0,0.95); z-index:12; }
    .k3d-box { display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; max-width:1480px; padding:0 90px; }
    .k3d-box .pure-title { text-align:center !important; line-height:1.16; margin:0 auto; }
    .k3d-rule { width:260px; height:2px; background:linear-gradient(90deg, rgba(229,185,92,0) 0%, #E5B95C 50%, rgba(229,185,92,0) 100%); margin:26px auto; }
  `;
  document.head.appendChild(st);
}

const stage = document.getElementById('stage');
const mergedLand = topojson.merge(window.WORLD_TOPO_50M, window.WORLD_TOPO_50M.objects.countries.geometries);
const countriesFeat = topojson.feature(window.WORLD_TOPO_50M, window.WORLD_TOPO_50M.objects.countries);
const graticuleData = d3.geoGraticule().step([3, 3])();

function el(tag, cls, html) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html !== undefined) e.innerHTML = html;
  return e;
}

function addDust(sc, t0, d, count = 26, col = 'rgba(229,185,92,0.38)') {
  const c = el('canvas'); c.width = 1920; c.height = 1080;
  c.style.cssText = 'position:absolute;inset:0;pointer-events:none;z-index:8;';
  sc.appendChild(c);
  const ctx = c.getContext('2d');
  const pts = Array.from({ length: count }, (_, i) => ({
    x: (i * 197 + 80) % 1920, y: (i * 131 + 60) % 1080,
    r: 1.4 + (i % 4) * 1.1, vx: ((i % 5) - 2) * 16, vy: -10 - (i % 4) * 8,
    a: 0.22 + (i % 5) * 0.14
  }));
  const st = { t: 0 };
  function draw(tt) {
    ctx.clearRect(0, 0, 1920, 1080);
    pts.forEach(p => {
      const px = ((p.x + p.vx * tt) % 1920 + 1920) % 1920;
      const py = ((p.y + p.vy * tt) % 1080 + 1080) % 1080;
      ctx.fillStyle = col; ctx.globalAlpha = p.a;
      ctx.beginPath(); ctx.arc(px, py, p.r, 0, Math.PI * 2); ctx.fill();
    });
    ctx.globalAlpha = 1;
  }
  draw(0);
  tl.to(st, { t: d, duration: d, ease: 'none', onUpdate: () => draw(st.t) }, t0);
}

// 1. MAPA 3D 50M (RUTAS, FLECHAS CURVAS DE CERCO Y FOCOS DE CONTAGIO EN CAMPAMENTO)
function buildMap3D(sc, cut, t0, d) {
  const W = 2800, H = 1900;
  const wrap = el('div', 'stage-3d');
  const plane = el('div', 'plane-3d');
  const canvas = el('canvas', 'map-layer'); canvas.width = W; canvas.height = H;
  const svgEl = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svgEl.setAttribute('class', 'map-layer');
  svgEl.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svgEl.setAttribute('width', W); svgEl.setAttribute('height', H);

  plane.appendChild(canvas); plane.appendChild(svgEl);
  wrap.appendChild(plane); sc.appendChild(wrap);

  const proj = d3.geoMercator().center(cut.center).scale(cut.scale).translate([W / 2, H / 2]);
  const ctx = canvas.getContext('2d');
  const pathCtx = d3.geoPath(proj, ctx);

  const oc = ctx.createRadialGradient(W/2, H/2, 80, W/2, H/2, W*0.58);
  oc.addColorStop(0, cut.night ? '#122233' : '#1B2F42');
  oc.addColorStop(1, '#060A0F');
  ctx.fillStyle = oc; ctx.fillRect(0, 0, W, H);

  ctx.beginPath(); pathCtx(graticuleData);
  ctx.strokeStyle = 'rgba(200,155,60,0.095)'; ctx.lineWidth = 1.2; ctx.stroke();
  ctx.strokeStyle = 'rgba(200,155,60,0.045)'; ctx.lineWidth = 1.0;
  for (let a = 0; a < 16; a++) {
    const ang = a * Math.PI / 8;
    ctx.beginPath(); ctx.moveTo(W/2, H/2);
    ctx.lineTo(W/2 + Math.cos(ang)*2600, H/2 + Math.sin(ang)*2600); ctx.stroke();
  }

  ctx.lineJoin = 'round';
  ctx.beginPath(); pathCtx(mergedLand);
  ctx.strokeStyle = 'rgba(74,110,138,0.16)'; ctx.lineWidth = 30; ctx.stroke();
  ctx.strokeStyle = 'rgba(94,133,163,0.24)'; ctx.lineWidth = 14; ctx.stroke();
  ctx.save(); ctx.translate(6, 10);
  ctx.beginPath(); pathCtx(mergedLand);
  ctx.fillStyle = 'rgba(4,6,8,0.68)'; ctx.fill(); ctx.restore();
  ctx.beginPath(); pathCtx(mergedLand);
  ctx.fillStyle = '#2B2219'; ctx.fill();
  ctx.strokeStyle = '#D6BE96'; ctx.lineWidth = 1.9; ctx.stroke();

  if (cut.showRelief) {
    ctx.beginPath(); pathCtx(countriesFeat);
    ctx.strokeStyle = 'rgba(200,176,136,0.16)'; ctx.lineWidth = 1.2; ctx.stroke();
    (cut.cities || []).forEach(ct => {
      const [cx, cy] = proj(ct.ll);
      for (let r = 80; r <= 440; r += 85) {
        ctx.beginPath(); ctx.ellipse(cx, cy, r * 1.48, r * 0.68, -0.15, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(229,185,92,0.16)'; ctx.lineWidth = 1.5; ctx.stroke();
      }
      if (ct.lake) {
        ctx.beginPath(); ctx.ellipse(cx, cy, 90, 35, -0.12, 0, Math.PI * 2);
        ctx.fillStyle = '#1D415A'; ctx.fill();
        ctx.strokeStyle = '#92C9EE'; ctx.lineWidth = 2.8; ctx.stroke();
      }
    });
  }

  const svg = d3.select(svgEl);
  const defs = svg.append('defs');
  const hId = 'heat-' + cut.id;
  const heat = defs.append('radialGradient').attr('id', hId);
  heat.append('stop').attr('offset', '0%').attr('stop-color', '#E03137').attr('stop-opacity', '0.68');
  heat.append('stop').attr('offset', '60%').attr('stop-color', '#9E1C20').attr('stop-opacity', '0.24');
  heat.append('stop').attr('offset', '100%').attr('stop-color', '#9E1C20').attr('stop-opacity', '0');

  const arrowId = 'arr-' + cut.id;
  defs.append('marker').attr('id', arrowId).attr('viewBox', '0 0 14 14')
    .attr('refX', 10).attr('refY', 7).attr('markerWidth', 8).attr('markerHeight', 8).attr('orient', 'auto')
    .append('path').attr('d', 'M 1 1 L 12 7 L 1 13 L 3.8 7 Z').attr('fill', '#E5B95C');

  (cut.regions || []).forEach(rg => {
    const [rx, ry] = proj(rg.ll);
    svg.append('text').attr('x', rx).attr('y', ry).attr('text-anchor', 'middle')
      .attr('fill', 'rgba(229,185,92,0.44)').attr('font-family', 'Courier Prime')
      .attr('font-size', '28px').attr('letter-spacing', '8px').text(rg.name);
  });

  if (cut.siegeTarget) {
    const [tx, ty] = proj(cut.siegeTarget);
    const ring = svg.append('circle').attr('cx', tx).attr('cy', ty).attr('r', 225)
      .attr('fill', 'none').attr('stroke', '#E03137').attr('stroke-width', 5).attr('stroke-dasharray', '18 14').attr('opacity', 0);
    tl.to(ring.node(), { opacity: 0.92, attr: { r: 92 }, duration: Math.min(2.4, d * 0.62), ease: 'power2.out' }, t0 + 0.16);
    [-2.55, -2.02, -1.52, -1.02, -0.52].forEach((ang, i) => {
      const sx = tx + Math.cos(ang) * 395, sy = ty + Math.sin(ang) * 395;
      const ex = tx + Math.cos(ang) * 118, ey = ty + Math.sin(ang) * 118;
      const mx = (sx + ex) / 2 + Math.cos(ang + 1.57) * 48;
      const my = (sy + ey) / 2 + Math.sin(ang + 1.57) * 48;
      const p = svg.append('path').attr('d', `M ${sx} ${sy} Q ${mx} ${my} ${ex} ${ey}`)
        .attr('fill', 'none').attr('stroke', '#E5B95C').attr('stroke-width', 5.2).attr('stroke-linecap', 'round')
        .attr('marker-end', `url(#${arrowId})`).attr('opacity', 0);
      const len = p.node().getTotalLength();
      p.attr('stroke-dasharray', len).attr('stroke-dashoffset', len);
      tl.set(p.node(), { opacity: 0.95 }, t0 + 0.22 + i * 0.18);
      tl.to(p.node(), { strokeDashoffset: 0, duration: 1.05, ease: 'power2.out' }, t0 + 0.22 + i * 0.18);
    });
  }

  // Focos tacticos de contagio en el campamento sitiador (reemplaza ovalos de camp_collapse3d)
  if (cut.campOutbreak) {
    const spots = [
      [33.65, 45.55], [34.55, 45.92], [35.85, 45.38], [33.95, 46.48], [35.48, 46.55], [32.95, 45.32]
    ];
    spots.forEach((ll, idx) => {
      const [sx, sy] = proj(ll);
      const st = t0 + 0.2 + idx * (d * 0.11);
      const bloom = svg.append('circle').attr('cx', sx).attr('cy', sy).attr('r', 16).attr('fill', `url(#${hId})`).attr('opacity', 0);
      const wave = svg.append('circle').attr('cx', sx).attr('cy', sy).attr('r', 12)
        .attr('fill', 'none').attr('stroke', '#FF5258').attr('stroke-width', 3.5).attr('opacity', 0);
      const dot = svg.append('circle').attr('cx', sx).attr('cy', sy).attr('r', 7)
        .attr('fill', '#FF5258').attr('stroke', '#FFF1D6').attr('stroke-width', 2).attr('opacity', 0);
      tl.to(dot.node(), { opacity: 1, duration: 0.25 }, st);
      tl.to(bloom.node(), { attr: { r: 112 }, opacity: 0.92, duration: 1.8, ease: 'power2.out' }, st);
      tl.fromTo(wave.node(), { attr: { r: 14 }, opacity: 0.9 }, { attr: { r: 105 }, opacity: 0, duration: 1.9, ease: 'power1.out' }, st);
    });
  }

  const lineGen = d3.line().x(p => proj(p)[0]).y(p => proj(p)[1]).curve(d3.curveCatmullRom.alpha(0.5));
  (cut.routes || []).forEach((r, ri) => {
    const dStr = lineGen(r.pts), col = r.col || '#D93238';
    const rg = svg.append('g').attr('opacity', 0);
    const pGlow = rg.append('path').attr('d', dStr).attr('fill', 'none').attr('stroke', col).attr('stroke-width', 20).attr('stroke-linecap', 'round').attr('opacity', 0.28);
    const pMain = rg.append('path').attr('d', dStr).attr('fill', 'none').attr('stroke', col).attr('stroke-width', 5.8).attr('stroke-linecap', 'round');
    const pCore = rg.append('path').attr('d', dStr).attr('fill', 'none').attr('stroke', '#FFF1D6').attr('stroke-width', 1.8).attr('stroke-linecap', 'round').attr('opacity', 0.85);
    const tip = rg.append('circle').attr('r', 9).attr('fill', '#FFF5E0').attr('stroke', '#FF4D54').attr('stroke-width', 3.5);
    const len = pMain.node().getTotalLength();
    [pGlow, pMain, pCore].forEach(p => p.attr('stroke-dasharray', len).attr('stroke-dashoffset', len));

    const st = t0 + 0.16 + ri * 0.24;
    const rd = Math.max(1.2, Math.min(d * (cut.routeRatio || 0.56), d - 1.0));
    const prog = { v: 0 };
    tl.set(rg.node(), { opacity: 1 }, st);
    tl.to(prog, { v: 1, duration: rd, ease: 'power2.inOut', onUpdate: () => {
      const off = len * (1 - prog.v);
      pGlow.attr('stroke-dashoffset', off); pMain.attr('stroke-dashoffset', off); pCore.attr('stroke-dashoffset', off);
      const pt = pMain.node().getPointAtLength(prog.v * len);
      tip.attr('cx', pt.x).attr('cy', pt.y);
    }}, st);
  });

  (cut.cities || []).forEach((ct, ci) => {
    const [x, y] = proj(ct.ll);
    const cg = svg.append('g').attr('opacity', 0);
    if (ct.hit !== false) {
      const hm = svg.append('circle').attr('cx', x).attr('cy', y).attr('r', 12).attr('fill', `url(#${hId})`).attr('opacity', 0);
      tl.to(hm.node(), { attr: { r: 145 }, opacity: 0.92, duration: 1.5, ease: 'power2.out' }, t0 + 0.16 + ci * (d * 0.12));
    }
    cg.append('circle').attr('cx', x).attr('cy', y).attr('r', 8.5).attr('fill', ct.hit === false ? '#E5B95C' : '#D93238').attr('stroke', '#F2ECE1').attr('stroke-width', 2.4);
    const tw = Math.max(120, ct.name.length * 16 + 34);
    const ox = ct.ox ?? 26, oy = ct.oy ?? -36;
    const bx = ox < 0 ? x + ox - tw : x + ox, by = y + oy;
    cg.append('line').attr('x1', x).attr('y1', y).attr('x2', ox < 0 ? bx + tw : bx).attr('y2', by + 20).attr('stroke', '#E5B95C').attr('stroke-width', 1.6);
    cg.append('rect').attr('x', bx).attr('y', by).attr('width', tw).attr('height', 40).attr('rx', 4).attr('fill', 'rgba(8,11,15,0.92)').attr('stroke', 'rgba(229,185,92,0.82)').attr('stroke-width', 1.6);
    cg.append('text').attr('x', bx + 17).attr('y', by + 27).attr('fill', '#F2ECE1').attr('font-family', 'Courier Prime').attr('font-size', '24px').attr('font-weight', '700').text(ct.name);
    tl.to(cg.node(), { opacity: 1, duration: 0.28 }, t0 + 0.14 + ci * (d * 0.12));
  });

  if (cut.topBanner) sc.appendChild(el('div', 'top-mono', cut.topBanner));
  if (cut.botBanner) sc.appendChild(el('div', 'cap-mono', cut.botBanner));

  tl.fromTo(plane,
    { rotateX: cut.rx0 ?? 28, rotateY: cut.ry0 ?? -4, rotateZ: cut.rz0 ?? -3, scale: cut.s0 ?? 1.05, x: cut.x0 ?? -30, y: cut.y0 ?? 18 },
    { rotateX: cut.rx1 ?? 16, rotateY: cut.ry1 ?? 4, rotateZ: cut.rz1 ?? 2, scale: cut.s1 ?? 1.18, x: cut.x1 ?? 30, y: cut.y1 ?? -20, duration: d, ease: 'power1.inOut' }, t0);
}

// 2. LINEA DE TIEMPO 3D
function buildTimeline3D(sc, cut, t0, d) {
  sc.classList.add('bg-obsidian');
  const wrap = el('div', 'wrap-3d');
  const card = el('div', 'card-3d'); card.style.cssText = 'width:1920px;height:1080px;position:relative;';
  const svg = d3.select(card).append('svg').attr('viewBox', '0 0 1920 1080').attr('width', 1920).attr('height', 1080);
  if (cut.header) {
    svg.append('text').attr('x', 960).attr('y', 180).attr('text-anchor', 'middle').attr('fill', '#E5B95C')
      .attr('font-family', 'Courier Prime').attr('font-size', '26px').attr('letter-spacing', '7px').text(cut.header);
  }
  const items = cut.items;
  const xStart = 290, xEnd = 1630;
  const step = (xEnd - xStart) / Math.max(1, items.length - 1);

  svg.append('line').attr('x1', 180).attr('y1', 540).attr('x2', 1740).attr('y2', 540).attr('stroke', 'rgba(229,185,92,0.22)').attr('stroke-width', 3);
  const beam = svg.append('path').attr('d', `M ${xStart} 540 L ${xEnd} 540`).attr('fill', 'none').attr('stroke', '#D93238').attr('stroke-width', 7).attr('stroke-linecap', 'round');
  const len = beam.node().getTotalLength();
  beam.attr('stroke-dasharray', len).attr('stroke-dashoffset', len);
  tl.to(beam.node(), { strokeDashoffset: 0, duration: Math.max(1.2, d * 0.56), ease: 'power2.inOut' }, t0 + 0.14);

  items.forEach((m, i) => {
    const cx = xStart + i * step;
    const g = svg.append('g').attr('opacity', 0);
    g.append('circle').attr('cx', cx).attr('cy', 540).attr('r', 26).attr('fill', 'rgba(217,50,56,0.22)');
    g.append('circle').attr('cx', cx).attr('cy', 540).attr('r', 12).attr('fill', '#D93238').attr('stroke', '#F2ECE1').attr('stroke-width', 2.8);
    g.append('line').attr('x1', cx).attr('y1', i % 2 === 0 ? 520 : 560).attr('x2', cx).attr('y2', i % 2 === 0 ? 458 : 622).attr('stroke', 'rgba(229,185,92,0.55)').attr('stroke-width', 2);
    g.append('text').attr('x', cx).attr('y', i % 2 === 0 ? 392 : 676).attr('text-anchor', 'middle').attr('fill', '#E5B95C').attr('font-family', 'Courier Prime').attr('font-size', '28px').attr('font-weight', '700').text(m[0]);
    g.append('text').attr('x', cx).attr('y', i % 2 === 0 ? 440 : 724).attr('text-anchor', 'middle').attr('fill', '#F2ECE1').attr('font-family', 'Libre Baskerville').attr('font-size', '38px').attr('font-weight', '700').text(m[1]);
    tl.to(g.node(), { opacity: 1, duration: 0.36 }, t0 + 0.14 + i * (d * 0.135));
  });

  wrap.appendChild(card); sc.appendChild(wrap);
  addDust(sc, t0, d, 24);
  tl.fromTo(card,
    { rotateX: 20, rotateY: -9, scale: 0.94, x: 32 },
    { rotateX: 8, rotateY: 8, scale: 1.05, x: -32, duration: d, ease: 'power1.inOut' }, t0);
}

// 3. ESTELA NESTORIANA 3D (ERA SELEUCIDA + ENTRADA EN 0.35s)
function buildStone3D(sc, cut, t0, d) {
  sc.style.background = 'radial-gradient(circle at 50% 45%, #231D17 0%, #070605 76%)';
  const wrap = el('div', 'wrap-3d');
  const slab = el('div', 'card-3d');
  slab.style.cssText = 'position:relative;width:590px;height:690px;border-radius:180px 180px 14px 14px;background:linear-gradient(145deg,#3A332B 0%,#1E1915 55%,#100D0B 100%);border:2px solid rgba(200,176,136,0.40);box-shadow:-28px 34px 70px rgba(0,0,0,0.92), inset 0 0 60px rgba(0,0,0,0.75);display:flex;flex-direction:column;align-items:center;justify-content:center;padding:56px;overflow:hidden;';
  slab.innerHTML = `
    <div style="position:absolute;inset:18px;border-radius:166px 166px 8px 8px;border:1px solid rgba(229,185,92,0.24);"></div>
    <svg viewBox="0 0 360 360" width="210" height="210" style="filter:drop-shadow(0 6px 14px rgba(0,0,0,0.9))">
      <circle cx="180" cy="180" r="145" fill="none" stroke="rgba(229,185,92,0.40)" stroke-width="3" stroke-dasharray="10 8"/>
      <path d="M180 52 L180 308 M52 180 L308 180" stroke="#E5B95C" stroke-width="10" stroke-linecap="round"/>
      <circle cx="180" cy="180" r="22" fill="#1E1915" stroke="#E5B95C" stroke-width="5"/>
      <circle cx="180" cy="60" r="8" fill="#E5B95C"/><circle cx="180" cy="300" r="8" fill="#E5B95C"/>
      <circle cx="60" cy="180" r="8" fill="#E5B95C"/><circle cx="300" cy="180" r="8" fill="#E5B95C"/>
    </svg>
    <div style="margin-top:30px;font-family:'Courier Prime',monospace;font-size:22px;letter-spacing:4px;color:#E5B95C;text-align:center;">AÑO 1649 · ERA SELÉUCIDA</div>
    <div style="margin-top:12px;font-family:'Libre Baskerville',serif;font-size:44px;font-weight:700;color:#F2ECE1;letter-spacing:4px;">1338 – 1339</div>
    <div style="margin-top:16px;width:240px;height:3px;background:#C92A30;"></div>
    <div style="margin-top:16px;font-family:'Courier Prime',monospace;font-size:19px;letter-spacing:4px;color:#C8B088;">ISSYK-KUL · KIRGUISTÁN</div>
  `;
  const sweep = el('div', 'light-sweep'); slab.appendChild(sweep);
  wrap.appendChild(slab); sc.appendChild(wrap);
  sc.appendChild(el('div', 'top-mono', 'CEMENTERIO CRISTIANO NESTORIANO · SIGLO XIV'));
  sc.appendChild(el('div', 'cap-mono', 'CIENTOS DE LÁPIDAS TALLADAS EN PIEDRA'));
  addDust(sc, t0, d, 32);
  tl.fromTo(slab, { opacity: 0 }, { opacity: 1, duration: 0.35, ease: 'power2.out' }, t0);
  tl.fromTo(slab,
    { rotateY: -22, rotateX: 9, scale: 0.92 },
    { rotateY: 16, rotateX: -4, scale: 1.05, duration: d, ease: 'power1.inOut' }, t0);
  tl.fromTo(sweep, { x: -320, y: -220 }, { x: 320, y: 220, duration: d, ease: 'none' }, t0);
}

// 4. NUEVO: PLACA EPIGRAFICA DE MUSEO 3D (REEMPLAZA LINEAS ONDULADAS DE SYRIAC3D)
function buildEpigraph3D(sc, cut, t0, d) {
  sc.style.background = 'radial-gradient(circle at 50% 48%, #211B16 0%, #070605 78%)';
  const wrap = el('div', 'wrap-3d');
  const plate = el('div', 'card-3d');
  plate.style.cssText = 'position:relative;width:1340px;height:660px;background:linear-gradient(140deg,#2D2620 0%,#181410 58%,#0E0C0A 100%);border:2px solid rgba(200,176,136,0.38);box-shadow:0 42px 95px rgba(0,0,0,0.95), inset 0 0 90px rgba(0,0,0,0.82);display:flex;flex-direction:column;align-items:center;justify-content:center;padding:70px;overflow:hidden;text-align:center;';
  plate.innerHTML = `
    <div style="position:absolute;inset:24px;border:1px solid rgba(229,185,92,0.24);"></div>
    <svg viewBox="0 0 240 240" width="240" height="240" style="position:absolute;opacity:0.08;pointer-events:none;">
      <circle cx="120" cy="120" r="96" fill="none" stroke="#E5B95C" stroke-width="3"/>
      <path d="M120 34 L120 206 M34 120 L206 120" stroke="#E5B95C" stroke-width="10"/>
    </svg>
    <div style="font-family:'Courier Prime',monospace;font-size:22px;letter-spacing:7px;color:#E5B95C;">REGISTRO EPIGRÁFICO · ISSYK-KUL</div>
    <div style="width:280px;height:2px;background:linear-gradient(90deg,transparent,#C92A30,transparent);margin:28px auto;"></div>
    <div style="font-family:'Libre Baskerville',serif;font-size:66px;font-weight:700;color:#F2ECE1;line-height:1.22;letter-spacing:2px;">LENGUA SIRÍACA</div>
    <div style="margin-top:22px;font-family:'Courier Prime',monospace;font-size:25px;letter-spacing:5px;color:#D6BE96;">LOSAS FUNERARIAS · 1338 – 1339</div>
    <div style="margin-top:36px;padding:12px 30px;border:1px solid rgba(229,185,92,0.55);background:rgba(229,185,92,0.10);font-family:'Courier Prime',monospace;font-size:20px;letter-spacing:5px;color:#E5B95C;">SENTENCIA BREVE Y DEFINITIVA</div>
  `;
  const sweep = el('div', 'light-sweep'); plate.appendChild(sweep);
  wrap.appendChild(plate); sc.appendChild(wrap);
  addDust(sc, t0, d, 26);
  tl.fromTo(plate, { opacity: 0 }, { opacity: 1, duration: 0.35, ease: 'power2.out' }, t0);
  tl.fromTo(plate, { rotateX: 15, rotateY: -10, scale: 0.94 }, { rotateX: 5, rotateY: 9, scale: 1.05, duration: d, ease: 'power1.inOut' }, t0);
  tl.fromTo(sweep, { x: -420, y: -120 }, { x: 420, y: 120, duration: d, ease: 'none' }, t0);
}

// 5. TORRES DE MORTALIDAD 3D (ROTULO DESPEJADO +80 PX SOBRE LA BARRA 1338)
function buildBars3D(sc, cut, t0, d) {
  sc.classList.add('bg-obsidian');
  sc.appendChild(el('div', 'top-mono', 'LÁPIDAS FECHADAS · PICO DE MORTALIDAD EN ISSYK-KUL'));
  const wrap = el('div', 'wrap-3d');
  const stage3d = el('div', 'card-3d');
  stage3d.style.cssText = 'position:relative;width:1460px;height:690px;display:flex;align-items:flex-end;justify-content:space-around;padding:0 70px 90px;border-bottom:3px solid rgba(229,185,92,0.45);background:linear-gradient(180deg,rgba(229,185,92,0.02) 0%,rgba(229,185,92,0.08) 100%);';

  const data = [
    { yr: '1335', h: 78, col: '#574E40', top: '#786C58' },
    { yr: '1336', h: 90, col: '#574E40', top: '#786C58' },
    { yr: '1337', h: 112, col: '#7A6A52', top: '#9E8B6E' },
    { yr: '1338', h: 425, col: '#B8292F', top: '#FF5258', peak: true },
    { yr: '1339', h: 372, col: '#9E1F24', top: '#E84349', peak: true },
    { yr: '1340', h: 96, col: '#574E40', top: '#786C58' }
  ];
  data.forEach((b, i) => {
    const colWrap = el('div'); colWrap.style.cssText = 'position:relative;width:130px;height:460px;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;';
    const bar = el('div');
    bar.style.cssText = `width:120px;height:${b.h}px;background:linear-gradient(180deg,${b.top} 0%,${b.col} 35%,#1A1210 100%);box-shadow:${b.peak ? '0 0 42px rgba(217,50,56,0.55), 14px 12px 0 rgba(70,12,15,0.85)' : '14px 12px 0 rgba(20,17,14,0.85)'};border-top:4px solid ${b.peak ? '#FFF0D6' : '#C8B088'};transform-origin:bottom center;`;
    const lbl = el('div', '', b.yr);
    lbl.style.cssText = `position:absolute;bottom:-62px;font-family:'Courier Prime',monospace;font-size:30px;font-weight:700;color:${b.peak ? '#FF5258' : '#C8B088'};`;
    colWrap.appendChild(bar); colWrap.appendChild(lbl); stage3d.appendChild(colWrap);
    const db = i < 3 ? (0.20 + i * 0.42) : (i === 3 ? d * 0.34 : (i === 4 ? d * 0.43 : d * 0.51));
    tl.from(bar, { scaleY: 0, duration: 0.72, ease: 'power3.out' }, t0 + db);
  });

  // Rótulo completamente despejado (top: 22px vs techo de barra 1338 en y=175px -> >100px de margen)
  const callout = el('div', '', '▲ ANOMALÍA SÚBITA · 1338 – 1339');
  callout.style.cssText = 'position:absolute;top:22px;right:185px;padding:12px 26px;border:2px solid #FF5258;background:rgba(16,8,8,0.94);font-family:"Courier Prime",monospace;font-size:22px;font-weight:700;letter-spacing:3px;color:#FF7070;box-shadow:0 0 30px rgba(217,50,56,0.35);opacity:0;';
  stage3d.appendChild(callout);
  tl.to(callout, { opacity: 1, y: -6, duration: 0.55, ease: 'power2.out' }, t0 + d * 0.56);

  wrap.appendChild(stage3d); sc.appendChild(wrap);
  addDust(sc, t0, d, 22);
  tl.fromTo(stage3d,
    { rotateX: 24, rotateY: -16, scale: 0.92, y: 24 },
    { rotateX: 11, rotateY: 11, scale: 1.04, y: -12, duration: d, ease: 'power1.inOut' }, t0);
}

// 6. HELICE DE ADN ANTIGUO EN 3D
function buildDNA3D(sc, cut, t0, d) {
  sc.style.background = 'radial-gradient(circle at center, #1E1410 0%, #060504 75%)';
  const canvas = el('canvas'); canvas.width = 1920; canvas.height = 1080;
  canvas.style.cssText = 'position:absolute;inset:0;';
  sc.appendChild(canvas);
  sc.appendChild(el('div', 'top-mono', 'ANÁLISIS DE ADN ANTIGUO · DIENTES DE ISSYK-KUL'));
  sc.appendChild(el('div', 'cap-mono', 'NO ERA UNA EPIDEMIA LOCAL · COINCIDENCIA GENÓMICA DE 1338'));
  const ctx = canvas.getContext('2d');
  const pairs = 26;
  function render(tt) {
    ctx.clearRect(0, 0, 1920, 1080);
    ctx.save(); ctx.translate(960, 540);
    ctx.strokeStyle = 'rgba(229,185,92,0.16)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(0, 0, 680, 180, -0.12, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
    const drawList = [];
    for (let i = 0; i < pairs; i++) {
      const u = i / (pairs - 1);
      const x = 260 + u * 1400;
      const ang = u * Math.PI * 3.6 + tt * 1.35;
      const y1 = 540 + Math.sin(ang) * 185, z1 = Math.cos(ang);
      const y2 = 540 - Math.sin(ang) * 185, z2 = -z1;
      drawList.push({ type: 'rung', z: 0, x, y1, y2, hot: i >= 10 && i <= 15 });
      drawList.push({ type: 'node', z: z1, x, y: y1, col: '#E5B95C', hot: i >= 10 && i <= 15 });
      drawList.push({ type: 'node', z: z2, x, y: y2, col: '#D93238', hot: i >= 10 && i <= 15 });
    }
    drawList.sort((a, b) => a.z - b.z);
    drawList.forEach(item => {
      if (item.type === 'rung') {
        ctx.strokeStyle = item.hot ? 'rgba(255,95,98,0.68)' : 'rgba(229,185,92,0.22)';
        ctx.lineWidth = item.hot ? 3.5 : 2;
        ctx.beginPath(); ctx.moveTo(item.x, item.y1); ctx.lineTo(item.x, item.y2); ctx.stroke();
      } else {
        const s = 0.65 + (item.z + 1) * 0.48;
        const r = (item.hot ? 14 : 10) * s;
        ctx.fillStyle = item.hot ? '#FF5258' : item.col;
        ctx.globalAlpha = 0.34 + (item.z + 1) * 0.33;
        ctx.beginPath(); ctx.arc(item.x, item.y, r, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
      }
    });
  }
  render(0); const st = { t: 0 };
  tl.to(st, { t: d, duration: d, ease: 'none', onUpdate: () => render(st.t) }, t0);
}

// 7. MICROSCOPIO OPTICO YERSINIA PESTIS
function buildScope(sc, cut, t0, d) {
  sc.style.background = '#050403';
  const canvas = el('canvas'); canvas.width = 1920; canvas.height = 1080;
  canvas.style.cssText = 'position:absolute;inset:0;';
  sc.appendChild(canvas); sc.appendChild(el('div', 'scope-mask'));
  const ring = el('div', 'scope-ring'); sc.appendChild(ring);
  const capS = el('div', 'cap-mono', 'YERSINIA PESTIS · BACILO GRAMNEGATIVO'); capS.style.bottom = '34px'; sc.appendChild(capS);
  const ctx = canvas.getContext('2d');
  const cells = Array.from({ length: 62 }, (_, i) => ({
    x: 610 + ((i * 197) % 700), y: 190 + ((i * 131) % 700),
    r: 10 + (i % 5) * 7, ax: 24 + (i % 4) * 14, ay: 20 + (i % 5) * 12,
    bac: i % 3 === 0, ang: (i * 0.7) % 6.28, depth: 0.45 + (i % 4) * 0.18
  }));
  function render(tt) {
    ctx.clearRect(0, 0, 1920, 1080); ctx.save();
    ctx.beginPath(); ctx.arc(960, 540, 412, 0, Math.PI * 2); ctx.clip();
    const bg = ctx.createRadialGradient(960, 540, 35, 960, 540, 435);
    bg.addColorStop(0, '#463423'); bg.addColorStop(0.68, '#241812'); bg.addColorStop(1, '#090605');
    ctx.fillStyle = bg; ctx.fillRect(540, 120, 840, 840);
    cells.forEach(c => {
      const px = c.x + Math.sin(tt * 0.85 * c.depth + c.ang) * c.ax;
      const py = c.y + Math.cos(tt * 0.72 * c.depth + c.ang) * c.ay;
      ctx.save(); ctx.translate(px, py); ctx.rotate(c.ang + tt * 0.4 * c.depth);
      if (c.bac) {
        ctx.fillStyle = `rgba(222,50,56,${0.56 + c.depth * 0.42})`;
        ctx.beginPath(); ctx.roundRect(-c.r*1.35, -c.r*0.4, c.r*2.7, c.r*0.8, c.r*0.4); ctx.fill();
        ctx.strokeStyle = 'rgba(255,175,165,0.58)'; ctx.lineWidth = 1.6; ctx.stroke();
      } else {
        ctx.fillStyle = `rgba(229,195,142,${0.16 + c.depth * 0.16})`;
        ctx.beginPath(); ctx.arc(0, 0, c.r*1.1, 0, Math.PI*2); ctx.fill();
      }
      ctx.restore();
    });
    ctx.strokeStyle = 'rgba(229,185,92,0.18)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(960, 128); ctx.lineTo(960, 952); ctx.moveTo(548, 540); ctx.lineTo(1372, 540); ctx.stroke();
    ctx.restore();
  }
  render(0); const st = { t: 0 };
  tl.to(st, { t: d, duration: d, ease: 'none', onUpdate: () => render(st.t) }, t0);
  tl.fromTo(ring, { scale: 0.94, rotate: -6 }, { scale: 1.05, rotate: 6, duration: d, ease: 'none' }, t0);
}

// 8. SIMULACION ORGANICA DE BLOQUEO BACTERIANO (OBSTRUCCION FISICA REAL)
function buildBio3D(sc, cut, t0, d) {
  sc.style.background = '#080404';
  const canvas = el('canvas'); canvas.width = 1920; canvas.height = 1080;
  canvas.style.cssText = 'position:absolute;inset:0;';
  sc.appendChild(canvas);
  if (cut.header) sc.appendChild(el('div', 'top-mono', cut.header));
  if (cut.label) sc.appendChild(el('div', 'cap-mono', cut.label));

  const ctx = canvas.getContext('2d');
  const phase = cut.phase || 1;
  const rbcs = Array.from({ length: 44 }, (_, i) => ({
    x0: (i * 47) % 1920, lx: 80 + ((i * 61) % 690), y: 400 + ((i * 73) % 280),
    r: 15 + (i % 4) * 5, spd: 200 + (i % 5) * 42, ph: i * 0.72
  }));
  const biofilm = Array.from({ length: 110 }, (_, i) => ({
    ox: ((i * 39) % 240) - 120, oy: ((i * 67) % 260) - 130,
    r: 14 + (i % 6) * 6, ang: (i * 1.13) % 6.28, order: i / 110
  }));

  function render(p) {
    ctx.clearRect(0, 0, 1920, 1080);
    const bg = ctx.createRadialGradient(960, 540, 100, 960, 540, 980);
    bg.addColorStop(0, '#321113'); bg.addColorStop(0.65, '#170809'); bg.addColorStop(1, '#060303');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, 1920, 1080);

    const pulse = Math.sin(p * Math.PI * 6) * 12;
    const pinch = phase === 1 ? 65 + p * 45 : (phase === 2 ? 125 + p * 35 : 155 - pulse * 0.9);

    const drawWall = (sign) => {
      const base = 540 + sign * 255;
      const mid = 540 + sign * (255 - pinch);
      ctx.beginPath();
      ctx.moveTo(0, base);
      ctx.bezierCurveTo(600, base, 760, mid, 960, mid);
      ctx.bezierCurveTo(1160, mid, 1320, base, 1920, base);
      ctx.lineTo(1920, sign < 0 ? 0 : 1080);
      ctx.lineTo(0, sign < 0 ? 0 : 1080);
      ctx.closePath();
      ctx.fillStyle = 'rgba(26,9,11,0.94)'; ctx.fill();
      ctx.strokeStyle = 'rgba(229,185,92,0.42)'; ctx.lineWidth = 4; ctx.stroke();
    };
    drawWall(-1); drawWall(1);

    rbcs.forEach(c => {
      let px, py;
      if (phase === 1) {
        px = (c.x0 + p * c.spd * 3.6) % 1920;
        py = c.y + Math.sin(p * 6 + c.ph) * 18;
      } else if (phase === 2) {
        const push = (c.lx + p * 260) % 760;
        px = Math.min(805, 60 + push + Math.sin(p * 9 + c.ph) * 18);
        py = 540 + (c.y - 540) * 0.78 + Math.cos(p * 7 + c.ph) * 16;
      } else {
        px = ((860 - p * c.spd * 4.5 + c.lx * 0.45) % 920 + 920) % 920;
        py = 540 + (c.y - 540) * (0.45 + (1 - px / 920) * 0.65) + Math.sin(p * 14 + c.ph) * 20;
      }
      ctx.fillStyle = 'rgba(202,42,48,0.52)';
      ctx.strokeStyle = 'rgba(255,148,140,0.44)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(px, py, c.r * 1.25, c.r * 0.72, 0.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    });

    const seal = phase === 1 ? 0.25 + p * 0.45 : 1.0;
    const gPlug = ctx.createRadialGradient(960, 540, 20, 960, 540, 175 * seal);
    gPlug.addColorStop(0, 'rgba(185,28,34,0.92)'); gPlug.addColorStop(0.65, 'rgba(115,22,20,0.72)'); gPlug.addColorStop(1, 'rgba(90,14,14,0)');
    ctx.fillStyle = gPlug;
    ctx.beginPath(); ctx.ellipse(960, 540, 165 * seal, 145 * seal, 0, 0, Math.PI * 2); ctx.fill();

    biofilm.forEach((b, i) => {
      if (b.order > seal) return;
      const eject = (phase === 3 && i % 4 === 0) ? p * (360 + (i % 5) * 95) : 0;
      const bx = 960 + b.ox * seal - eject + Math.sin(p * 4 + b.ang) * 5;
      const by = 540 + b.oy * seal * 0.78 + Math.cos(p * 3.5 + b.ang) * 5;
      ctx.fillStyle = eject > 10 ? 'rgba(255,95,88,0.92)' : (i % 3 === 0 ? 'rgba(229,165,78,0.68)' : 'rgba(170,32,36,0.78)');
      ctx.beginPath(); ctx.ellipse(bx, by, b.r * 1.15, b.r * 0.68, b.ang, 0, Math.PI * 2); ctx.fill();
    });
  }
  render(0); const st = { p: 0 };
  tl.to(st, { p: 1, duration: d, ease: 'none', onUpdate: () => render(st.p) }, t0);
}

// 9. TERRENO TOPOGRAFICO 3D ENFRIANDOSE
function buildClimate3D(sc, cut, t0, d) {
  sc.style.background = '#070B10';
  const canvas = el('canvas'); canvas.width = 1920; canvas.height = 1080;
  canvas.style.cssText = 'position:absolute;inset:0;';
  sc.appendChild(canvas);
  sc.appendChild(el('div', 'top-mono', 'ENFRIAMIENTO CLIMÁTICO Y SEQUÍA · ESTEPAS DE ASIA CENTRAL'));
  sc.appendChild(el('div', 'cap-mono', '1280 (ESTABLE)  →  1315 (FRÍO)  →  1338 (COLAPSO DE PASTOS)'));
  const ctx = canvas.getContext('2d');
  function render(p) {
    ctx.clearRect(0, 0, 1920, 1080);
    const bg = ctx.createLinearGradient(0, 0, 0, 1080);
    bg.addColorStop(0, '#070D14'); bg.addColorStop(1, '#101D2B');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, 1920, 1080);
    const rows = 22, cols = 32;
    for (let r = 0; r < rows; r++) {
      const z = r / (rows - 1);
      const persp = 0.42 + z * 0.95;
      const yBase = 260 + z * 620;
      const cold = Math.max(0, Math.min(1, p * 1.35 - (1 - z) * 0.35));
      const R = Math.round(229 * (1 - cold) + 92 * cold);
      const G = Math.round(185 * (1 - cold) + 178 * cold);
      const B = Math.round(92 * (1 - cold) + 235 * cold);
      ctx.strokeStyle = `rgba(${R},${G},${B},${0.16 + z * 0.46})`;
      ctx.lineWidth = 1.4 + z * 1.4;
      ctx.beginPath();
      for (let c = 0; c < cols; c++) {
        const u = (c / (cols - 1)) - 0.5;
        const x = 960 + u * 1820 * persp;
        const elev = (Math.sin(u * 9 + r * 0.55 + p * 1.2) * 32 + Math.cos(u * 15 - r * 0.4) * 18) * (1 - p * 0.35);
        const y = yBase - elev * persp;
        if (c === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.strokeStyle = '#74C0FC'; ctx.lineWidth = 7; ctx.shadowColor = '#4DABF7'; ctx.shadowBlur = 22;
    ctx.beginPath();
    const maxX = 240 + p * 1440;
    for (let x = 240; x <= maxX; x += 24) {
      const u = (x - 240) / 1440;
      const y = 330 + (u ** 2.1) * 410 + Math.sin(u * 10) * 14;
      if (x === 240) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke(); ctx.shadowBlur = 0;
  }
  render(0); const st = { p: 0 };
  tl.to(st, { p: 1, duration: d, ease: 'power1.inOut', onUpdate: () => render(st.p) }, t0);
}

// 10. RED 3D DE LA RUTA DE LA SEDA (CIUDADES REALES)
function buildCaravan3D(sc, cut, t0, d) {
  sc.classList.add('bg-obsidian');
  sc.appendChild(el('div', 'top-mono', cut.header || 'RED IMPERIAL YAM · SEDA, ESPECIAS Y GRANO'));
  sc.appendChild(el('div', 'cap-mono', cut.label || 'CARAVANAS ENLAZADAS CADA 40 KM DE ORIENTE A OCCIDENTE'));
  const canvas = el('canvas'); canvas.width = 1920; canvas.height = 1080;
  canvas.style.cssText = 'position:absolute;inset:0;';
  sc.appendChild(canvas);
  const ctx = canvas.getContext('2d');
  const nodes = [
    { x: 240, y: 635, name: 'CHINA' }, { x: 585, y: 505, name: 'KASHGAR' },
    { x: 960, y: 565, name: 'ISSYK-KUL' }, { x: 1320, y: 455, name: 'SAMARCANDA' },
    { x: 1680, y: 590, name: 'MAR NEGRO' }
  ];
  function render(p) {
    ctx.clearRect(0, 0, 1920, 1080);
    ctx.strokeStyle = 'rgba(229,185,92,0.08)'; ctx.lineWidth = 1.2;
    for (let y = 260; y <= 840; y += 64) { ctx.beginPath(); ctx.moveTo(120, y); ctx.lineTo(1800, y); ctx.stroke(); }
    for (let i = 0; i < nodes.length - 1; i++) {
      const a = nodes[i], b = nodes[i + 1];
      const mx = (a.x + b.x) / 2, my = Math.min(a.y, b.y) - 115;
      ctx.strokeStyle = 'rgba(229,185,92,0.45)'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.quadraticCurveTo(mx, my, b.x, b.y); ctx.stroke();
      const u = (p * 1.8 - i * 0.22 + 2) % 1;
      const px = (1 - u) * (1 - u) * a.x + 2 * (1 - u) * u * mx + u * u * b.x;
      const py = (1 - u) * (1 - u) * a.y + 2 * (1 - u) * u * my + u * u * b.y;
      ctx.fillStyle = '#FF5258'; ctx.shadowColor = '#FF5258'; ctx.shadowBlur = 18;
      ctx.beginPath(); ctx.arc(px, py, 9, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0;
    }
    nodes.forEach((nd, i) => {
      const pulse = 18 + Math.sin(p * 8 + i) * 6;
      ctx.strokeStyle = 'rgba(229,185,92,0.45)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(nd.x, nd.y, pulse * 1.6, pulse * 0.72, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#E5B95C'; ctx.beginPath(); ctx.arc(nd.x, nd.y, 10, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#F2ECE1'; ctx.font = '700 24px "Courier Prime"'; ctx.textAlign = 'center';
      ctx.fillText(nd.name, nd.x, nd.y + 52);
    });
  }
  render(0); const st = { p: 0 };
  tl.to(st, { p: 1, duration: d, ease: 'none', onUpdate: () => render(st.p) }, t0);
}

// 11. ASTROLABIO MARITIMO MERCANTIL DE CAFFA
function buildMaritimeHub3D(sc, cut, t0, d) {
  sc.style.background = 'radial-gradient(circle at center, #112233 0%, #05090E 78%)';
  const canvas = el('canvas'); canvas.width = 1920; canvas.height = 1080;
  canvas.style.cssText = 'position:absolute;inset:0;';
  sc.appendChild(canvas);
  sc.appendChild(el('div', 'top-mono', 'CAFFA · ENLACE MERCANTIL DE GÉNOVA EN EL MAR NEGRO'));
  sc.appendChild(el('div', 'cap-mono', 'PUERTO ESTRATÉGICO ENTRE LAS ESTEPAS Y EL MEDITERRÁNEO'));
  const ctx = canvas.getContext('2d');
  const cx = 960, cy = 545;
  const spokes = [
    { ang: -2.55, r: 440, name: 'GÉNOVA' }, { ang: -1.95, r: 390, name: 'VENECIA' },
    { ang: 2.65, r: 410, name: 'CONSTANTINOPLA' }, { ang: -0.32, r: 450, name: 'ASIA CENTRAL' },
    { ang: 0.42, r: 410, name: 'PERSIA · ORIENTE' }
  ];
  function render(p) {
    ctx.clearRect(0, 0, 1920, 1080);
    ctx.save(); ctx.translate(cx, cy);
    [160, 290, 430].forEach((r, idx) => {
      ctx.strokeStyle = `rgba(229,185,92,${0.26 - idx * 0.06})`; ctx.lineWidth = idx === 1 ? 2.5 : 1.5;
      ctx.setLineDash(idx === 1 ? [14, 10] : []);
      ctx.beginPath(); ctx.ellipse(0, 0, r * 1.48, r * 0.68, p * 0.12 * (idx % 2 === 0 ? 1 : -1), 0, Math.PI * 2); ctx.stroke();
    });
    ctx.setLineDash([]); ctx.restore();
    spokes.forEach((sp, i) => {
      const ex = cx + Math.cos(sp.ang) * sp.r * 1.38;
      const ey = cy + Math.sin(sp.ang) * sp.r * 0.64;
      const mx = (cx + ex) / 2, my = (cy + ey) / 2 - 48;
      ctx.strokeStyle = 'rgba(229,185,92,0.52)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.quadraticCurveTo(mx, my, ex, ey); ctx.stroke();
      const u = (p * 1.5 + i * 0.2) % 1;
      const px = (1-u)*(1-u)*cx + 2*(1-u)*u*mx + u*u*ex;
      const py = (1-u)*(1-u)*cy + 2*(1-u)*u*my + u*u*ey;
      ctx.fillStyle = '#FFF0CC'; ctx.shadowColor = '#E5B95C'; ctx.shadowBlur = 14;
      ctx.beginPath(); ctx.arc(px, py, 6.5, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0;
      ctx.fillStyle = '#E5B95C'; ctx.beginPath(); ctx.arc(ex, ey, 8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#F2ECE1'; ctx.font = '700 22px "Courier Prime"'; ctx.textAlign = 'center';
      ctx.fillText(sp.name, ex, ey + (sp.ang > 0 ? 40 : -24));
    });
    const rad = 36 + Math.sin(p * 7) * 6;
    ctx.fillStyle = 'rgba(229,185,92,0.22)'; ctx.beginPath(); ctx.ellipse(cx, cy, rad * 1.4, rad * 0.8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#D93238'; ctx.strokeStyle = '#FFF1D6'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(cx, cy, 15, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#E5B95C'; ctx.font = '700 28px "Courier Prime"'; ctx.textAlign = 'center';
    ctx.fillText('CAFFA', cx, cy + 56);
  }
  render(0); const st = { p: 0 };
  tl.to(st, { p: 1, duration: d, ease: 'none', onUpdate: () => render(st.p) }, t0);
}

// 12. FORTALEZA ISOMETRICA 3D DE CAFFA
function buildSiege3D(sc, cut, t0, d) {
  sc.style.background = 'radial-gradient(circle at 55% 45%, #201412 0%, #070505 78%)';
  const canvas = el('canvas'); canvas.width = 1920; canvas.height = 1080;
  canvas.style.cssText = 'position:absolute;inset:0;';
  sc.appendChild(canvas);
  sc.appendChild(el('div', 'top-mono', cut.header || 'ASEDIO DE CAFFA · 1346'));
  sc.appendChild(el('div', 'cap-mono', cut.label || 'BOMBARDEO SOBRE LAS MURALLAS GENOVESAS'));
  const ctx = canvas.getContext('2d');
  const phase = cut.phase || 2;
  const cx = phase === 3 ? 960 : 1120, cy = 575;
  const wallPts = [
    [cx - 270, cy - 125], [cx + 45, cy - 195], [cx + 320, cy - 55],
    [cx + 230, cy + 165], [cx - 125, cy + 205], [cx - 330, cy + 55]
  ];
  const blocks = [
    [-160,-60,88,42],[-40,-95,95,46],[85,-55,82,42],[-170,25,92,48],
    [-45,10,104,54],[95,35,88,44],[-80,105,96,42],[55,112,80,38]
  ];
  const arcs = [
    { sx: 330, sy: 345, ex: cx - 75, ey: cy - 25, delay: 0.03 },
    { sx: 410, sy: 255, ex: cx + 85, ey: cy - 45, delay: 0.16 },
    { sx: 280, sy: 525, ex: cx - 95, ey: cy + 68, delay: 0.29 },
    { sx: 480, sy: 215, ex: cx + 45, ey: cy + 55, delay: 0.42 },
    { sx: 350, sy: 440, ex: cx + 115, ey: cy + 20, delay: 0.54 },
    { sx: 440, sy: 295, ex: cx - 35, ey: cy + 95, delay: 0.66 }
  ];
  function render(p) {
    ctx.clearRect(0, 0, 1920, 1080);
    const seaX = phase === 3 ? 1140 : 1240;
    const seaGrad = ctx.createLinearGradient(seaX, 420, 1920, 1080);
    seaGrad.addColorStop(0, 'rgba(18,40,58,0.68)'); seaGrad.addColorStop(1, 'rgba(8,18,28,0.92)');
    ctx.fillStyle = seaGrad;
    ctx.beginPath(); ctx.moveTo(seaX - 80, 1080); ctx.lineTo(1920, 440); ctx.lineTo(1920, 1080); ctx.closePath(); ctx.fill();

    for (let m = 0; m < 3; m++) {
      const mx = cx + 225 + m * 36, my = cy + 65 + m * 38;
      ctx.strokeStyle = 'rgba(200,176,136,0.55)'; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(mx + 85, my + 48); ctx.stroke();
    }

    ctx.save(); ctx.translate(0, 38);
    ctx.beginPath(); wallPts.forEach((pt, i) => i === 0 ? ctx.moveTo(pt[0], pt[1]) : ctx.lineTo(pt[0], pt[1])); ctx.closePath();
    ctx.fillStyle = '#15100D'; ctx.fill(); ctx.strokeStyle = '#5D4E3D'; ctx.lineWidth = 7; ctx.stroke();
    ctx.restore();

    ctx.beginPath(); wallPts.forEach((pt, i) => i === 0 ? ctx.moveTo(pt[0], pt[1]) : ctx.lineTo(pt[0], pt[1])); ctx.closePath();
    ctx.fillStyle = '#251D17'; ctx.fill(); ctx.strokeStyle = '#D2BA92'; ctx.lineWidth = 5; ctx.stroke();

    blocks.forEach(([bx, by, bw, bh]) => {
      ctx.fillStyle = '#18120E'; ctx.fillRect(cx + bx + 6, cy + by + 8, bw, bh);
      ctx.fillStyle = '#332820'; ctx.strokeStyle = 'rgba(229,185,92,0.30)'; ctx.lineWidth = 1.5;
      ctx.fillRect(cx + bx, cy + by, bw, bh); ctx.strokeRect(cx + bx, cy + by, bw, bh);
    });

    wallPts.forEach(pt => {
      ctx.fillStyle = '#1C1510'; ctx.fillRect(pt[0] - 18, pt[1] - 18, 36, 36);
      ctx.fillStyle = '#3F3227'; ctx.strokeStyle = '#E5B95C'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.ellipse(pt[0], pt[1] - 20, 20, 12, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    });

    ctx.fillStyle = '#E5B95C'; ctx.font = '700 22px "Courier Prime"'; ctx.textAlign = 'center';
    ctx.fillText('CIUDADELA DE CAFFA', cx, cy + 258);
    ctx.fillStyle = 'rgba(146,201,238,0.75)'; ctx.fillText('PUERTO · MAR NEGRO', cx + 365, cy + 195);

    if (phase === 1) {
      ctx.fillStyle = '#E5B95C'; ctx.fillText('HORDA DE ORO', 305, 662); ctx.fillText('KAN JANI BEG', 305, 696);
      const r = 440 - p * 90;
      ctx.strokeStyle = 'rgba(229,185,92,0.62)'; ctx.lineWidth = 4; ctx.setLineDash([18, 12]);
      ctx.beginPath(); ctx.ellipse(cx - 40, cy, r * 1.2, r * 0.72, -0.1, 1.85, 4.45); ctx.stroke(); ctx.setLineDash([]);
    } else if (phase === 2) {
      ctx.fillStyle = '#E5B95C'; ctx.fillText('CATAPULTAS DE LA HORDA', 400, 660);
      arcs.forEach(a => {
        const u = Math.max(0, Math.min(1, (p - a.delay) / 0.32));
        if (u <= 0) return;
        const mx = (a.sx + a.ex) / 2, my = Math.min(a.sy, a.ey) - 250;
        ctx.strokeStyle = 'rgba(255,82,88,0.82)'; ctx.lineWidth = 5;
        ctx.beginPath();
        let lx = a.sx, ly = a.sy;
        for (let t = 0; t <= u; t += 0.03) {
          lx = (1-t)*(1-t)*a.sx + 2*(1-t)*t*mx + t*t*a.ex;
          ly = (1-t)*(1-t)*a.sy + 2*(1-t)*t*my + t*t*a.ey;
          if (t === 0) ctx.moveTo(lx, ly); else ctx.lineTo(lx, ly);
        }
        ctx.stroke();
        if (u < 0.96) {
          ctx.fillStyle = '#FFF0D6'; ctx.shadowColor = '#FF5258'; ctx.shadowBlur = 22;
          ctx.beginPath(); ctx.arc(lx, ly, 8.5, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0;
        } else {
          const imp = Math.min(1, (p - a.delay - 0.30) * 2.5);
          if (imp > 0) {
            ctx.strokeStyle = `rgba(255,95,88,${1 - imp * 0.72})`; ctx.lineWidth = 4;
            ctx.beginPath(); ctx.ellipse(a.ex, a.ey, 18 + imp * 100, 10 + imp * 48, 0, 0, Math.PI * 2); ctx.stroke();
          }
        }
      });
    } else {
      const prog = Math.min(1, p * 1.15);
      const px = cx - 40 + prog * 310, py = cy + 15 + prog * 105;
      const g = ctx.createRadialGradient(cx + prog * 140, cy + prog * 45, 20, cx + prog * 140, cy + prog * 45, 110 + prog * 230);
      g.addColorStop(0, 'rgba(225,42,48,0.72)'); g.addColorStop(0.6, 'rgba(175,24,30,0.34)'); g.addColorStop(1, 'rgba(175,24,30,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(cx + prog * 140, cy + prog * 45, 120 + prog * 240, 75 + prog * 140, 0.2, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,95,95,0.85)'; ctx.lineWidth = 4.5; ctx.setLineDash([12, 10]);
      ctx.beginPath(); ctx.moveTo(cx - 40, cy + 15); ctx.lineTo(px, py); ctx.stroke(); ctx.setLineDash([]);
    }
  }
  render(0); const st = { p: 0 };
  tl.to(st, { p: 1, duration: d, ease: 'none', onUpdate: () => render(st.p) }, t0);
  addDust(sc, t0, d, 28, phase >= 2 ? 'rgba(255,115,85,0.45)' : 'rgba(229,185,92,0.32)');
}

// 13. FLOTA DE 12 GALERAS
function buildFleet3D(sc, cut, t0, d) {
  sc.style.background = 'radial-gradient(circle at center, #122130 0%, #05080D 78%)';
  const canvas = el('canvas'); canvas.width = 1920; canvas.height = 1080;
  canvas.style.cssText = 'position:absolute;inset:0;';
  sc.appendChild(canvas);
  const box = el('div', 'pure-center');
  box.innerHTML = `<div class="pure-mega" style="font-size:210px;text-shadow:0 12px 45px rgba(0,0,0,0.95)"><span class="cv">0</span></div><div class="pure-mono" style="letter-spacing:7px">GALERAS GENOVESAS RUMBO A OCCIDENTE</div>`;
  sc.appendChild(box);
  const ctx = canvas.getContext('2d');
  const ships = Array.from({ length: 12 }, (_, i) => ({ y: 230 + i * 54, delay: i * 0.035, len: 330 + (i % 4) * 90 }));
  function render(p) {
    ctx.clearRect(0, 0, 1920, 1080);
    ctx.save(); ctx.translate(960, 540);
    ctx.strokeStyle = 'rgba(229,185,92,0.18)'; ctx.lineWidth = 2;
    [260, 390, 520].forEach(r => { ctx.beginPath(); ctx.ellipse(0, 0, r * 1.45, r * 0.65, 0, 0, Math.PI * 2); ctx.stroke(); });
    ctx.restore();
    ships.forEach(s => {
      const u = Math.max(0, Math.min(1, (p - s.delay) / 0.8));
      const x = 1780 - u * 1580;
      const g = ctx.createLinearGradient(x, s.y, x + s.len, s.y);
      g.addColorStop(0, 'rgba(255,240,210,0.92)'); g.addColorStop(0.25, 'rgba(217,50,56,0.65)'); g.addColorStop(1, 'rgba(217,50,56,0)');
      ctx.strokeStyle = g; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(x, s.y); ctx.lineTo(x + s.len, s.y); ctx.stroke();
      ctx.fillStyle = '#FFF3D6'; ctx.beginPath(); ctx.arc(x, s.y, 6, 0, Math.PI * 2); ctx.fill();
    });
  }
  render(0); const st = { p: 0 };
  tl.to(st, { p: 1, duration: d, ease: 'power1.out', onUpdate: () => render(st.p) }, t0);
  const vEl = box.querySelector('.cv'), obj = { v: 0 };
  tl.to(obj, { v: 12, duration: Math.min(1.5, d * 0.48), ease: 'power3.out', onUpdate: () => { vEl.textContent = Math.round(obj.v); } }, t0 + 0.08);
}

// 14. MESA DE LUZ 3D
function buildDesk3D(sc, cut, t0, d) {
  sc.classList.add('bg-obsidian');
  const wrap = el('div', 'stage-3d'); wrap.style.background = '#0B0907';
  const plane = el('div', 'desk-plane');
  wrap.appendChild(plane); wrap.appendChild(el('div', 'desk-spot')); sc.appendChild(wrap);
  addDust(sc, t0, d, 20);
  (cut.docs || []).forEach((doc, idx) => {
    const card = el('div', 'plate-folio');
    card.style.left = doc.x + 'px'; card.style.top = doc.y + 'px';
    card.style.width = doc.w + 'px'; card.style.height = doc.h + 'px';
    if (doc.rot) card.style.transform = `rotate(${doc.rot}deg)`;
    const img = el('img'); img.src = `assets/${doc.img}`;
    img.style.filter = doc.bright
      ? 'sepia(0.16) contrast(1.10) brightness(0.96)'
      : (doc.dark ? 'sepia(0.32) contrast(1.15) brightness(0.76)' : 'sepia(0.22) contrast(1.12) brightness(0.88)');
    if (doc.pos) img.style.objectPosition = doc.pos;
    card.appendChild(img);
    const sweep = el('div', 'light-sweep'); card.appendChild(sweep);
    tl.fromTo(sweep, { x: -450 }, { x: 450, duration: d, ease: 'none' }, t0);
    plane.appendChild(card);
    tl.from(card, { y: 45 + idx * 18, opacity: 0, duration: 0.38, ease: 'power3.out' }, t0 + 0.04 + idx * 0.18);
  });
  tl.fromTo(plane,
    { rotateX: cut.rx0 ?? 25, rotateY: cut.ry0 ?? -6, rotateZ: cut.rz0 ?? 2, scale: cut.s0 ?? 1.03, x: cut.x0 ?? 38, y: cut.y0 ?? 18 },
    { rotateX: cut.rx1 ?? 13, rotateY: cut.ry1 ?? 5, rotateZ: cut.rz1 ?? -1.5, scale: cut.s1 ?? 1.15, x: cut.x1 ?? -38, y: cut.y1 ?? -22, duration: d, ease: 'power1.inOut' }, t0);
}

// 15. CONTADOR 3D EN ANILLO ASTROLABIO
function buildCounter3D(sc, cut, t0, d) {
  sc.style.background = 'radial-gradient(circle at center, #1C1610 0%, #060504 75%)';
  const wrap = el('div', 'wrap-3d');
  const ring = el('div', 'card-3d');
  ring.style.cssText = 'position:absolute;width:820px;height:820px;border-radius:50%;border:2px solid rgba(229,185,92,0.28);box-shadow:0 0 80px rgba(229,185,92,0.10), inset 0 0 80px rgba(184,41,47,0.12);';
  ring.innerHTML = `<div style="position:absolute;inset:36px;border-radius:50%;border:1px dashed rgba(229,185,92,0.42);"></div><div style="position:absolute;inset:82px;border-radius:50%;border:1px solid rgba(217,50,56,0.35);"></div>`;
  wrap.appendChild(ring); sc.appendChild(wrap);
  const box = el('div', 'pure-center');
  box.innerHTML = `<div class="pure-mega" style="color:${cut.accent || '#F2ECE1'};text-shadow:0 12px 40px rgba(0,0,0,0.95)"><span class="cv">${cut.from||0}</span>${cut.suffix||''}</div><div class="pure-mono">${cut.label}</div>`;
  sc.appendChild(box);
  addDust(sc, t0, d, 24);
  const vEl = box.querySelector('.cv'), obj = { v: cut.from || 0 };
  tl.fromTo(ring, { rotateX: 52, rotateZ: -35, scale: 0.88 }, { rotateX: 38, rotateZ: 45, scale: 1.08, duration: d, ease: 'none' }, t0);
  tl.to(obj, { v: cut.to, duration: Math.min(1.5, d * 0.54), ease: 'power3.out', onUpdate: () => { vEl.textContent = Math.round(obj.v).toLocaleString('es-ES'); } }, t0 + 0.05);
  tl.to(box, { scale: 1.05, duration: d, ease: 'none' }, t0);
}

// 16. CITA 3D
function buildQuote3D(sc, cut, t0, d) {
  sc.classList.add(cut.light ? 'bg-parchment' : 'bg-obsidian');
  if (cut.light) sc.appendChild(el('div', 'paper-grain'));
  const wrap = el('div', 'wrap-3d');
  const q = el('div', 'quote-pure card-3d', `<div style="font-size:56px;font-style:italic;line-height:1.25;color:${cut.light?'#1A1612':'#F2ECE1'}">${cut.quote}</div><div class="pure-mono" style="font-size:21px;color:${cut.light?'#8F181C':'#E5B95C'}">— ${cut.author}</div>`);
  q.style.maxWidth = '1380px'; q.style.textAlign = 'center'; wrap.appendChild(q); sc.appendChild(wrap);
  if (!cut.light) addDust(sc, t0, d, 20);
  tl.fromTo(q, { rotateY: -9, rotateX: 5, x: -24, opacity: 0 }, { rotateY: 4, rotateX: -2, x: 16, opacity: 1, duration: 0.45, ease: 'power2.out' }, t0 + 0.04);
  tl.to(q, { rotateY: 7, scale: 1.04, duration: Math.max(0.5, d - 0.48), ease: 'none' }, t0 + 0.49);
}

// 17. SELLO 3D
function buildStamp3D(sc, cut, t0, d) {
  sc.classList.add('bg-parchment'); sc.appendChild(el('div', 'paper-grain'));
  const wrap3 = el('div', 'wrap-3d');
  const w = Math.min(1260, Math.max(760, cut.stamp.length * 44));
  const box = el('div', 'card-3d'); box.style.cssText = `position:relative;width:${w}px;height:164px;`;
  box.innerHTML = `<svg viewBox="0 0 ${w} 164" width="${w}" height="164"></svg><div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-family:'Courier Prime',monospace;font-size:${cut.size||'42px'};font-weight:700;letter-spacing:5px;color:#8F181C;transform:rotate(-2.0deg);text-align:center;">${cut.stamp}</div>`;
  wrap3.appendChild(box); sc.appendChild(wrap3);
  const s = box.querySelector('svg'), r = rough.svg(s);
  s.appendChild(r.rectangle(16, 16, w-32, 132, { stroke: '#8F181C', strokeWidth: 5.5, roughness: 2.4, seed: cut.id*5 }));
  s.appendChild(r.rectangle(28, 26, w-56, 112, { stroke: '#8F181C', strokeWidth: 2, roughness: 2.2, seed: cut.id*5+1 }));
  tl.fromTo(box, { scale: 1.85, rotateX: 26, opacity: 0 }, { scale: 1.0, rotateX: 4, opacity: 1, duration: 0.34, ease: 'power4.out' }, t0 + 0.04);
  tl.to(box, { scale: 1.06, rotateY: 5, duration: Math.max(0.4, d - 0.38), ease: 'none' }, t0 + 0.38);
}

// 18. TIPOGRAFIA 3D CENTRADA
function buildKinetic3D(sc, cut, t0, d) {
  sc.style.background = cut.crimson
    ? 'radial-gradient(circle at center, #261010 0%, #070404 75%)'
    : 'radial-gradient(circle at center, #1C1510 0%, #060504 75%)';
  const wrap = el('div', 'wrap-3d');
  const box = el('div', 'k3d-box card-3d');
  const rTop = el('div', 'k3d-rule');
  const txt = el('div', 'pure-title', cut.text);
  txt.style.textShadow = '0 14px 44px rgba(0,0,0,0.96)';
  if (cut.size) txt.style.fontSize = cut.size;
  if (cut.color) txt.style.color = cut.color;
  const rBot = el('div', 'k3d-rule');
  box.appendChild(rTop); box.appendChild(txt); box.appendChild(rBot);
  if (cut.sub) { const sb = el('div', 'pure-mono', cut.sub); sb.style.marginTop = '14px'; sb.style.opacity = '0'; box.appendChild(sb); tl.to(sb, { opacity: 0.92, y: -4, duration: 0.55, ease: 'power2.out' }, t0 + Math.min(2.4, d * 0.34)); }
  wrap.appendChild(box); sc.appendChild(wrap);
  addDust(sc, t0, d, 26, cut.crimson ? 'rgba(217,50,56,0.48)' : 'rgba(229,185,92,0.40)');
  tl.fromTo([rTop, rBot], { scaleX: 0, opacity: 0 }, { scaleX: 1, opacity: 0.85, duration: 0.55, ease: 'power2.out' }, t0 + 0.06);
  tl.fromTo(box, { opacity: 0, z: -110, rotateX: 14, y: 16 }, { opacity: 1, z: 0, rotateX: 0, y: 0, duration: 0.36, ease: 'power2.out' }, t0 + 0.03);
  tl.fromTo(box, { scale: 0.96 }, { scale: 1.05, rotateY: 4, duration: d, ease: 'none' }, t0);
}

// 19. CARTELA FINAL
function buildTitleCard(sc, cut, t0, d) {
  sc.style.background = '#090706';
  const img = el('img'); img.src = `assets/${cut.img}`;
  img.style.cssText = 'position:absolute;inset:-6%;width:112%;height:112%;object-fit:cover;opacity:0.26;filter:sepia(0.45) contrast(1.2);';
  sc.appendChild(img);
  const scrim = el('div'); scrim.style.cssText = 'position:absolute;inset:0;background:radial-gradient(circle at center, rgba(8,7,6,0.70) 0%, rgba(8,7,6,0.42) 55%, rgba(8,7,6,0.92) 100%);';
  sc.appendChild(scrim);
  const box = el('div', 'pure-center');
  box.innerHTML = `<div class="pure-title" style="font-size:94px;letter-spacing:5px;text-align:center;text-shadow:0 8px 36px rgba(0,0,0,0.95)">${cut.title}</div><div class="pure-mono" style="margin-top:26px;text-shadow:0 4px 18px rgba(0,0,0,0.95)">${cut.sub}</div>`;
  sc.appendChild(box);
  addDust(sc, t0, d, 24);
  tl.fromTo(img, { scale: 1.0 }, { scale: 1.12, duration: d, ease: 'none' }, t0);
  tl.from(box.children, { y: 20, opacity: 0, duration: 0.7, stagger: 0.25, ease: 'power2.out' }, t0 + 0.15);
  tl.to('#root', { opacity: 0, duration: 1.1, ease: 'power1.in' }, t0 + d - 1.15);
}

window.CUTS.forEach((cut, idx) => {
  const sc = el('div', 'scene'); sc.id = 'c' + cut.id; stage.appendChild(sc);
  const t0 = cut.t0, t1 = cut.t1, d = Math.max(1.8, t1 - t0);
  const lightVig = cut.type === 'stamp3d' || (cut.type === 'quote3d' && cut.light);
  tl.set('#vig', { opacity: lightVig ? 0.28 : 0.85 }, t0);
  tl.set(sc, { opacity: 1 }, t0);
  if (idx < window.CUTS.length - 1) tl.to(sc, { opacity: 0, duration: 0.16 }, t1 - 0.16);

  const builders = {
    map3d: buildMap3D, timeline3d: buildTimeline3D, stone3d: buildStone3D,
    epigraph3d: buildEpigraph3D, bars3d: buildBars3D, dna3d: buildDNA3D,
    scope: buildScope, bio3d: buildBio3D, climate3d: buildClimate3D,
    caravan3d: buildCaravan3D, maritime_hub3d: buildMaritimeHub3D,
    siege3d: buildSiege3D, fleet3d: buildFleet3D, desk3d: buildDesk3D,
    counter3d: buildCounter3D, quote3d: buildQuote3D, stamp3d: buildStamp3D,
    kinetic3d: buildKinetic3D, title_card: buildTitleCard
  };
  if (builders[cut.type]) builders[cut.type](sc, cut, t0, d);
});
tl.to('#root', { opacity: 0, duration: 0.05 }, window.TOTAL_DUR);
