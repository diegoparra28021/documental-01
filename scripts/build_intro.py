import os, json, shutil

with open("script_data.json", "r", encoding="utf-8") as f:
    data = json.load(f)["intro"]

act_dir = "actos/intro"
os.makedirs(f"{act_dir}/assets", exist_ok=True)
os.makedirs(f"{act_dir}/libs", exist_ok=True)
os.makedirs("output", exist_ok=True)

# Copiar librerias locales y audio aislado (cero rutas ../)
for lib in os.listdir("libs"):
    shutil.copy(f"libs/{lib}", f"{act_dir}/libs/{lib}")
shutil.copy("audio_master/intro.mp3", f"{act_dir}/assets/audio.mp3")

# Reservar exclusivamente 4 imagenes y 1 video para INTRO (cero repeticion en otros actos)
imgs = sorted(os.listdir("assets_pool/images"))[:4]
for idx, img in enumerate(imgs):
    shutil.copy(f"assets_pool/images/{img}", f"{act_dir}/assets/intro_img_{idx}.jpg")

vids = sorted(os.listdir("assets_pool/videos"))[:1]
for idx, vid in enumerate(vids):
    shutil.copy(f"assets_pool/videos/{vid}", f"{act_dir}/assets/intro_vid_{idx}.mp4")

words_json = json.dumps(data["words"], ensure_ascii=False)
dur = data["render_duration"]

