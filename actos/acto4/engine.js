window.__timelines = window.__timelines || {};
const tl = gsap.timeline({ paused: true });
window.__timelines["root"] = tl;

if (!document.getElementById('a4-v8-styles')) {
  const st = document.createElement('style');
  st.id = 'a4-v8-styles';
  st.textContent = `
    .wrap-3d { position:absolute; inset:0; perspective:1450px; overflow:hidden; display:flex; align-items:center; justify-content:center; }
    .card-3d { transform-style:preserve-3d; will-change:transform; }
    .cap-mono { position:absolute; bottom:46px; left:0; right:0; text-align:center; font-family:'Courier Prime',monospace; font-size:22px; letter-spacing:5px; color:#E5B95C; text-shadow:0 3px 14px rgba(0,0,0,0.98), 0 0 10px rgba(0,0,0,0.9); z-index:25; }
    .top-mono { position:absolute; top:48px; left:0; right:0; text-align:center; font-family:'Courier Prime',monospace; font-size:22px; letter-spacing:5px; color:#E5B95C; text-shadow:0 3px 14px rgba(0,0,0,0.98), 0 0 10px rgba(0,0,0,0.9); z-index:25; }
    .k3d-box { display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; max-width:1480px; padding:0 80px; }
    .k3d-box .pure-title { text-align:center !important; line-height:1.15; margin:0 auto; }
    .k3d-rule { width:260px; height:2px; background:linear-gradient(90deg, rgba(229,185,92,0) 0%, #E5B95C 50%, rgba(229,185,92,0) 100%); margin:24px auto; }
    .split-grid { display:flex; gap:40px; width:1500px; justify-content:center; align-items:stretch; }
    .split-card { flex:1; background:linear-gradient(180deg, rgba(28,22,18,0.96) 0%, rgba(12,9,7,0.98) 100%); border:1px solid rgba(200,155,60,0.34); padding:44px 40px; border-radius:6px; box-shadow:0 20px 44px rgba(0,0,0,0.88); display:flex; flex-direction:column; justify-content:space-between; }
    .split-card.active { border-color:#E5B95C; box-shadow:0 0 38px rgba(229,185,92,0.22), 0 22px 48px rgba(0,0,0,0.92); }
    .split-card.crimson { border-color:#D93238; box-shadow:0 0 38px rgba(217,50,56,0.24), 0 22px 48px rgba(0,0,0,0.92); }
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
  const gold = !!cut.gold;
  ht.append('stop').attr('offset', '0%').attr('stop-color', gold ? '#E5B95C' : '#E0343B').attr('stop-opacity', '0.70');
  ht.append('stop').attr('offset', '58%').attr('stop-color', gold ? '#B88933' : '#9E1C20').attr('stop-opacity', '0.26');
  ht.append('stop').attr('offset', '100%').attr('stop-color', gold ? '#B88933' : '#9E1C20').attr('stop-opacity', '0');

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
    const mainCol = gold ? '#E5B95C' : '#D93238';
    const glowCol = gold ? '#C89B3C' : '#C92A30';
    const pGlow = rG.append('path').attr('d', dStr).attr('fill', 'none').attr('stroke', glowCol).attr('stroke-width', 18).attr('stroke-linecap', 'round').attr('opacity', 0.28);
    const pMain = rG.append('path').attr('d', dStr).attr('fill', 'none').attr('stroke', mainCol).attr('stroke-width', 5.5).attr('stroke-linecap', 'round');
    const pCore = rG.append('path').attr('d', dStr).attr('fill', 'none').attr('stroke', '#FFF1D6').attr('stroke-width', 1.6).attr('stroke-linecap', 'round').attr('opacity', 0.85);
    const tip = rG.append('circle').attr('r', 8).attr('fill', '#FFF5E0').attr('stroke', mainCol).attr('stroke-width', 3.2);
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
    g.append('circle').attr('cx', x).attr('cy', y).attr('r', ct.hit ? 9 : 7.5).attr('fill', gold ? '#E5B95C' : (ct.hit ? '#FF4D54' : '#D93238')).attr('stroke', '#F2ECE1').attr('stroke-width', 2.4);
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

// 2. MESA DE LUZ 3D v8.2 (ENTRADA INMEDIATA + PANEO HORIZONTAL LIMPIO EN DANZA MACABRA)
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
    if (doc.panX) {
      tl.fromTo(im, { scale: 1.22, x: 90 }, { scale: 1.22, x: -90, duration: d, ease: 'none' }, t0);
    } else {
      tl.fromTo(im, { scale: 1.01 }, { scale: 1.06, duration: d, ease: 'none' }, t0);
    }
  });
  s3d.appendChild(dp); s3d.appendChild(el('div', 'desk-spot')); sc.appendChild(s3d);
  if (cut.topBanner) sc.appendChild(el('div', 'top-mono', cut.topBanner));
  if (cut.botBanner) sc.appendChild(el('div', 'cap-mono', cut.botBanner));
  tl.fromTo(dp,
    { rotateX: 12, rotateY: -2.0, rotateZ: 0.6, scale: 0.98, x: 16, y: 8 },
    { rotateX: 5, rotateY: 1.6, rotateZ: -0.5, scale: 1.03, x: -16, y: -8, duration: d, ease: 'power1.inOut' }, t0);
}

// 3. ECUACION FEUDAL INVERTIDA (feudal3d)
function buildFeudal3D(sc, cut, t0, d) {
  sc.classList.add('bg-obsidian');
  sc.appendChild(el('div', 'top-mono', cut.header || 'LA ECUACIÓN ECONÓMICA DEL FEUDALISMO'));
  const wrap = el('div', 'wrap-3d');
  const grid = el('div', 'split-grid');
  const stageIdx = cut.stage || 0;
  const cols = [
    {
      tag: 'ANTES DE 1347 · SISTEMA FEUDAL',
      title: 'SOBRABAN BRAZOS',
      sub: 'Y FALTABA TIERRA',
      stat: 'TRABAJO BARATO',
      desc: 'Siervos atados a la tierra sin poder de negociación frente a los señores feudales.',
      cls: stageIdx === 0 ? 'crimson' : ''
    },
    {
      tag: 'DESPUÉS DE 1353 · ECUACIÓN INVERTIDA',
      title: 'SOBRABA TIERRA FÉRTIL',
      sub: 'Y ESCASEABAN TRABAJADORES',
      stat: 'TRABAJO = ORO',
      desc: 'Los sobrevivientes exigen salarios ×2 y ×3 más altos y libertad de movimiento.',
      cls: stageIdx === 1 ? 'active' : ''
    }
  ];
  cols.forEach((c, idx) => {
    const isAct = idx === stageIdx;
    const cd = el('div', 'split-card ' + c.cls);
    cd.style.opacity = isAct ? '1' : '0.32';
    cd.innerHTML = `
      <div>
        <div style="font-family:'Courier Prime',monospace;font-size:20px;letter-spacing:4px;color:${idx===1?'#E5B95C':'#FF5E65'}">${c.tag}</div>
        <div style="font-size:48px;font-weight:700;margin-top:16px;color:#F2ECE1;line-height:1.12">${c.title}</div>
        <div style="font-family:'Courier Prime',monospace;font-size:22px;letter-spacing:4px;color:#C8B088;margin-top:14px">${c.sub}</div>
        <div style="height:2px;width:90px;background:${idx===1?'#E5B95C':'#D93238'};margin:26px 0"></div>
        <div style="font-size:25px;line-height:1.45;color:#DFD6C5">${c.desc}</div>
      </div>
      <div style="margin-top:34px">
        <div style="font-family:'Libre Baskerville',serif;font-size:50px;font-weight:700;color:${idx===1?'#E5B95C':'#D93238'};line-height:1">${c.stat}</div>
      </div>`;
    grid.appendChild(cd);
    tl.fromTo(cd, { y: 18, opacity: isAct ? 0.35 : 0.15 }, { y: 0, opacity: isAct ? 1 : 0.32, duration: 0.38, ease: 'power2.out' }, t0 + idx * 0.12);
    if (isAct) tl.fromTo(cd, { scale: 0.98 }, { scale: 1.03, duration: d, ease: 'power1.inOut' }, t0);
  });
  wrap.appendChild(grid); sc.appendChild(wrap);
  if (cut.label) sc.appendChild(el('div', 'cap-mono', cut.label));
}

// 4. NACIMIENTO DE LA CUARENTENA (quarantine3d)
function buildQuarantine3D(sc, cut, t0, d) {
  sc.classList.add('bg-obsidian');
  sc.appendChild(el('div', 'top-mono', cut.header || 'ORIGEN DE LA SALUD PÚBLICA MODERNA'));
  const wrap = el('div', 'wrap-3d');
  const grid = el('div', 'split-grid');
  const stageIdx = cut.stage || 0;
  const cols = [
    {
      tag: '1377 · PUERTO DE RAGUSA (DUBROVNIK)',
      title: '30 DÍAS',
      sub: 'TRENTINO · AISLAMIENTO EN EL MAR',
      desc: 'Toda nave procedente de zonas infectadas debía esperar treinta días antes de desembarcar.',
      cls: stageIdx === 0 ? 'active' : ''
    },
    {
      tag: 'REPÚBLICA DE VENECIA · SIGLO XIV',
      title: '40 DÍAS',
      sub: 'QUARANTA GIORNI · CUARENTENA',
      desc: 'Venecia amplió el plazo a cuarenta días, creando una palabra que el mundo usa 7 siglos después.',
      cls: stageIdx === 1 ? 'active' : ''
    }
  ];
  cols.forEach((c, idx) => {
    const isAct = idx === stageIdx;
    const cd = el('div', 'split-card ' + c.cls);
    cd.style.opacity = isAct ? '1' : '0.34';
    cd.innerHTML = `
      <div>
        <div style="font-family:'Courier Prime',monospace;font-size:20px;letter-spacing:4px;color:#E5B95C">${c.tag}</div>
        <div style="font-family:'Libre Baskerville',serif;font-size:112px;font-weight:700;margin-top:18px;color:${isAct?'#E5B95C':'#F2ECE1'};line-height:1">${c.title}</div>
        <div style="font-family:'Courier Prime',monospace;font-size:21px;letter-spacing:4px;color:#C8B088;margin-top:18px">${c.sub}</div>
        <div style="height:2px;width:90px;background:#E5B95C;margin:24px 0"></div>
        <div style="font-size:24px;line-height:1.45;color:#DFD6C5">${c.desc}</div>
      </div>`;
    grid.appendChild(cd);
    tl.fromTo(cd, { y: 18, opacity: isAct ? 0.35 : 0.15 }, { y: 0, opacity: isAct ? 1 : 0.34, duration: 0.38, ease: 'power2.out' }, t0 + idx * 0.12);
    if (isAct) tl.fromTo(cd, { scale: 0.98 }, { scale: 1.03, duration: d, ease: 'power1.inOut' }, t0);
  });
  wrap.appendChild(grid); sc.appendChild(wrap);
  if (cut.label) sc.appendChild(el('div', 'cap-mono', cut.label));
}

// 5. LINEA DE TIEMPO / PILARES 3D
function buildTimeline3D(sc, cut, t0, d) {
  sc.classList.add('bg-obsidian');
  sc.appendChild(el('div', 'top-mono', cut.header || 'UNA VERDAD VIGENTE 700 AÑOS DESPUÉS'));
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
    const nd = el('div'); nd.style.cssText = `position:absolute;left:${x}px;top:186px;width:30px;height:30px;margin-left:-15px;border-radius:50%;background:#E5B95C;border:3px solid #F2ECE1;`;
    const yt = el('div', '', yr); yt.style.cssText = `position:absolute;left:${x-190}px;top:114px;width:380px;text-align:center;font-family:'Libre Baskerville',serif;font-size:38px;font-weight:700;color:#F2ECE1;`;
    const lb = el('div', '', lbl); lb.style.cssText = `position:absolute;left:${x-190}px;top:236px;width:380px;text-align:center;font-family:'Courier Prime',monospace;font-size:20px;letter-spacing:4px;color:#E5B95C;`;
    box.appendChild(nd); box.appendChild(yt); box.appendChild(lb);
    const delay = 0.16 + frac * (d * lastFrac);
    tl.from([nd, yt, lb], { opacity: 0, y: 16, duration: 0.36, ease: 'power2.out' }, t0 + delay);
  });
  wrap.appendChild(box); sc.appendChild(wrap);
  tl.from(axis, { scaleX: 0, duration: d * lastFrac + 0.30, ease: 'power2.inOut' }, t0 + 0.10);
  tl.fromTo(box, { rotateX: 10, scale: 0.96 }, { rotateX: 3, scale: 1.03, duration: d, ease: 'power1.inOut' }, t0);
}

