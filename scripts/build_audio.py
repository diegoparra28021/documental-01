import os, json, asyncio, subprocess, edge_tts

os.makedirs("audio_master", exist_ok=True)
VOICE = "es-ES-AlvaroNeural"

SCRIPT = {
  "intro": {
    "title": "Los doce barcos de Mesina",
    "text": "Octubre de mil trescientos cuarenta y siete. En el puerto siciliano de Mesina, doce galeras genovesas atracan tras cruzar el mar Negro. Los estibadores que suben a bordo esperan encontrar especias, pieles y seda de Oriente. En su lugar, encuentran una escena que desafía toda lógica: la mayoría de los marineros yacen muertos sobre cubierta, y los pocos sobrevivientes deliran con fiebres ardientes y extraños bultos negros del tamaño de un huevo en el cuello y las axilas. Las autoridades ordenan expulsar los barcos de inmediato, pero ya es demasiado tarde. En cuestión de días, las ratas negras de las bodegas saltan a los muelles, y con ellas desembarca el patógeno más letal de la historia humana. En menos de cinco años, este viajero invisible borrará del mapa a casi la mitad de la población de Europa, redibujando para siempre la economía, la medicina y el poder del mundo occidental."
  },
  "acto1": {
    "title": "El origen invisible en Asia Central",
    "text": "Para entender cómo una bacteria pudo colapsar continentes enteros, tenemos que viajar diez años atrás y cinco mil kilómetros al este, hasta las estepas de Asia Central, cerca del lago Issyk-Kul, en el actual Kirguistán. Lápidas nestorianas fechadas entre mil trescientos treinta y ocho y mil trescientos treinta y nueve revelan un pico repentino de muertes por una misteriosa pestilencia. Allí, en las madrigueras de marmotas y gerbos salvajes, vivía en equilibrio la bacteria Yersinia pestis. Pero cambios climáticos bruscos en las estepas obligaron a los roedores a desplazarse hacia asentamientos humanos y rutas comerciales. Cuando una pulga infectada pica a un humano, las bacterias bloquean su estómago, haciéndola regurgitar miles de microbios directamente en el torrente sanguíneo. A través de las arterias de la Ruta de la Seda, donde caravanas de camellos y mercaderes conectaban China con el Mediterráneo a una velocidad sin precedentes en la Edad Media, la enfermedad viajó oculta en fardos de tela, grano y pieles rumbo a las puertas de Europa."
  },
  "acto2": {
    "title": "El asedio de Caffa: Guerra biológica",
    "text": "Año mil trescientos cuarenta y seis. En la península de Crimea, a orillas del mar Negro, el enclave comercial genovés de Caffa resiste el asedio del ejército mongol de la Horda de Oro, comandado por Jani Beg. Durante meses, las murallas de piedra detienen cada ataque. Pero entonces, un enemigo invisible invade el campamento sitiador. Miles de soldados mongoles comienzan a caer fulminados por la peste. Con su ejército diezmado y a punto de levantar el sitio, Jani Beg toma una decisión desesperada que pasaría a la historia como uno de los primeros episodios registrados de guerra biológica: ordena cargar los cadáveres infectados de sus propios hombres en las catapultas y lanzarlos por encima de las murallas hacia el interior de la ciudad. El hedor y la infección se propagan con rapidez por las calles estrechas de Caffa. Aterrorizados, decenas de mercaderes genoveses abordan sus galeras y zarpan a toda vela hacia Constantinopla y los puertos de Italia, llevando sin saberlo la sentencia de muerte de Europa en las bodegas de sus barcos."
  },
  "acto3": {
    "title": "La expansión mes a mes (1347–1350)",
    "text": "A partir del otoño de mil trescientos cuarenta y siete, el avance de la Peste Negra sigue la geometría exacta del comercio marítimo y fluvial europeo. En noviembre llega a Marsella, la puerta de entrada al reino de Francia. En enero de mil trescientos cuarenta y ocho golpea Venecia y Génova, las dos superpotencias navales del Mediterráneo. En marzo arrasa Florencia, donde el cronista Giovanni Boccaccio describe cómo los ciudadanos caen muertos en plena calle y las fosas comunes se excavan en capas como lasaña. Para junio de ese mismo año, la plaga cruza el canal de la Mancha hacia el sur de Inglaterra, paralizando Londres en otoño. En mil trescientos cuarenta y nueve alcanza Escandinavia a bordo de un barco lanero inglés que encalla frente a Bergen, en Noruega, con toda su tripulación muerta. En apenas treinta y seis meses, desde el Mediterráneo hasta el círculo polar ártico, ciudades que tardaron siglos en crecer quedan reducidas a aldeas fantasma en cuestión de semanas."
  },
  "acto4": {
    "title": "Medicina a ciegas y pánico social",
    "text": "Frente a una catástrofe sin precedentes, la medicina del siglo catorce operaba completamente a ciegas. Los médicos de la Facultad de París atribuyeron la peste a una triple conjunción planetaria de Saturno, Júpiter y Marte ocurrida en mil trescientos cuarenta y cinco, que supuestamente corrompió el aire creando vapores venenosos llamados miasmas. Para purificar el aire, las ciudades encendían hogueras aromáticas, quemaban romero y recomendaban huir rápido, ir lejos y volver tarde. Contrario al mito popular, las famosas máscaras con pico de ave llenas de hierbas no existieron en mil trescientos cuarenta y ocho; fueron inventadas casi tres siglos después, en el siglo diecisiete. Mientras la medicina fallaba, el pánico desató movimientos extremos como los flagelantes, procesiones de miles de penitentes que recorrían Alemania azotándose hasta sangrar para apaciguar la ira divina, y provocó brutales persecuciones contra comunidades judías acusadas falsamente de envenenar los pozos. Sin embargo, en medio del caos nació una innovación sanitaria decisiva: en mil trescientos setenta y siete, la ciudad portuaria de Ragusa, actual Dubrovnik, impuso el aislamiento obligatorio de treinta días —y luego cuarenta— a todos los barcos sospechosos, creando así la palabra y el concepto moderno de cuarentena."
  },
  "acto5": {
    "title": "Colapso económico y el fin del feudalismo",
    "text": "Cuando la primera gran oleada remitía hacia mil trescientos cincuenta y tres, Europa había perdido entre el cuarenta y el sesenta por ciento de su población: cerca de cincuenta millones de personas. Las cosechas se pudrían en los campos sin manos que las recogieran, y aldeas enteras desaparecieron del mapa. Pero de esa devastación demográfica emergió una paradoja económica que quebró el orden feudal medieval. Durante siglos, los siervos habían trabajado tierras ajenas a cambio de mera subsistencia porque sobraba mano de obra y escaseaba la tierra. De repente, la ecuación se invirtió por completo: la tierra sobraba y los trabajadores eran el recurso más escaso y valioso del continente. Los campesinos sobrevivientes comenzaron a exigir salarios reales en moneda, mejores condiciones y libertad de movimiento. Aunque reyes y señores feudales aprobaron leyes desesperadas como el Estatuto de los Trabajadores en Inglaterra para congelar los sueldos, la ley de la oferta y la demanda fue imparable. Los salarios reales se duplicaron en pocas décadas, nació una nueva clase media urbana y el feudalismo entró en su declive irreversible."
  },
  "epilogo": {
    "title": "La cicatriz genética que aún llevamos",
    "text": "La Peste Negra no solo transformó las fronteras, la economía y la salud pública del mundo moderno; también dejó una huella grabada literalmente en nuestro propio ADN. Investigaciones genómicas recientes sobre restos medievales de Londres y Dinamarca demostraron que quienes sobrevivieron a la pandemia poseían con mucha mayor frecuencia variantes específicas de genes inmunitarios, como el gen ERAP2, que ayudaban a las células a destruir a la bacteria Yersinia pestis. Esa selección natural extrema, ocurrida en apenas una generación, aumentó la resistencia de los descendientes europeos frente a la peste, aunque a un costo evolutivo inesperado: esas mismas variantes genéticas están asociadas hoy en día con una mayor predisposición a enfermedades autoinmunes como la enfermedad de Crohn. Setecientos años después de que aquellas doce galeras atracaran en Mesina, cada vez que una ciudad activa un protocolo de cuarentena o nuestro sistema inmunitario responde a una infección, seguimos habitando el mundo que sobrevivió a la Peste Negra."
  }
}

async def synth():
    for key, data in SCRIPT.items():
        mp3 = f"audio_master/{key}.mp3"
        comm = edge_tts.Communicate(data["text"], VOICE, rate="+2%")
        await comm.save(mp3)
        dur = float(subprocess.check_output(["ffprobe","-v","error","-show_entries","format=duration","-of","default=noprint_wrappers=1:nokey=1",mp3]).decode().strip())
        data["audio_duration"] = round(dur, 2)
        data["render_duration"] = round(dur + 1.0, 2)
        raw_words = data["text"].split()
        total_chars = sum(len(w) + 1 for w in raw_words)
        t = 0.0
        words = []
        for w in raw_words:
            w_dur = (len(w) + 1) / total_chars * dur
            words.append({"w": w, "s": round(t, 2), "e": round(t + w_dur, 2)})
            t += w_dur
        data["words"] = words
        print(f"[OK] {key}: audio={data['audio_duration']}s | render={data['render_duration']}s | palabras={len(words)}")

asyncio.run(synth())
with open("script_data.json", "w", encoding="utf-8") as f:
    json.dump(SCRIPT, f, ensure_ascii=False, indent=2)
print("=== GUION, AUDIOS Y TIMESTAMPS LISTOS EN script_data.json ===")