html = f"""<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<title>Intro - Los doce barcos de Mesina</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600&family=JetBrains+Mono:wght@500;700&family=Newsreader:ital,wght@0,700;1,700&display=swap" rel="stylesheet">
<script src="https://cdn.jsdelivr.net/npm/gsap@3.12.5/dist/gsap.min.js"></script>
<script src="libs/d3.min.js"></script>
<script src="libs/topojson-client.min.js"></script>
<script src="libs/rough.js"></script>
<style>
  * {{ box-sizing: border-box; margin: 0; padding: 0; }}
  body {{
    width: 1920px; height: 1080px; overflow: hidden;
    background: #121110; color: #F2ECE1;
    font-family: 'Inter', sans-serif; position: relative;
  }}
  .grid-bg {{
    position: absolute; inset: 0;
    background-image: linear-gradient(#2E2A26 1px, transparent 1px), linear-gradient(90deg, #2E2A26 1px, transparent 1px);
    background-size: 80px 80px; opacity: 0.28;
  }}
  .vignette {{
    position: absolute; inset: 0; pointer-events: none; z-index: 40;
    background: radial-gradient(circle at center, transparent 52%, rgba(10,9,8,0.88) 100%);
  }}
  .grain {{
    position: absolute; inset: -50%; width: 200%; height: 200%; pointer-events: none; z-index: 41; opacity: 0.045;
    background-image: url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E");
  }}
  .stamp {{
    position: absolute; top: 48px; left: 64px; z-index: 30;
    font-family: 'JetBrains Mono', monospace; font-size: 18px; letter-spacing: 2px;
    color: #C89B3C; background: rgba(28,26,24,0.88);
    border-left: 4px solid #B8292F; padding: 10px 18px;
  }}
  .scene {{ position: absolute; inset: 0; opacity: 0; }}
  #map-svg {{ width: 1920px; height: 1080px; }}
  .arch-frame {{
    position: absolute; top: 130px; left: 110px; width: 1020px; height: 740px;
    border: 1px solid #2E2A26; overflow: hidden; background: #1C1A18;
    box-shadow: 0 30px 80px rgba(0,0,0,0.75);
  }}
  .arch-frame img, .arch-frame video {{
    width: 100%; height: 100%; object-fit: cover; filter: sepia(0.22) contrast(1.08);
  }}
  .data-card {{
    position: absolute; top: 180px; right: 110px; width: 580px;
    background: rgba(28,26,24,0.94); border: 1px solid #2E2A26;
    border-top: 4px solid #B8292F; padding: 42px;
  }}
  .kicker {{ font-family: 'JetBrains Mono', monospace; font-size: 16px; color: #C89B3C; letter-spacing: 2px; margin-bottom: 14px; }}
  .big-title {{ font-family: 'Newsreader', serif; font-size: 54px; line-height: 1.08; color: #F2ECE1; margin-bottom: 22px; }}
  .stat-num {{ font-family: 'Newsreader', serif; font-size: 118px; font-weight: 700; color: #B8292F; line-height: 1; }}
  .stat-sub {{ font-size: 22px; color: #A89F91; margin-top: 14px; line-height: 1.45; }}
  #subtitle-box {{
    position: absolute; bottom: 54px; left: 50%; transform: translateX(-50%);
    z-index: 50; max-width: 1360px; text-align: center;
    background: rgba(18,17,16,0.82); padding: 14px 32px; border-radius: 6px;
    font-size: 30px; font-weight: 600; color: #F2ECE1; letter-spacing: 0.3px;
    border-bottom: 2px solid rgba(200,155,60,0.45);
  }}
</style>
</head>
<body>
  <div class="grid-bg"></div>
  <div class="stamp" id="stamp">38°11'N 15°33'E · MESINA, OCTUBRE 1347</div>

  <!-- ESCENA 1: MAPA VECTORIAL D3.JS RUTA MAR NEGRO -> MESINA -->
  <div class="scene" id="scene1">
    <svg id="map-svg" viewBox="0 0 1920 1080"></svg>
    <div class="data-card" id="card1" style="top:150px; right:90px; width:500px;">
      <div class="kicker">RUTA COMERCIAL GENOVESA</div>
      <div class="big-title" style="font-size:44px;">12 Galeras desde el Mar Negro</div>
      <div class="stat-sub">Distancia: <strong>2,450 km</strong><br>Escala crítica: <strong>Caffa → Constantinopla → Mesina</strong></div>
    </div>
  </div>

  <!-- ESCENA 2: MANUSCRITO MEDIEVAL + SINTOMAS CLINICOS -->
  <div class="scene" id="scene2">
    <div class="arch-frame"><img id="img0" src="assets/intro_img_0.jpg"></div>
    <div class="data-card" id="card2">
      <div class="kicker">CUADRO CLÍNICO · 1347</div>
      <div class="big-title">Fiebre aguda y bubones linfáticos</div>
      <div class="stat-num" id="letal-num">0%</div>
      <div class="stat-sub">Tasa de letalidad en forma bubónica sin tratamiento médico moderno (3 a 5 días tras el contagio).</div>
    </div>
  </div>

  <!-- ESCENA 3: VIDEO DE ARCHIVO + PROPAGACION PORTUARIA -->
  <div class="scene" id="scene3">
    <div class="arch-frame" style="left:110px; width:1020px;"><video id="vid0" src="assets/intro_vid_0.mp4" muted loop playsinline></video></div>
    <div class="data-card" id="card3">
      <div class="kicker">VECTOR DE TRANSMISIÓN</div>
      <div class="big-title">Rattus rattus &amp; Xenopsylla cheopis</div>
      <div class="stat-num" style="font-size:88px; color:#C89B3C;">&lt; 72 HRS</div>
      <div class="stat-sub">Tiempo en que las ratas negras abandonaron las bodegas hacia los almacenes de grano de Sicilia.</div>
    </div>
  </div>

  <!-- ESCENA 4: IMPACTO DEMOGRAFICO Y TITULO DE CAPITULO -->
  <div class="scene" id="scene4">
    <div class="arch-frame" style="left:90px; width:960px;"><img id="img1" src="assets/intro_img_1.jpg"></div>
    <div class="data-card" id="card4" style="right:90px; width:680px;">
      <div class="kicker">IMPACTO DEMOGRÁFICO · 1347–1353</div>
      <div class="stat-num" id="death-counter">0M</div>
      <div class="big-title" style="margin-top:16px;">La Peste Negra</div>
      <div class="stat-sub">Entre el <strong>45% y el 50%</strong> de la población europea desapareció en menos de cinco años.</div>
    </div>
  </div>

  <div id="subtitle-box"></div>
  <div class="vignette"></div>
  <div class="grain"></div>
  <audio id="narrator" src="assets/audio.mp3" preload="auto"></audio>

<script>
const WORDS = {words_json};
const TOTAL_DUR = {dur};

// Dibujar mapa D3.js con TopoJSON local
fetch('libs/countries-110m.json').then(r => r.json()).then(world => {{
  const svg = d3.select('#map-svg');
  const projection = d3.geoMercator().center([26, 40.5]).scale(1750).translate([780, 560]);
  const path = d3.geoPath().projection(projection);
  const countries = topojson.feature(world, world.objects.countries);

  svg.append('g').selectAll('path')
    .data(countries.features).enter().append('path')
    .attr('d', path)
    .attr('fill', '#1C1A18').attr('stroke', '#3A3530').attr('stroke-width', 1.2);

  // Coordenadas: Caffa [35.38, 45.03], Constantinopla [28.97, 41.01], Mesina [15.55, 38.19]
  const pts = [[35.38, 45.03], [28.97, 41.01], [23.5, 36.2], [15.55, 38.19]];
  const lineGen = d3.line().x(d => projection(d)[0]).y(d => projection(d)[1]).curve(d3.curveCatmullRom);

  const route = svg.append('path')
    .attr('d', lineGen(pts))
    .attr('fill', 'none').attr('stroke', '#B8292F').attr('stroke-width', 5)
    .attr('stroke-linecap', 'round');

  const len = route.node().getTotalLength();
  route.attr('stroke-dasharray', len).attr('stroke-dashoffset', len);

  const cities = [
    {{ name: 'CAFFA (1346)', coords: [35.38, 45.03] }},
    {{ name: 'CONSTANTINOPLA', coords: [28.97, 41.01] }},
    {{ name: 'MESINA (OCT 1347)', coords: [15.55, 38.19] }}
  ];
  cities.forEach(c => {{
    const [x, y] = projection(c.coords);
    svg.append('circle').attr('cx', x).attr('cy', y).attr('r', 8).attr('fill', '#C89B3C');
    svg.append('text').attr('x', x + 14).attr('y', y + 5)
      .attr('fill', '#F2ECE1').attr('font-family', 'JetBrains Mono').attr('font-size', '18px').attr('font-weight', '700')
      .text(c.name);
  }});

  gsap.to(route.node(), {{ strokeDashoffset: 0, duration: 11, ease: 'power2.inOut' }});
}});

// Linea de tiempo maestra sincronizada para HyperFrames
const tl = gsap.timeline({{ paused: true }});

// Escena 1: 0s - 13.5s
tl.to('#scene1', {{ opacity: 1, duration: 0.8 }}, 0)
  .from('#card1', {{ x: 60, opacity: 0, duration: 1, ease: 'power3.out' }}, 0.8)
  .to('#scene1', {{ opacity: 0, duration: 0.8 }}, 13.0);

// Escena 2: 13.5s - 29.0s
tl.set('#stamp', {{ textContent: "38°11'N 15°33'E · PATOLOGÍA BUBÓNICA" }}, 13.5)
  .to('#scene2', {{ opacity: 1, duration: 0.8 }}, 13.5)
  .fromTo('#img0', {{ scale: 1.0 }}, {{ scale: 1.12, duration: 15.5, ease: 'none' }}, 13.5)
  .from('#card2', {{ y: 40, opacity: 0, duration: 0.9, ease: 'power3.out' }}, 14.0)
  .to({{ val: 0 }}, {{
    val: 80, duration: 2.5, ease: 'expo.out',
    onUpdate: function() {{ document.getElementById('letal-num').textContent = Math.round(this.targets()[0].val) + '%'; }}
  }}, 15.5)
  .to('#scene2', {{ opacity: 0, duration: 0.8 }}, 28.5);

// Escena 3: 29.0s - 41.5s
tl.set('#stamp', {{ textContent: "PUERTO DE MESINA · EXPANSIÓN EN MUELLES" }}, 29.0)
  .to('#scene3', {{ opacity: 1, duration: 0.8 }}, 29.0)
  .from('#card3', {{ x: 50, opacity: 0, duration: 0.9, ease: 'power3.out' }}, 29.5)
  .to('#scene3', {{ opacity: 0, duration: 0.8 }}, 41.0);

// Escena 4: 41.5s - final
tl.set('#stamp', {{ textContent: "EUROPA · 1347 – 1353 · COLAPSO DEMOGRÁFICO" }}, 41.5)
  .to('#scene4', {{ opacity: 1, duration: 0.8 }}, 41.5)
  .fromTo('#img1', {{ scale: 1.08 }}, {{ scale: 1.0, duration: 13.0, ease: 'none' }}, 41.5)
  .from('#card4', {{ y: 40, opacity: 0, duration: 0.9, ease: 'power3.out' }}, 42.0)
  .to({{ val: 0 }}, {{
    val: 50, duration: 3.0, ease: 'expo.out',
    onUpdate: function() {{ document.getElementById('death-counter').textContent = Math.round(this.targets()[0].val) + 'M'; }}
  }}, 43.0);

// Controlador determinista de seeking y subtitulos
function seekTo(t) {{
  tl.seek(t);
  const vid = document.getElementById('vid0');
  if (vid && vid.duration) {{
    vid.currentTime = (t % vid.duration);
  }}
  // Subtitulos en bloques de 9 palabras
  const idx = WORDS.findIndex(w => t >= w.s && t <= w.e);
  const activeIdx = idx >= 0 ? idx : WORDS.findLastIndex(w => t >= w.s);
  const box = document.getElementById('subtitle-box');
  if (activeIdx >= 0) {{
    const chunkStart = Math.floor(activeIdx / 9) * 9;
    const chunk = WORDS.slice(chunkStart, chunkStart + 9).map(w => w.w).join(' ');
    box.textContent = chunk;
    box.style.opacity = 1;
  }} else {{
    box.style.opacity = 0;
  }}
}}

window.__timelines = {{ root: {{ seek: seekTo, duration: () => TOTAL_DUR }} }};
window.__hyperframes = {{ duration: TOTAL_DUR, fps: 30, seek: seekTo }};
</script>
</body>
</html>
"""

with open(f"{act_dir}/index.html", "w", encoding="utf-8") as f:
    f.write(html)

print(f"Composicion generada en {act_dir}/index.html (Duracion: {dur}s)")
