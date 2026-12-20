window.__timelines = window.__timelines || {};
const tl = gsap.timeline({ paused: true });
window.__timelines["root"] = tl;

if (!document.getElementById('a3-v8-styles')) {
  const st = document.createElement('style');
  st.id = 'a3-v8-styles';
  st.textContent = `
    .wrap-3d { position:absolute; inset:0; perspective:1450px; overflow:hidden; display:flex; align-items:center; justify-content:center; }
    .card-3d { transform-style:preserve-3d; will-change:transform; }
    .cap-mono { position:absolute; bottom:46px; left:0; right:0; text-align:center; font-family:'Courier Prime',monospace; font-size:22px; letter-spacing:5px; color:#E5B95C; text-shadow:0 3px 14px rgba(0,0,0,0.98), 0 0 10px rgba(0,0,0,0.9); z-index:25; }
    .top-mono { position:absolute; top:48px; left:0; right:0; text-align:center; font-family:'Courier Prime',monospace; font-size:22px; letter-spacing:5px; color:#E5B95C; text-shadow:0 3px 14px rgba(0,0,0,0.98), 0 0 10px rgba(0,0,0,0.9); z-index:25; }
    .k3d-box { display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; max-width:1480px; padding:0 80px; }
    .k3d-box .pure-title { text-align:center !important; line-height:1.15; margin:0 auto; }
    .k3d-rule { width:260px; height:2px; background:linear-gradient(90deg, rgba(229,185,92,0) 0%, #E5B95C 50%, rgba(229,185,92,0) 100%); margin:24px auto; }
    .triage-grid { display:flex; gap:30px; width:1540px; justify-content:center; align-items:stretch; }
    .triage-card { flex:1; background:linear-gradient(180deg, rgba(28,22,18,0.96) 0%, rgba(12,9,7,0.98) 100%); border:1px solid rgba(200,155,60,0.34); padding:40px 32px; border-radius:6px; box-shadow:0 20px 44px rgba(0,0,0,0.88); display:flex; flex-direction:column; justify-content:space-between; }
    .triage-card.active { border-color:#D93238; box-shadow:0 0 38px rgba(217,50,56,0.26), 0 22px 48px rgba(0,0,0,0.92); }
  `;
  document.head.appendChild(st);
}

const stage = document.getElementById('stage');
const mergedLand = topojson.merge(window.WORLD_TOPO_50M, window.WORLD_TOPO_50M.objects.countries.geometries);
const graticuleData = d3.geoGraticule().step([2, 2])();

function el(tag, cls, html) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (html !== undefined) n.innerHTML = html;
  return n;
}

