import os, json, glob, shutil, asyncio, subprocess
import edge_tts

# 1. Seleccionar 9 imagenes exclusivas (sin repetir las de intro)
used = set()
if os.path.exists("actos/intro/index.html"):
    txt = open("actos/intro/index.html", encoding="utf-8").read()
    for p in glob.glob("actos/intro/assets/*"):
        if os.path.basename(p) in txt:
            used.add(os.path.getsize(p))

pool = sorted(glob.glob("assets_pool/images/*.jpg") + glob.glob("assets_pool/images/*.png"))
fresh = [p for p in pool if os.path.getsize(p) not in used and os.path.getsize(p) > 80000]
if len(fresh) < 9:
    fresh = pool[:9]
for i, src in enumerate(fresh[:9]):
    shutil.copy2(src, f"actos/acto1/assets/a1_img_{i}.jpg")
print(f"Imagenes unicas asignadas a Acto 1: {min(9, len(fresh))}")

# 2. Guion narrado de ~5 minutos (3 partes de ~100s cada una)
SEGMENTS = {
  "p1": [
    "Ocho años antes de que las doce galeras genovesas atracaran en Sicilia, la catástrofe ya había comenzado a cuatro mil kilómetros de distancia, en el corazón montañoso de Asia Central.",
    "En 1885, un grupo de arqueólogos excavó antiguos cementerios cristianos nestorianos cerca del lago Issyk-Kul, en el actual Kirguistán.",
    "Al traducir las inscripciones talladas en lengua siríaca sobre las lápidas de piedra, descubrieron un patrón inquietante: entre los años 1338 y 1339, las muertes se habían multiplicado de forma repentina.",
    "Una de aquellas piedras funerarias conservaba una frase lapidaria: aquí yace Kutluk; murió junto a su esposa Magnu-Kelka a causa de la pestilencia.",
    "Durante más de un siglo los historiadores debatieron si aquel brote había sido el origen real de la Peste Negra.",
    "En 2022, el análisis del ADN antiguo extraído de los dientes de aquellos esqueletos confirmó la sospecha: allí se encontraba la cepa ancestral directa de Yersinia pestis.",
    "Los científicos bautizaron este punto como el Big Bang evolutivo de la peste, el instante exacto en que la bacteria se diversificó en múltiples linajes mortales.",
    "Aquel salto biológico no ocurrió por azar. Entre 1330 y 1338, bruscos cambios climáticos y sequías en las cordilleras de Tian Shan alteraron las madrigueras de los roedores silvestres.",
    "Las marmotas tarbagán y los gerbos gigantes, reservorios naturales de la bacteria, entraron en contacto directo con los asentamientos humanos y las rutas comerciales.",
    "Cuando los roedores comenzaron a morir en masa, sus pulgas buscaron desesperadamente nuevos huéspedes de sangre caliente: los mercaderes y viajeros que cruzaban los pasos de montaña."
  ],
  "p2": [
    "En cualquier otra época de la historia, un brote epidémico en las montañas de Kirguistán habría quedado aislado y se habría extinguido en pocos meses.",
    "Pero en la década de 1340 existía una autopista continental sin precedentes: el Imperio Mongol había consolidado la llamada Pax Mongolica.",
    "Bajo un mismo dominio territorial, caravanas de camellos bactrianos y jinetes de posta recorrían sin fronteras miles de kilómetros desde China hasta las puertas de Europa.",
    "Las estaciones de relevo del sistema Yam permitían que mercancías, tributos y correos avanzaran decenas de kilómetros cada jornada.",
    "Entre 1340 y 1345, la infección viajó oculta dentro de fardos de pieles de marmota, sacos de grano y tejidos preciosos rumbo a occidente.",
    "Primero golpeó los oasis comerciales de Samarcanda y Bujará, borrando barrios enteros en cuestión de semanas.",
    "Desde allí bordeó el mar Caspio hacia el norte hasta alcanzar Astracán y Sarái, la opulenta capital de la Horda de Oro a orillas del río Volga.",
    "El mecanismo microscópico que impulsaba esta expansión era tan silencioso como implacable.",
    "Al ingerir sangre contaminada, las bacterias se multiplicaban en el estómago de la pulga Xenopsylla cheopis hasta formar un tapón sólido que bloqueaba su digestión.",
    "Desesperada por el hambre, la pulga picaba una y otra vez a cada persona o rata cercana, regurgitando miles de bacilos directamente en el torrente sanguíneo.",
    "Además, una pulga infectada podía sobrevivir hasta seis semanas dormida entre las fibras de lana o pieles sin necesidad de alimentarse, cruzando desiertos enteros."
  ],
  "p3": [
    "En 1345, la marea invisible llegó finalmente a las estepas que rodean el mar Negro, donde chocaban dos mundos: los jinetes de la Horda de Oro y los mercaderes de la República de Génova.",
    "En la costa sur de la península de Crimea se alzaba Caffa, la actual Feodosia, una ciudad portuaria fortificada que funcionaba como el gran almacén comercial de Génova en Oriente.",
    "Tras una disputa por el control de los impuestos y el comercio en Tana, el kan mongol Jani Beg marchó sobre Crimea y puso bajo asedio las murallas de Caffa en 1346.",
    "Durante meses los defensores genoveses resistieron el cerco gracias a los suministros que llegaban por mar.",
    "Pero en el otoño de 1346, un enemigo invisible invadió el campamento sitiador: la peste estalló entre las filas de Jani Beg, matando a miles de soldados cada día.",
    "Incapaz de mantener el asedio con un ejército agonizante, el kan tomó una decisión que pasaría a la historia como uno de los primeros actos de guerra biológica.",
    "Ordenó cargar los cadáveres infectados de sus propios guerreros en los gigantescos fundíbulos y catapultas de asedio, lanzándolos por encima de las murallas hacia el interior de la ciudad.",
    "El cronista italiano Gabriele de Mussi dejó testimonio del horror: se formaron verdaderas montañas de muertos dentro de Caffa y el aire se volvió irrespirable.",
    "Los genoveses arrojaron los cuerpos al mar, pero el agua contaminada y las ratas de los muelles ya habían sellado el destino del puerto.",
    "Aterrorizados, cientos de mercaderes y marineros abordaron doce galeras en el puerto de Caffa y zarparon a toda vela hacia Constantinopla y el Mediterráneo, llevando consigo el fin de una era."
  ]
}