// 6. CONTADOR NUMERICO v8.2 (OPACITY INMEDIATA EN 0.25s)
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

// 7. CITA / DECRETO HISTORICO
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

// 8. SELLO EN PERGAMINO v8.2 (ENTRADA INMEDIATA EN t0)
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

// 9. TITULAR CINETICO 3D (CON DOBLE TIEMPO SINCRONIZADO PARA EL CIERRE)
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
    s2.style.cssText = 'font-size:58px;color:#F2ECE1;margin-top:18px;opacity:0;text-shadow:0 10px 30px rgba(0,0,0,0.96);';
    box.appendChild(s2);
    tl.to(s2, { opacity: 1, y: -6, duration: 0.45, ease: 'power2.out' }, t0 + (cut.secondDelay || 3.2));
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

// 10. CARTELA FINAL DE SERIE (4.2s cola sinfonica noble + fundido a negro)
function buildTitleCard(sc, cut, t0, d) {
  sc.style.background = '#090706';
  const img = el('img'); img.src = `assets/clean/${cut.img}`;
  img.style.cssText = 'position:absolute;inset:-6%;width:112%;height:112%;object-fit:cover;opacity:0.32;';
  sc.appendChild(img);
  const scrim = el('div'); scrim.style.cssText = 'position:absolute;inset:0;background:radial-gradient(circle at center, rgba(8,7,6,0.68) 0%, rgba(8,7,6,0.40) 55%, rgba(8,7,6,0.94) 100%);';
  sc.appendChild(scrim);
  const box = el('div', 'pure-center');
  box.innerHTML = `<div class="pure-title" style="font-size:84px;letter-spacing:4px;text-align:center;text-shadow:0 8px 32px rgba(0,0,0,0.95)">${cut.title}</div><div class="pure-mono" style="margin-top:26px;text-shadow:0 4px 16px rgba(0,0,0,0.95)">${cut.sub}</div>`;
  sc.appendChild(box);
  tl.fromTo(img, { scale: 1.0 }, { scale: 1.10, duration: d, ease: 'none' }, t0);
  tl.fromTo(box.children, { y: 14, opacity: 0.2 }, { y: 0, opacity: 1, duration: 0.48, stagger: 0.16, ease: 'power2.out' }, t0);
  tl.to('#root', { opacity: 0, duration: 1.25, ease: 'power1.in' }, Math.max(t0 + 0.5, t0 + d - 1.30));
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
    map3d: buildMap3D, desk3d: buildDesk3D, feudal3d: buildFeudal3D,
    quarantine3d: buildQuarantine3D, timeline3d: buildTimeline3D,
    counter3d: buildCounter3D, quote3d: buildQuote3D, stamp3d: buildStamp3D,
    kinetic3d: buildKinetic3D, title_card: buildTitleCard
  };
  if (builders[cut.type]) builders[cut.type](sc, cut, t0, d);
});
tl.to('#root', { opacity: 0, duration: 0.05 }, window.TOTAL_DUR);