// 1. MAPA 3D v8.2 FAST: BASE 50M EN <CANVAS>
function buildMap3D(sc, cut, t0, d) {
  const W = 2400, H = 1600;
  const s3d = el('div', 'stage-3d');
  const pl = el('div', 'plane-3d');

  const cvs = document.createElement('canvas');
  cvs.width = W; cvs.height = H; cvs.className = 'map-layer';
  const svgEl = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svgEl.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svgEl.setAttribute('class', 'map-layer');
  pl.appendChild(cvs); pl.appendChild(svgEl);
  s3d.appendChild(pl); sc.appendChild(s3d);

  const proj = d3.geoMercator().center(cut.center).scale(cut.scale).translate([W / 2, H / 2]);
  const ctx = cvs.getContext('2d');
  const pathCtx = d3.geoPath(proj, ctx);

  const oc = ctx.createRadialGradient(W/2, H/2, 60, W/2, H/2, W*0.56);
  oc.addColorStop(0, cut.night ? '#101B29' : '#192836');
  oc.addColorStop(1, '#05080C');
  ctx.fillStyle = oc; ctx.fillRect(0, 0, W, H);

  ctx.beginPath(); pathCtx(graticuleData);
  ctx.strokeStyle = 'rgba(200,155,60,0.08)'; ctx.lineWidth = 1.1; ctx.stroke();
  ctx.strokeStyle = 'rgba(200,155,60,0.04)'; ctx.lineWidth = 1.0;
  for (let a = 0; a < 16; a++) {
    const ang = a * Math.PI / 8;
    ctx.beginPath(); ctx.moveTo(W/2, H/2);
    ctx.lineTo(W/2 + Math.cos(ang)*2200, H/2 + Math.sin(ang)*2200);
    ctx.stroke();
  }

  ctx.lineJoin = 'round';
  ctx.beginPath(); pathCtx(mergedLand);
  ctx.strokeStyle = 'rgba(74,110,138,0.12)'; ctx.lineWidth = 28; ctx.stroke();
  ctx.strokeStyle = 'rgba(94,133,163,0.19)'; ctx.lineWidth = 13; ctx.stroke();
  ctx.save(); ctx.translate(6, 9);
  ctx.beginPath(); pathCtx(mergedLand);
  ctx.fillStyle = 'rgba(4,6,8,0.65)'; ctx.fill(); ctx.restore();
  ctx.beginPath(); pathCtx(mergedLand);
  ctx.fillStyle = cut.night ? '#1B1612' : '#261F17'; ctx.fill();
  ctx.strokeStyle = '#C8B088'; ctx.lineWidth = 1.7; ctx.stroke();

  const svg = d3.select(svgEl);
  const defs = svg.append('defs');
  const hid = `ht_${cut.id}`;
  const ht = defs.append('radialGradient').attr('id', hid);
  ht.append('stop').attr('offset', '0%').attr('stop-color', '#E0343B').attr('stop-opacity', '0.70');
  ht.append('stop').attr('offset', '58%').attr('stop-color', '#9E1C20').attr('stop-opacity', '0.26');
  ht.append('stop').attr('offset', '100%').attr('stop-color', '#9E1C20').attr('stop-opacity', '0');

  if (cut.outbreak) {
    cut.outbreak.forEach((ll, idx) => {
      const [bx, by] = proj(ll);
      const st = t0 + 0.18 + idx * (d * 0.10);
      const bloom = svg.append('circle').attr('cx', bx).attr('cy', by).attr('r', 12).attr('fill', `url(#${hid})`).attr('opacity', 0);
      tl.to(bloom.node(), { attr: { r: cut.bloomR || 80 }, opacity: 0.90, duration: 1.3, ease: 'power2.out' }, st);
    });
  }

  const routeList = cut.routes || (cut.route ? [cut.route] : []);
  const lineGen = d3.line().x(p => proj(p)[0]).y(p => proj(p)[1]).curve(d3.curveCatmullRom.alpha(0.5));
  const rdTotal = Math.max(1.2, Math.min(d * (cut.routeRatio || 0.64), d - 1.1));
  routeList.forEach((pts, ri) => {
    const dStr = lineGen(pts);
    const rG = svg.append('g').attr('opacity', 0);
    const pGlow = rG.append('path').attr('d', dStr).attr('fill', 'none').attr('stroke', '#C92A30').attr('stroke-width', 18).attr('stroke-linecap', 'round').attr('opacity', 0.28);
    const pMain = rG.append('path').attr('d', dStr).attr('fill', 'none').attr('stroke', '#D93238').attr('stroke-width', 5.5).attr('stroke-linecap', 'round');
    const pCore = rG.append('path').attr('d', dStr).attr('fill', 'none').attr('stroke', '#FFF1D6').attr('stroke-width', 1.6).attr('stroke-linecap', 'round').attr('opacity', 0.85);
    const tip = rG.append('circle').attr('r', 8).attr('fill', '#FFF5E0').attr('stroke', '#FF4D54').attr('stroke-width', 3.2);
    const len = pMain.node().getTotalLength();
    [pGlow, pMain, pCore].forEach(p => p.attr('stroke-dasharray', len).attr('stroke-dashoffset', len));
    const st = t0 + 0.24 + (routeList.length > 1 ? ri * (rdTotal * 0.18) : 0);
    const durR = routeList.length > 1 ? rdTotal * 0.72 : rdTotal;
    const prog = { v: 0 };
    tl.set(rG.node(), { opacity: 1 }, st);
    tl.to([pGlow.node(), pMain.node(), pCore.node()], { strokeDashoffset: 0, duration: durR, ease: 'power1.inOut' }, st);
    tl.to(prog, { v: 1, duration: durR, ease: 'power1.inOut', onUpdate: () => {
      const pt = pMain.node().getPointAtLength(prog.v * len);
      tip.attr('cx', pt.x).attr('cy', pt.y);
    } }, st);
  });

  (cut.cities || []).forEach((ct, ci) => {
    const [x, y] = proj(ct.ll);
    const g = svg.append('g').attr('opacity', 0);
    g.append('circle').attr('cx', x).attr('cy', y).attr('r', ct.hit ? 9 : 7.5).attr('fill', ct.hit ? '#FF4D54' : '#D93238').attr('stroke', '#F2ECE1').attr('stroke-width', 2.4);
    const tw = Math.max(120, ct.name.length * 16 + 34);
    const ox = ct.ox !== undefined ? ct.ox : 24, oy = ct.oy !== undefined ? ct.oy : -34;
    const bx = ox < 0 ? x + ox - tw : x + ox, by = y + oy;
    g.append('line').attr('x1', x).attr('y1', y).attr('x2', ox < 0 ? bx + tw : bx).attr('y2', by + 20).attr('stroke', '#E5B95C').attr('stroke-width', 1.6);
    g.append('rect').attr('x', bx).attr('y', by).attr('width', tw).attr('height', 40).attr('rx', 4).attr('fill', 'rgba(8,11,15,0.93)').attr('stroke', ct.hit ? 'rgba(255,95,95,0.85)' : 'rgba(229,185,92,0.75)').attr('stroke-width', 1.5);
    g.append('text').attr('x', bx + 17).attr('y', by + 27).attr('fill', '#F2ECE1').attr('font-family', 'Courier Prime').attr('font-size', '23px').attr('font-weight', '700').text(ct.name);
    const delay = ct.delay !== undefined ? ct.delay : Math.min(d - 0.9, 0.16 + ci * 0.42);
    tl.to(g.node(), { opacity: 1, duration: 0.34 }, t0 + delay);
  });

  if (cut.topBanner) sc.appendChild(el('div', 'top-mono', cut.topBanner));
  if (cut.botBanner) sc.appendChild(el('div', 'cap-mono', cut.botBanner));
  tl.fromTo(pl,
    { rotateX: 24, rotateZ: -2.4, scale: 1.02, x: -34, y: 16 },
    { rotateX: 13, rotateZ: 1.6, scale: 1.12, x: 34, y: -22, duration: d, ease: 'power1.inOut' }, t0);
}