async def synth_all():
    meta = {}
    for key, sentences in SEGMENTS.items():
        full_text = " ".join(sentences)
        mp3_path = f"actos/acto1/assets/audio_{key}.mp3"
        comm = edge_tts.Communicate(full_text, "es-ES-AlvaroNeural", rate="-3%")
        await comm.save(mp3_path)
        dur = float(subprocess.check_output([
            "ffprobe", "-v", "error", "-show_entries", "format=duration",
            "-of", "default=noprint_wrappers=1:nokey=1", mp3_path
        ]).decode().strip())
        # Calcular timestamps proporcionales por numero de caracteres de cada frase
        total_chars = sum(len(s) for s in sentences)
        cur = 0.0
        stamps = []
        for s in sentences:
            d = (len(s) / total_chars) * dur
            stamps.append({"start": round(cur, 2), "end": round(cur + d, 2), "text": s})
            cur += d
        meta[key] = {"duration": round(dur + 0.6, 2), "audio_dur": round(dur, 2), "sentences": stamps}
        print(f"Audio {key}: {dur:.2f}s ({len(sentences)} frases)")
    with open("actos/acto1/timings.json", "w", encoding="utf-8") as f:
        json.dump(meta, f, ensure_ascii=False, indent=2)
    tot = sum(v["duration"] for v in meta.values())
    print(f"DURACION TOTAL ACTO 1: {tot:.2f}s ({tot/60:.2f} min)")

asyncio.run(synth_all())