// 2. MESA DE LUZ 3D v8.2 (ENTRADA INMEDIATA, SIN FRAMES OSCUROS)
function buildDesk3D(sc, cut, t0, d) {
  sc.classList.add('bg-obsidian');
  const s3d = el('div', 'stage-3d');
  const dp = el('div', 'desk-plane');
  cut.docs.forEach((doc, di) => {
    const pf = el('div', 'plate-folio');
    pf.style.cssText = `left:${doc.x}px;top:${doc.y}px;width:${doc.w}px;height:${doc.h}px;transform:rotate(${doc.rot||0}deg) translateZ(${di*20}px);`;
    const im = el('img');
    im.src = `assets/clean/${doc.img}`;
    if (doc.pos) im.style.objectPosition = doc.pos;
    pf.appendChild(im); dp.appendChild(pf);
    tl.fromTo(pf, { opacity: 0.25, y: 18, scale: 0.98 }, { opacity: 1, y: 0, scale: 1, duration: 0.35, ease: 'power2.out' }, t0 + di * 0.18);
    tl.fromTo(im, { scale: 1.01 }, { scale: 1.06, duration: d, ease: 'none' }, t0);
  });
  s3d.appendChild(dp); s3d.appendChild(el('div', 'desk-spot')); sc.appendChild(s3d);
  if (cut.topBanner) sc.appendChild(el('div', 'top-mono', cut.topBanner));
  if (cut.botBanner) sc.appendChild(el('div', 'cap-mono', cut.botBanner));
  tl.fromTo(dp,
    { rotateX: 12, rotateY: -2.0, rotateZ: 0.6, scale: 0.98, x: 16, y: 8 },
    { rotateX: 5, rotateY: 1.6, rotateZ: -0.5, scale: 1.03, x: -16, y: -8, duration: d, ease: 'power1.inOut' }, t0);
}

// 3. CONJUNCION PLANETARIA 1345
function buildConjunction3D(sc, cut, t0, d) {
  sc.classList.add('bg-obsidian');
  sc.appendChild(el('div', 'top-mono', 'DICTAMEN DE PARÍS · CONJUNCIÓN DE 1345'));
  const wrap = el('div', 'wrap-3d');
  const card = el('div', 'card-3d');
  const svgEl = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svgEl.setAttribute('viewBox', '0 0 1520 660'); svgEl.setAttribute('width', '1520'); svgEl.setAttribute('height', '660');
  card.appendChild(svgEl); wrap.appendChild(card); sc.appendChild(wrap);
  sc.appendChild(el('div', 'cap-mono', 'VAPORES TÓXICOS DESDE LA TIERRA Y EL MAR'));

  const svg = d3.select(svgEl);
  svg.append('rect').attr('width', 1520).attr('height', 660).attr('fill', 'rgba(9,12,18,0.92)').attr('stroke', 'rgba(200,155,60,0.34)').attr('stroke-width', 2).attr('rx', 10);
  const cx = 760, cy = 540;
  [160, 270, 380, 480].forEach(r => {
    svg.append('circle').attr('cx', cx).attr('cy', cy).attr('r', r).attr('fill', 'none').attr('stroke', '#E5B95C').attr('stroke-opacity', 0.22).attr('stroke-dasharray', '6 8');
  });
  const beam = svg.append('line').attr('x1', cx).attr('y1', 55).attr('x2', cx).attr('y2', cy).attr('stroke', '#FF4D54').attr('stroke-width', 4).attr('opacity', 0);
  tl.to(beam.node(), { opacity: 0.78, duration: 0.8, ease: 'power2.out' }, t0 + d * 0.34);

  svg.append('circle').attr('cx', cx).attr('cy', cy).attr('r', 56).attr('fill', '#1D3347').attr('stroke', '#C8B088').attr('stroke-width', 2.4);
  svg.append('text').attr('x', cx).attr('y', cy + 7).attr('text-anchor', 'middle').attr('fill', '#F2ECE1').attr('font-family', 'Courier Prime').attr('font-size', '18px').attr('font-weight', '700').text('TIERRA');

  const planets = [
    { name: 'MARTE',   r: 220, col: '#D93238', sz: 18, a0: -38, a1: 0 },
    { name: 'JÚPITER', r: 330, col: '#E5B95C', sz: 24, a0:  42, a1: 0 },
    { name: 'SATURNO', r: 440, col: '#B59B72', sz: 22, a0: -26, a1: 0, ring: true },
  ];
  planets.forEach((pl, pi) => {
    const g = svg.append('g');
    g.append('circle').attr('r', pl.sz).attr('fill', pl.col).attr('stroke', '#F2ECE1').attr('stroke-width', 2);
    if (pl.ring) g.append('ellipse').attr('rx', 38).attr('ry', 10).attr('fill', 'none').attr('stroke', '#E5B95C').attr('stroke-width', 2.4);
    g.append('text').attr('x', 46).attr('y', 7).attr('fill', '#F2ECE1').attr('font-family', 'Courier Prime').attr('font-size', '21px').attr('font-weight', '700').text(pl.name);
    const pr = { deg: pl.a0 };
    const upd = () => {
      const rad = (pr.deg - 90) * Math.PI / 180;
      g.attr('transform', `translate(${cx + Math.cos(rad)*pl.r},${cy + Math.sin(rad)*pl.r})`);
    };
    upd();
    tl.to(pr, { deg: pl.a1, duration: d * 0.44, ease: 'power2.inOut', onUpdate: upd }, t0 + 0.12 + pi * 0.12);
  });
  tl.fromTo(card, { rotateX: 9, scale: 0.96 }, { rotateX: 3, scale: 1.03, duration: d, ease: 'power1.inOut' }, t0);
}

// 4. REMEDIOS MEDIEVALES CONTRA LOS MIASMAS
function buildRemedies3D(sc, cut, t0, d) {
  sc.classList.add('bg-obsidian');
  sc.appendChild(el('div', 'top-mono', cut.header || 'MEDICINA DEL SIGLO XIV · REMEDIOS CONTRA EL AIRE'));
  const wrap = el('div', 'wrap-3d');
  const grid = el('div', 'triage-grid');
  const cards = [
    { k: 'I',   title: 'AROMAS Y FUEGO', meta: 'PLAZAS Y CÁMARAS', stat: 'ENEBRO', sub: 'Y ROMERO EN LLAMAS', desc: 'Quemar maderas aromáticas para purificar las nubes de miasma.' },
    { k: 'II',  title: 'FLORES Y SANGRÍAS', meta: 'HUMORES CORRUPTOS', stat: 'SANGRÍA', sub: 'ESPECIAS JUNTO AL ROSTRO', desc: 'Ramilletes perfumados y extracciones de sangre para limpiar el cuerpo.' },
    { k: 'III', title: 'REMEDIOS EXTREMOS', meta: 'BOTICA DESESPERADA', stat: 'TRIACA', sub: 'CEBOLLA · ESMERALDA · VÍBORA', desc: 'Emplastos cocidos, gemas molidas y costosas mezclas de hierbas.' },
  ];
  cards.forEach((c, idx) => {
    const isHi = cut.focus === idx;
    const isAct = cut.focus === undefined || isHi;
    const cd = el('div', 'triage-card' + (isHi ? ' active' : ''));
    cd.style.opacity = isAct ? '1' : '0.32';
    cd.innerHTML = `
      <div>
        <div style="font-family:'Courier Prime',monospace;font-size:20px;letter-spacing:5px;color:${isHi?'#FF5E65':'#E5B95C'}">REMEDIO ${c.k}</div>
        <div style="font-size:40px;font-weight:700;margin-top:12px;color:#F2ECE1">${c.title}</div>
        <div style="font-family:'Courier Prime',monospace;font-size:18px;letter-spacing:3px;color:#C8B088;margin-top:12px">${c.meta}</div>
        <div style="height:2px;width:80px;background:${isHi?'#D93238':'rgba(229,185,92,0.45)'};margin:22px 0"></div>
        <div style="font-size:23px;line-height:1.45;color:#DFD6C5">${c.desc}</div>
      </div>
      <div style="margin-top:30px">
        <div style="font-family:'Libre Baskerville',serif;font-size:58px;font-weight:700;color:${isHi?'#D93238':'#E5B95C'};line-height:1">${c.stat}</div>
        <div style="font-family:'Courier Prime',monospace;font-size:17px;letter-spacing:3px;color:#C8B088;margin-top:10px">${c.sub}</div>
      </div>`;
    grid.appendChild(cd);
    tl.fromTo(cd, { y: 18, opacity: isAct ? 0.35 : 0.15 }, { y: 0, opacity: isAct ? 1 : 0.32, duration: 0.38, ease: 'power2.out' }, t0 + idx * 0.10);
    if (isHi) tl.fromTo(cd, { scale: 0.98 }, { scale: 1.03, duration: d, ease: 'power1.inOut' }, t0);
  });
  wrap.appendChild(grid); sc.appendChild(wrap);
  if (cut.label) sc.appendChild(el('div', 'cap-mono', cut.label));
}

// 5. CIRCULO DE PENITENCIA DE FLAGELANTES
function buildFlagellants3D(sc, cut, t0, d) {
  sc.classList.add('bg-obsidian');
  sc.appendChild(el('div', 'top-mono', 'PLAZA PÚBLICA · RITUAL DE PENITENCIA, 1349'));
  const wrap = el('div', 'wrap-3d');
  const card = el('div', 'card-3d');
  const svgEl = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svgEl.setAttribute('viewBox', '0 0 1440 620'); svgEl.setAttribute('width', '1440'); svgEl.setAttribute('height', '620');
  card.appendChild(svgEl); wrap.appendChild(card); sc.appendChild(wrap);
  sc.appendChild(el('div', 'cap-mono', 'TÚNICAS OSCURAS · CRUCES ROJAS · LÁTIGOS CON PUNTAS DE HIERRO'));

  const svg = d3.select(svgEl);
  svg.append('rect').attr('width', 1440).attr('height', 620).attr('fill', 'rgba(12,9,8,0.92)').attr('stroke', 'rgba(200,155,60,0.34)').attr('stroke-width', 2).attr('rx', 10);
  const cx = 720, cy = 310, R = 215;
  svg.append('circle').attr('cx', cx).attr('cy', cy).attr('r', R + 32).attr('fill', 'none').attr('stroke', 'rgba(200,155,60,0.22)').attr('stroke-width', 2).attr('stroke-dasharray', '8 10');
  const ring = svg.append('circle').attr('cx', cx).attr('cy', cy).attr('r', R).attr('fill', 'rgba(158,28,32,0.12)').attr('stroke', '#9E1C20').attr('stroke-width', 3);
  const len = 2 * Math.PI * R;
  ring.attr('stroke-dasharray', len).attr('stroke-dashoffset', len);
  tl.to(ring.node(), { strokeDashoffset: 0, duration: d * 0.42, ease: 'power2.inOut' }, t0 + 0.15);

  for (let i = 0; i < 16; i++) {
    const ang = (i / 16) * Math.PI * 2 - Math.PI / 2;
    const x = cx + Math.cos(ang) * R, y = cy + Math.sin(ang) * R;
    const g = svg.append('g').attr('transform', `translate(${x},${y})`).attr('opacity', 0);
    g.append('circle').attr('r', 12).attr('fill', '#1A1512').attr('stroke', '#E5B95C').attr('stroke-width', 2);
    g.append('line').attr('x1', -5).attr('y1', 0).attr('x2', 5).attr('y2', 0).attr('stroke', '#D93238').attr('stroke-width', 2.4);
    g.append('line').attr('x1', 0).attr('y1', -6).attr('x2', 0).attr('y2', 6).attr('stroke', '#D93238').attr('stroke-width', 2.4);
    tl.to(g.node(), { opacity: 1, duration: 0.30 }, t0 + 0.18 + i * 0.12);
  }
  const mid = svg.append('g').attr('opacity', 0);
  mid.append('text').attr('x', cx).attr('y', cy - 10).attr('text-anchor', 'middle').attr('fill', '#F2ECE1').attr('font-family', 'Libre Baskerville').attr('font-size', '38px').attr('font-weight', '700').text('CÍRCULO DE PENITENCIA');
  mid.append('text').attr('x', cx).attr('y', cy + 32).attr('text-anchor', 'middle').attr('fill', '#FF5E65').attr('font-family', 'Courier Prime').attr('font-size', '21px').attr('font-weight', '700').text('33 DÍAS · ADOQUINES CUBIERTOS DE SANGRE');
  tl.to(mid.node(), { opacity: 1, duration: 0.55 }, t0 + d * 0.28);
  tl.fromTo(card, { rotateX: 11, scale: 0.96 }, { rotateX: 4, scale: 1.03, duration: d, ease: 'power1.inOut' }, t0);
}

// 6. LINEA DE TIEMPO / PILARES 3D
function buildTimeline3D(sc, cut, t0, d) {
  sc.classList.add('bg-obsidian');
  sc.appendChild(el('div', 'top-mono', cut.header || 'COLAPSO DEL ORDEN SOCIAL'));
  const wrap = el('div', 'wrap-3d');
  const box = el('div', 'card-3d');
  box.style.cssText = 'width:1540px;height:400px;position:relative;';
  const axis = el('div'); axis.style.cssText = 'position:absolute;left:80px;right:80px;top:200px;height:3px;background:linear-gradient(90deg, rgba(229,185,92,0.18), #E5B95C, rgba(217,50,56,0.92));transform-origin:left center;';
  box.appendChild(axis);
  const items = cut.items || [];
  const lastFrac = Math.min(0.54, Math.max(0.40, (d - 2.2) / d));
  items.forEach(([yr, lbl], idx) => {
    const frac = items.length > 1 ? idx / (items.length - 1) : 0.5;
    const x = 140 + frac * 1260;
    const nd = el('div'); nd.style.cssText = `position:absolute;left:${x}px;top:186px;width:30px;height:30px;margin-left:-15px;border-radius:50%;background:#D93238;border:3px solid #F2ECE1;`;
    const yt = el('div', '', yr); yt.style.cssText = `position:absolute;left:${x-180}px;top:114px;width:360px;text-align:center;font-family:'Libre Baskerville',serif;font-size:40px;font-weight:700;color:#F2ECE1;`;
    const lb = el('div', '', lbl); lb.style.cssText = `position:absolute;left:${x-180}px;top:236px;width:360px;text-align:center;font-family:'Courier Prime',monospace;font-size:21px;letter-spacing:4px;color:#E5B95C;`;
    box.appendChild(nd); box.appendChild(yt); box.appendChild(lb);
    const delay = 0.16 + frac * (d * lastFrac);
    tl.from([nd, yt, lb], { opacity: 0, y: 16, duration: 0.36, ease: 'power2.out' }, t0 + delay);
  });
  wrap.appendChild(box); sc.appendChild(wrap);
  tl.from(axis, { scaleX: 0, duration: d * lastFrac + 0.30, ease: 'power2.inOut' }, t0 + 0.10);
  tl.fromTo(box, { rotateX: 10, scale: 0.96 }, { rotateX: 3, scale: 1.03, duration: d, ease: 'power1.inOut' }, t0);
}

// 7. CONTADOR NUMERICO v8.2 (FIX: OPACITY EN 0.25s, NO EN TODA LA DURACION d)
function buildCounter3D(sc, cut, t0, d) {
  sc.classList.add('bg-obsidian');
  const wrap = el('div', 'wrap-3d');
  const box = el('div', 'k3d-box');
  const num = el('div', 'pure-mega', String(cut.from || 0) + (cut.suffix || ''));
  if (cut.color) num.style.color = cut.color;
  const sub = el('div', 'pure-mono', cut.label || '');
  box.appendChild(num); box.appendChild(sub); wrap.appendChild(box); sc.appendChild(wrap);
  const obj = { v: cut.from || 0 };
  tl.fromTo(box, { opacity: 0.25 }, { opacity: 1, duration: 0.25, ease: 'power2.out' }, t0);
  tl.fromTo(box, { scale: 0.94 }, { scale: 1.04, duration: d, ease: 'none' }, t0);
  tl.to(obj, { v: cut.to, duration: Math.min(1.8, d * 0.48), ease: 'power2.out', onUpdate: () => {
    num.textContent = Math.round(obj.v).toLocaleString('es-ES') + (cut.suffix || '');
  } }, t0 + 0.08);
}

// 8. CITA / BULA HISTORICA
function buildQuote3D(sc, cut, t0, d) {
  sc.classList.add(cut.light ? 'bg-parchment' : 'bg-obsidian');
  if (cut.light) sc.appendChild(el('div', 'paper-grain'));
  const wrap = el('div', 'pure-center');
  const q = el('div', 'quote-pure');
  q.innerHTML = `
    <div style="font-size:${cut.size||'50px'};line-height:1.34;color:${cut.light?'#1A1612':'#F2ECE1'};font-style:italic">${cut.quote}</div>
    <div style="font-family:'Courier Prime',monospace;font-size:22px;letter-spacing:5px;color:${cut.light?'#8C1D22':'#E5B95C'};margin-top:34px">${cut.author || ''}</div>`;
  wrap.appendChild(q); sc.appendChild(wrap);
  tl.fromTo(q, { opacity: 0.25, y: 16 }, { opacity: 1, y: 0, duration: 0.42, ease: 'power2.out' }, t0);
  tl.fromTo(q, { scale: 0.98 }, { scale: 1.02, duration: d, ease: 'none' }, t0);
}

// 9. SELLO EN PERGAMINO v8.2 (FIX: ENTRADA INMEDIATA EN t0, CERO FLASH BEIGE VACIO)
function buildStamp3D(sc, cut, t0, d) {
  sc.classList.add('bg-parchment');
  sc.appendChild(el('div', 'paper-grain'));
  const wrap = el('div', 'wrap-3d');
  const st = el('div', 'card-3d');
  const txt = cut.stamp || '';
  const fsz = parseInt(String(cut.size || '46').replace('px', ''), 10);
  const w = Math.min(1560, Math.max(820, txt.length * (fsz * 0.65 + 6) + 120));
  st.style.cssText = `width:${w}px;padding:42px 52px;border:5px solid #9E1C20;color:#9E1C20;font-family:'Courier Prime',monospace;font-size:${fsz}px;font-weight:700;letter-spacing:5px;text-align:center;background:rgba(245,239,224,0.92);box-shadow:0 20px 44px rgba(30,20,10,0.24);transform:rotate(-2.0deg);`;
  st.textContent = txt;
  if (cut.sub) {
    const sb = el('div', '', cut.sub);
    sb.style.cssText = 'font-size:21px;letter-spacing:5px;color:#3A2C1D;margin-top:16px;';
    st.appendChild(sb);
  }
  wrap.appendChild(st); sc.appendChild(wrap);
  tl.fromTo(st, { opacity: 0.35, scale: 1.18 }, { opacity: 1, scale: 1.0, duration: 0.24, ease: 'power3.out' }, t0);
  tl.to(st, { scale: 1.03, duration: Math.max(0.5, d - 0.24), ease: 'none' }, t0 + 0.24);
}

// 10. TITULAR CINETICO 3D (SOPORTA DOBLE TIEMPO PARA EL CIERRE FILOSOFICO)
function buildKinetic3D(sc, cut, t0, d) {
  sc.classList.add('bg-obsidian');
  const wrap = el('div', 'wrap-3d');
  const box = el('div', 'k3d-box');
  const rTop = el('div', 'k3d-rule');
  const txt = el('div', 'pure-title', cut.text);
  txt.style.textShadow = '0 10px 30px rgba(0,0,0,0.94)';
  if (cut.size) txt.style.fontSize = cut.size;
  if (cut.color) txt.style.color = cut.color;
  const rBot = el('div', 'k3d-rule');
  box.appendChild(rTop); box.appendChild(txt); box.appendChild(rBot);
  if (cut.secondLine) {
    const s2 = el('div', 'pure-title', cut.secondLine);
    s2.style.cssText = 'font-size:62px;color:#F2ECE1;margin-top:18px;opacity:0;text-shadow:0 10px 30px rgba(0,0,0,0.96);';
    box.appendChild(s2);
    tl.to(s2, { opacity: 1, y: -6, duration: 0.45, ease: 'power2.out' }, t0 + (cut.secondDelay || 2.3));
  } else if (cut.sub) {
    const sb = el('div', 'pure-mono', cut.sub);
    sb.style.marginTop = '12px'; sb.style.opacity = '0';
    box.appendChild(sb);
    tl.to(sb, { opacity: 0.94, y: -4, duration: 0.45, ease: 'power2.out' }, t0 + Math.min(1.6, d * 0.28));
  }
  wrap.appendChild(box); sc.appendChild(wrap);
  tl.fromTo([rTop, rBot], { scaleX: 0.15, opacity: 0.2 }, { scaleX: 1, opacity: 0.85, duration: 0.40, ease: 'power2.out' }, t0);
  tl.fromTo(box, { opacity: 0.30, z: -70, rotateX: 8, y: 10 }, { opacity: 1, z: 0, rotateX: 0, y: 0, duration: 0.26, ease: 'power2.out' }, t0);
  tl.fromTo(box, { scale: 0.97 }, { scale: 1.04, duration: d, ease: 'none' }, t0);
}

// 11. CARTELA FINAL (4.0s cola sinfonica + fundido limpio a negro)
function buildTitleCard(sc, cut, t0, d) {
  sc.style.background = '#090706';
  const img = el('img'); img.src = `assets/clean/${cut.img}`;
  img.style.cssText = 'position:absolute;inset:-6%;width:112%;height:112%;object-fit:cover;opacity:0.30;';
  sc.appendChild(img);
  const scrim = el('div'); scrim.style.cssText = 'position:absolute;inset:0;background:radial-gradient(circle at center, rgba(8,7,6,0.70) 0%, rgba(8,7,6,0.42) 55%, rgba(8,7,6,0.94) 100%);';
  sc.appendChild(scrim);
  const box = el('div', 'pure-center');
  box.innerHTML = `<div class="pure-title" style="font-size:86px;letter-spacing:4px;text-align:center;text-shadow:0 8px 32px rgba(0,0,0,0.95)">${cut.title}</div><div class="pure-mono" style="margin-top:26px;text-shadow:0 4px 16px rgba(0,0,0,0.95)">${cut.sub}</div>`;
  sc.appendChild(box);
  tl.fromTo(img, { scale: 1.0 }, { scale: 1.10, duration: d, ease: 'none' }, t0);
  tl.fromTo(box.children, { y: 14, opacity: 0.2 }, { y: 0, opacity: 1, duration: 0.48, stagger: 0.16, ease: 'power2.out' }, t0);
  tl.to('#root', { opacity: 0, duration: 1.1, ease: 'power1.in' }, Math.max(t0 + 0.5, t0 + d - 1.15));
}

// CROSSFADE REAL SIN PARPADEO A NEGRO ENTRE CORTES
window.CUTS.forEach((cut, idx) => {
  const sc = el('div', 'scene');
  sc.id = 'c' + cut.id;
  sc.style.zIndex = String(idx + 1);
  stage.appendChild(sc);
  const t0 = cut.t0, t1 = cut.t1, d = Math.max(1.8, t1 - t0);
  const lightVig = cut.type === 'stamp3d' || (cut.type === 'quote3d' && cut.light);
  tl.to('#vig', { opacity: lightVig ? 0.28 : 0.84, duration: 0.22 }, t0);

  if (idx === 0) {
    tl.set(sc, { opacity: 1 }, 0);
  } else {
    tl.fromTo(sc, { opacity: 0 }, { opacity: 1, duration: 0.22, ease: 'power1.out' }, t0);
  }
  if (idx < window.CUTS.length - 1) {
    tl.set(sc, { opacity: 0 }, t1 + 0.24);
  }

  const builders = {
    map3d: buildMap3D, desk3d: buildDesk3D, conjunction3d: buildConjunction3D,
    remedies3d: buildRemedies3D, flagellants3d: buildFlagellants3D,
    timeline3d: buildTimeline3D, counter3d: buildCounter3D,
    quote3d: buildQuote3D, stamp3d: buildStamp3D,
    kinetic3d: buildKinetic3D, title_card: buildTitleCard
  };
  if (builders[cut.type]) builders[cut.type](sc, cut, t0, d);
});
tl.to('#root', { opacity: 0, duration: 0.05 }, window.TOTAL_DUR);
