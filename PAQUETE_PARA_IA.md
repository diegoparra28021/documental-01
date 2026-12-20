# Piloto de Referencia: documental-01 (GitHub Codespaces)
Este archivo contiene la arquitectura real, reglas de marca, motor de audio (`audio_core.py`), scripts y plantillas HTML/GSAP/D3/Hyperframes del documental ya producido.
## 1. Estructura de carpetas principales
```text
.gitignore
.hyperframes/
  - render-outputs-lock/
  - render-outputs.json
README.md
actos/
  - acto1/
  - acto2/
  - acto3/
  - acto4/
  - intro/
  - piloto_a2/
  - test_v3/
assets_pool/
  - images/
  - videos/
audio_core.py
audio_master/
  - acto1.mp3
  - acto2.mp3
  - acto2.mp3.1min.bak
  - acto3.mp3
  - acto4.mp3
  - acto5.mp3
  - epilogo.mp3
  - intro.mp3
brand/
  - Brand_Guidelines.md
  - design.md
  - palette.json
libs/
  - countries-110m.json
  - d3.min.js
  - rough.js
  - splitting.min.js
  - topojson-client.min.js
output/
  - La_Peste_Negra_Documental_FULL_1080p.mp4
  - acto1_final.mp4
  - acto1_v7_review.mp4
  - acto2_final.mp4
  - acto2_v1_review.mp4
  - acto2_vo_clean_preview.mp3
  - acto3_final.mp4
  - acto3_v2_review.mp4
  - acto3_vo_clean_preview.mp3
  - acto4_final.mp4
  - acto4_v1_review.mp4
  - acto4_vo_clean_preview.mp3
  - contact_sheet.jpg
  - contact_sheet_a2_v2.jpg
  - intro.mp4
  - piloto_acto2_45s.mp4
  - pool_contact_sheet.jpg
  - qa_assets_a2.jpg
  - qa_assets_a2_rest.jpg
  - qa_assets_a3.jpg
  - qa_assets_a4.jpg
  - test_mapa3d_15s.mp4
  - youtube_capitulos.txt
script_data.json
scripts/
  - build_audio.py
  - build_intro.py
  - fetch_assets.py
  - prep_acto1.py
```

## 2. Archivos clave del piloto

### `README.md`
```md
# documental-01
```

### `audio_core.py`
```py
import numpy as np, wave

SR = 44100

# Identidad tonal unificada para LOS 4 ACTOS: Re menor / Re dorico (D1 = 36.71 Hz)
NOTES = {
    "D1": 36.71, "F1": 43.65, "G1": 49.00, "A1": 55.00, "Bb1": 58.27, "C2": 65.41,
    "D2": 73.42, "Eb2": 77.78, "E2": 82.41, "F2": 87.31, "G2": 98.00, "A2": 110.00,
    "Bb2": 116.54, "B2": 123.47, "C3": 130.81, "D3": 146.83, "E3": 164.81,
    "F3": 174.61, "G3": 196.00, "A3": 220.00, "Bb3": 233.08, "D4": 293.66
}

# Perfiles preconfigurados para coherencia total entre Actos 1, 2, 3 y 4
ACT_PROFILES = {
    "act1": {"name": "El Origen Invisible", "reverb_wet": 0.35, "ostinato_bpm": 94, "brightness": 1.00},
    "act2": {"name": "La Tormenta sobre Europa", "reverb_wet": 0.36, "ostinato_bpm": 106, "brightness": 1.06},
    "act3": {"name": "Miedo, Medicina y Fanatismo", "reverb_wet": 0.40, "ostinato_bpm": 84, "brightness": 0.92},
    "act4": {"name": "Las Cenizas y el Nuevo Mundo", "reverb_wet": 0.38, "ostinato_bpm": 76, "brightness": 1.14},
}

class DocAudioEngine:
    """Motor sinfonico de 3 stems independientes (bed, amb, fg) con bolsillo vocal y reverb por convolucion."""
    def __init__(self, dur, act="act1", seed=1347):
        self.dur = float(dur)
        self.act = act
        self.profile = ACT_PROFILES.get(act, ACT_PROFILES["act1"])
        self.N = int(SR * self.dur)
        self.t = np.linspace(0, self.dur, self.N, endpoint=False, dtype=np.float32)
        self.rng = np.random.default_rng(seed)
        # 3 Stems estereo separados: cama musical (bed), atmosferas (amb), primeros planos/SFX (fg)
        self.bed_L = np.zeros(self.N, dtype=np.float32)
        self.bed_R = np.zeros(self.N, dtype=np.float32)
        self.amb_L = np.zeros(self.N, dtype=np.float32)
        self.amb_R = np.zeros(self.N, dtype=np.float32)
        self.fg_L = np.zeros(self.N, dtype=np.float32)
        self.fg_R = np.zeros(self.N, dtype=np.float32)

    def _fft_band(self, x, f_lo=0.0, f_hi=20000.0):
        n = len(x)
        X = np.fft.rfft(x.astype(np.float32))
        freqs = np.fft.rfftfreq(n, 1.0 / SR).astype(np.float32)
        mask = np.ones_like(freqs)
        if f_lo > 0.0:
            mask *= 1.0 / (1.0 + (f_lo / np.maximum(freqs, 1e-3)) ** 4)
        if f_hi < SR * 0.48:
            mask *= 1.0 / (1.0 + (freqs / f_hi) ** 4)
        return np.fft.irfft(X * mask, n=n).astype(np.float32)

    def _vocal_pocket_eq(self, x):
        """Abre espacio acustico en graves-medios (170-310 Hz) y presencia (1.8-3.0 kHz) para la voz en celular y audifonos."""
        n = len(x)
        X = np.fft.rfft(x.astype(np.float32))
        freqs = np.fft.rfftfreq(n, 1.0 / SR).astype(np.float32)
        # Bell cut suave de -4.5 dB en 225 Hz (despeja cuerpo vocal) y -2.5 dB en 2300 Hz (despeja inteligibilidad)
        dip_low = 1.0 - 0.40 * np.exp(-0.5 * ((np.log2(np.maximum(freqs, 10.0) / 225.0)) / 0.42) ** 2)
        dip_mid = 1.0 - 0.25 * np.exp(-0.5 * ((np.log2(np.maximum(freqs, 10.0) / 2300.0)) / 0.50) ** 2)
        hp = 1.0 / (1.0 + (28.0 / np.maximum(freqs, 1e-3)) ** 4)
        return np.fft.irfft(X * dip_low * dip_mid * hp, n=n).astype(np.float32)

    def _ola_convolve(self, x, h):
        M = len(h)
        L = 262144
        nfft = 1 << (L + M - 1).bit_length()
        H = np.fft.rfft(h.astype(np.float32), nfft)
        out = np.zeros(len(x) + M - 1, dtype=np.float32)
        for i in range(0, len(x), L):
            blk = x[i:i + L].astype(np.float32)
            y = np.fft.irfft(np.fft.rfft(blk, nfft) * H, nfft)
            end = min(len(out), i + nfft)
            out[i:end] += y[:end - i]
        return out[:len(x)]

    def _cello_voice(self, freq, t_arr, vib_depth=0.0022, detune=0.0028):
        vib = vib_depth * np.sin(2 * np.pi * 4.3 * t_arr)
        ph1 = 2 * np.pi * freq * (t_arr + vib / (2 * np.pi * 4.3))
        ph2 = 2 * np.pi * freq * (1.0 + detune) * t_arr + 0.7
        sig = np.zeros_like(t_arr, dtype=np.float32)
        for k, amp in [(1, 1.0), (2, 0.50), (3, 0.28), (4, 0.16), (5, 0.10), (6, 0.05), (7, 0.025)]:
            sig += (amp * np.sin(k * ph1) + amp * 0.72 * np.sin(k * ph2)).astype(np.float32)
        return sig * np.float32(0.45)

    def _add_to(self, target_L, target_R, start_s, sig, gain=1.0, pan=0.0):
        i0 = int(max(0.0, start_s) * SR)
        if i0 >= self.N: return
        i1 = min(self.N, i0 + len(sig))
        seg = sig[:i1 - i0].astype(np.float32) * np.float32(gain)
        target_L[i0:i1] += seg * np.float32(np.sqrt(0.5 * (1.0 - pan)))
        target_R[i0:i1] += seg * np.float32(np.sqrt(0.5 * (1.0 + pan)))

    def add_chord_pad(self, start_s, end_s, note_names, gain=0.18, f_hi=620.0, fade_s=2.8):
        d = max(0.5, end_s - start_s)
        n = int(SR * d)
        tt = np.linspace(0, d, n, endpoint=False, dtype=np.float32)
        sL = np.zeros(n, dtype=np.float32)
        sR = np.zeros(n, dtype=np.float32)
        for idx, nm in enumerate(note_names):
            f = NOTES[nm]
            w = 1.0 if idx < 2 else 0.70
            sL += self._cello_voice(f, tt, detune=0.0026 + idx * 0.0004) * w
            sR += self._cello_voice(f, tt, detune=-(0.0025 + idx * 0.0004)) * w
        sL = self._fft_band(sL, 30.0, f_hi * self.profile["brightness"])
        sR = self._fft_band(sR, 30.0, f_hi * self.profile["brightness"])
        env = np.ones(n, dtype=np.float32)
        fi = min(n // 2, int(SR * fade_s))
        if fi > 0:
            env[:fi] = np.sin(np.linspace(0, np.pi / 2, fi, dtype=np.float32)) ** 2
            env[-fi:] = np.cos(np.linspace(0, np.pi / 2, fi, dtype=np.float32)) ** 2
        breath = (0.87 + 0.13 * np.sin(2 * np.pi * 0.085 * tt)).astype(np.float32)
        self._add_to(self.bed_L, self.bed_R, start_s, sL * env * breath, gain=gain, pan=-0.38)
        self._add_to(self.bed_L, self.bed_R, start_s, sR * env * breath, gain=gain, pan=0.38)

    def add_ostinato(self, start_s, end_s, pattern=("D2", "A1", "F2", "E2"), bpm=None, gain=0.13):
        bpm = bpm or self.profile["ostinato_bpm"]
        step = 60.0 / bpm
        idx = 0
        t_cur = start_s
        while t_cur < end_s - 0.35:
            nm = pattern[idx % len(pattern)]
            d = min(step * 1.12, 0.82)
            tt = np.linspace(0, d, int(SR * d), endpoint=False, dtype=np.float32)
            f = NOTES[nm]
            sig = (0.68 * np.sin(2 * np.pi * f * tt) + 0.24 * np.sin(2 * np.pi * 2 * f * tt) + 0.08 * np.sin(2 * np.pi * 3 * f * tt))
            env = np.minimum(1.0, tt / 0.015) * np.exp(-tt * 5.4)
            macro = min(1.0, (t_cur - start_s) / 2.6) * min(1.0, (end_s - t_cur) / 2.2)
            accent = 1.16 if idx % 4 == 0 else 0.86
            self._add_to(self.bed_L, self.bed_R, t_cur, sig * env, gain=gain * macro * accent, pan=(-0.22 if idx % 2 == 0 else 0.22))
            t_cur += step
            idx += 1

    def apply_tactical_drops(self, drops):
        """Aplica caidas dramaticas solo sobre el stem musical (bed), dejando respirar el ambiente y campanas."""
        env = np.ones(self.N, dtype=np.float32)
        for t0, t1, floor_g, ramp_s in drops:
            i0 = max(0, int(t0 * SR))
            i1 = min(self.N, int(t1 * SR))
            ir = max(1, int(ramp_s * SR))
            if i1 <= i0: continue
            d_env = np.full(i1 - i0, floor_g, dtype=np.float32)
            r_in = min(ir, (i1 - i0) // 2)
            r_out = min(ir, (i1 - i0) - r_in)
            if r_in > 0:
                d_env[:r_in] = 1.0 - (1.0 - floor_g) * (0.5 - 0.5 * np.cos(np.linspace(0, np.pi, r_in, dtype=np.float32)))
            if r_out > 0:
                d_env[-r_out:] = floor_g + (1.0 - floor_g) * (0.5 - 0.5 * np.cos(np.linspace(0, np.pi, r_out, dtype=np.float32)))
            env[i0:i1] = np.minimum(env[i0:i1], d_env)
        self.bed_L *= env
        self.bed_R *= env

    def add_ambience(self, start_s, end_s, kind="steppe", gain=0.14):
        d = max(1.0, end_s - start_s)
        n = int(SR * d)
        tt = np.linspace(0, d, n, endpoint=False, dtype=np.float32)
        nL = self.rng.normal(0, 1, n).astype(np.float32)
        nR = self.rng.normal(0, 1, n).astype(np.float32)
        if kind == "steppe":
            sL = self._fft_band(nL, 120.0, 560.0) * (0.55 + 0.45 * np.sin(2 * np.pi * 0.11 * tt))
            sR = self._fft_band(nR, 135.0, 600.0) * (0.55 + 0.45 * np.sin(2 * np.pi * 0.09 * tt + 1.4))
        elif kind == "bio":
            sL = self._fft_band(nL, 42.0, 145.0) * (0.65 + 0.35 * np.sin(2 * np.pi * 0.40 * tt))
            sR = self._fft_band(nR, 45.0, 155.0) * (0.65 + 0.35 * np.cos(2 * np.pi * 0.36 * tt))
        elif kind == "siege":
            rumL = self._fft_band(nL, 38.0, 125.0) * 1.15
            rumR = self._fft_band(nR, 38.0, 130.0) * 1.15
            crk = (self.rng.random(n) > 0.99935).astype(np.float32) * self.rng.uniform(0.3, 1.0, n).astype(np.float32)
            crk = self._fft_band(crk, 1600.0, 4400.0) * 1.35
            sL, sR = rumL + crk, rumR + np.roll(crk, 420)
        elif kind == "sea":
            wave_lfo = (0.45 + 0.55 * (np.sin(2 * np.pi * 0.13 * tt) ** 2)).astype(np.float32)
            sL = self._fft_band(nL, 58.0, 350.0) * wave_lfo
            sR = self._fft_band(nR, 62.0, 370.0) * np.roll(wave_lfo, int(SR * 0.85))
        else:
            sL = self._fft_band(nL, 65.0, 320.0)
            sR = self._fft_band(nR, 65.0, 320.0)
        env = np.ones(n, dtype=np.float32)
        fi = min(n // 2, int(SR * 2.4))
        if fi > 0:
            env[:fi] = np.linspace(0, 1, fi, dtype=np.float32)
            env[-fi:] = np.linspace(1, 0, fi, dtype=np.float32)
        self._add_to(self.amb_L, self.amb_R, start_s, sL * env, gain=gain, pan=-0.62)
        self._add_to(self.amb_L, self.amb_R, start_s, sR * env, gain=gain, pan=0.62)

    def play_leitmotif(self, start_s, gain=0.22, dark=False, noble=False):
        seq = ["D3", "E3", "A3", "D4"] if noble else (["D3", "Bb2", "A2", "D2"] if dark else ["D3", "F3", "E3", "D3"])
        for i, nm in enumerate(seq):
            d = 2.9 if i < 3 else 4.8
            tt = np.linspace(0, d, int(SR * d), endpoint=False, dtype=np.float32)
            f = NOTES[nm]
            piano = (0.68 * np.sin(2 * np.pi * f * tt)
                     + 0.22 * np.sin(2 * np.pi * 2 * f * tt) * np.exp(-tt * 1.4)
                     + 0.08 * np.sin(2 * np.pi * 3 * f * tt) * np.exp(-tt * 2.5))
            env = np.minimum(1.0, tt / 0.038) * np.exp(-tt * 0.68)
            self._add_to(self.fg_L, self.fg_R, start_s + i * 1.22, piano * env, gain=gain, pan=(-0.30 if i % 2 == 0 else 0.30))

    def sfx_swell(self, start_s, d=1.35, gain=0.20):
        tt = np.linspace(0, d, int(SR * d), endpoint=False, dtype=np.float32)
        n = self._fft_band(self.rng.normal(0, 1, len(tt)).astype(np.float32), 80.0, 480.0)
        self._add_to(self.fg_L, self.fg_R, start_s, n * (np.sin(np.pi * tt / d) ** 2.6) * 2.2, gain=gain, pan=float(self.rng.uniform(-0.24, 0.24)))

    def sfx_boom(self, start_s, d=1.65, f0=80.0, f1=29.0, gain=0.31):
        tt = np.linspace(0, d, int(SR * d), endpoint=False, dtype=np.float32)
        freq = f1 + (f0 - f1) * np.exp(-tt * 6.0)
        sig = np.sin(2 * np.pi * np.cumsum(freq) / SR) * np.exp(-tt * 2.4) * np.minimum(1.0, tt / 0.015)
        self._add_to(self.fg_L, self.fg_R, start_s, sig, gain=gain)

    def sfx_paper(self, start_s, d=0.45, gain=0.14):
        tt = np.linspace(0, d, int(SR * d), endpoint=False, dtype=np.float32)
        n = self._fft_band(self.rng.normal(0, 1, len(tt)).astype(np.float32), 700.0, 2800.0)
        self._add_to(self.fg_L, self.fg_R, start_s, n * (np.sin(np.pi * tt / d) ** 2.0) * 0.65, gain=gain, pan=float(self.rng.uniform(-0.3, 0.3)))

    def sfx_bell(self, start_s, d=6.0, f=146.83, gain=0.26):
        tt = np.linspace(0, d, int(SR * d), endpoint=False, dtype=np.float32)
        sig = (
            0.52 * np.sin(2 * np.pi * f * tt) * np.exp(-tt * 0.54)
            + 0.24 * np.sin(2 * np.pi * f * 2.00 * tt) * np.exp(-tt * 1.02)
            + 0.14 * np.sin(2 * np.pi * f * 2.40 * tt) * np.exp(-tt * 1.42)
            + 0.09 * np.sin(2 * np.pi * f * 3.01 * tt) * np.exp(-tt * 1.95)
        ) * np.minimum(1.0, tt / 0.025)
        self._add_to(self.fg_L, self.fg_R, start_s, sig, gain=gain)

    def sfx_pulse(self, start_s, end_s, period=1.30, gain=0.20):
        for p in np.arange(start_s, end_s - 0.45, period):
            self.sfx_boom(p, d=0.30, f0=60, f1=29, gain=gain)
            self.sfx_boom(p + 0.24, d=0.25, f0=50, f1=25, gain=gain * 0.68)

    def sfx_ticks(self, start_s, end_s, period=0.72, gain=0.16):
        tt = np.linspace(0, 0.045, int(SR * 0.045), endpoint=False, dtype=np.float32)
        tk = np.sin(2 * np.pi * 920 * tt) * np.exp(-tt * 110) * 0.22
        for p in np.arange(start_s, end_s - 0.3, period):
            self._add_to(self.fg_L, self.fg_R, p, tk, gain=gain)

    def save(self, path):
        # Aplicar bolsillo vocal al stem de cama musical para claridad total en celular y audifonos
        bed_L = self._vocal_pocket_eq(self.bed_L)
        bed_R = self._vocal_pocket_eq(self.bed_R)
        dry_L = bed_L + self.amb_L + self.fg_L
        dry_R = bed_R + self.amb_R + self.fg_R

        # Reverb de sala historica (2.1s) por convolucion FFT
        ir_len = int(SR * 2.1)
        tt = np.linspace(0, 2.1, ir_len, endpoint=False, dtype=np.float32)
        decay = np.exp(-tt * 2.65).astype(np.float32)
        irL = self._fft_band(self.rng.normal(0, 1, ir_len).astype(np.float32) * decay, 85.0, 2800.0)
        irR = self._fft_band(self.rng.normal(0, 1, ir_len).astype(np.float32) * decay, 85.0, 2800.0)
        for ms, amp in [(28, 0.32), (55, 0.24), (90, 0.16)]:
            idx = int(SR * ms / 1000.0)
            irL[idx] += amp
            irR[idx + 145] += amp * 0.92
        irL /= (np.sqrt(np.sum(irL ** 2)) + 1e-6)
        irR /= (np.sqrt(np.sum(irR ** 2)) + 1e-6)

        wet = self.profile["reverb_wet"]
        wetL = self._ola_convolve(bed_L + self.fg_L * 0.9, irL)
        wetR = self._ola_convolve(bed_R + self.fg_R * 0.9, irR)
        L = dry_L * (1.0 - wet * 0.30) + wetL * wet
        R = dry_R * (1.0 - wet * 0.30) + wetR * wet

        fade = np.ones(self.N, dtype=np.float32)
        fi, fo = int(SR * 0.8), int(SR * 3.0)
        fade[:fi] = np.linspace(0, 1, fi, dtype=np.float32)
        fade[-fo:] = np.linspace(1, 0, fo, dtype=np.float32)
        L *= fade; R *= fade

        rms = float(np.sqrt(0.5 * (np.mean(L ** 2) + np.mean(R ** 2))) + 1e-8)
        scale = min(3.4, 0.165 / rms)
        L = np.tanh(L * scale * 0.92) * 0.92
        R = np.tanh(R * scale * 0.92) * 0.92
        with wave.open(path, "w") as wf:
            wf.setnchannels(2); wf.setsampwidth(2); wf.setframerate(SR)
            wf.writeframes((np.column_stack((L, R)) * 32767).astype(np.int16).tobytes())
        return round(20 * np.log10(float(np.sqrt(0.5 * (np.mean(L**2) + np.mean(R**2)))) + 1e-9), 2)

```

### `output/youtube_capitulos.txt`
```txt
00:00 Acto I: El Origen Invisible
06:03 Acto II: La Sombra sobre Europa
11:14 Acto III: Miedo, Medicina y Fanatismo
15:33 Acto IV: Las Cenizas y el Nuevo Mundo

```

### `brand/Brand_Guidelines.md`
```md
# Brand Guidelines: La Peste Negra (1347–1353) — Documental Histórico
- **Formato:** 16:9 (1920x1080), 30 fps, duración objetivo 16–18 minutos (7 capítulos modulares).
- **Dirección Estética:** Archivo Editorial Moderno (Vox / Johnny Harris). Mapas vectoriales de precisión, manuscritos y grabados medievales iluminados con viñeteado cinematográfico y grano fílmico sutil.
- **Tipografía:** Newsreader (titulares/cifras), JetBrains Mono (coordenadas, fechas, datos), Inter (subtítulos y cuerpo).
- **Ritmo y Movimiento:** Dinámico y ágil. Cortes sincronizados al golpe de voz, contadores numéricos rápidos, curvas `power3.out` y `expo.out`.
- **Sellos y Subtítulos:** Sellos tácticos en esquina superior izquierda (`44°50'N 35°23'E · CAFFA, 1347`). Subtítulos cinematográficos limpios abajo, cero cajas de noticiero.
- **Diseño Sonoro:** Efectos procedurales derivados del movimiento (`sound-sheet.mjs`) + atmósfera ambiental oscura a `-24 LUFS`.

```

### `brand/design.md`
```md
# Brand & Look-and-Feel System v4.1 — Tactile Archival Documentary
- Regla de Limpieza de Encuadre: NUNCA colocar titulos, coordenadas ni HUD en la esquina superior izquierda.
- Tipografia Natural: Libre Baskerville (titulares editoriales), Courier Prime (sellos y registros), DM Sans (cuerpo limpio).
- Paleta: Archival Dark (#14120F), Warm Parchment (#EAE2D0), Nautical Slate (#171B1E), Peste Crimson (#B8292F), Aged Gold (#C89B3C).
- Iluminacion y Viñeta: Viñeta al 26% en escenas de pergamino claro y 85% en escenas oscuras o fotograficas.
- Anclaje Forense: Cualquier circulo o flecha que señale un detalle fotografico debe compartir el mismo contenedor transformado que la imagen para no desfasarse durante el zoom.

```

### `brand/palette.json`
```json
{
  "project": "La Peste Negra (1347-1353)",
  "colors": {
    "background_primary": "#121110",
    "background_surface": "#1C1A18",
    "text_primary": "#F2ECE1",
    "text_secondary": "#A89F91",
    "accent_plague": "#B8292F",
    "accent_gold": "#C89B3C",
    "grid_lines": "#2E2A26"
  }
}

```

### `scripts/build_audio.py`
```py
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

```

### `scripts/build_intro.py`
```py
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

```

### `scripts/fetch_assets.py`
```py
import os, subprocess, requests
from PIL import Image
from io import BytesIO

os.makedirs("assets_pool/images", exist_ok=True)
os.makedirs("assets_pool/videos", exist_ok=True)
HDR = {"User-Agent": "Mozilla/5.0 (X11; Linux x86_64) DocumentaryBot/1.0"}
BAD = ["alamy", "getty", "shutterstock", "istock", "dreamstime", "123rf", "depositphotos", "vecteezy"]
IMG_Q = ["Black Death", "Danse Macabre", "Plague of Florence", "Siege of Caffa", "Flagellants", "Toggenburg Bible", "Triumph of Death", "Yersinia pestis", "Medieval ship", "Bubonic plague"]
VID_Q = ["Yersinia pestis", "Black Death", "Bubonic plague", "Medieval manuscript", "Sailing ship"]
img_n, vid_n, seen = 0, 0, set()
for q in IMG_Q:
    p = {"action":"query","format":"json","generator":"search","gsrsearch":f"filetype:bitmap {q}","gsrnamespace":6,"gsrlimit":8,"prop":"imageinfo","iiprop":"url|size"}
    try:
        pages = requests.get("https://commons.wikimedia.org/w/api.php", params=p, headers=HDR, timeout=15).json().get("query",{}).get("pages",{})
    except Exception: continue
    for pg in pages.values():
        u = pg.get("imageinfo",[{}])[0].get("url","")
        if not u or u in seen or any(b in u.lower() for b in BAD): continue
        seen.add(u)
        try:
            d = requests.get(u, headers=HDR, timeout=20).content
            if len(d) < 102400: continue
            im = Image.open(BytesIO(d))
            w, h = im.size
            if w < 1000 or h < 600: continue
            out = f"assets_pool/images/img_{img_n:02d}_{w}x{h}.jpg"
            im.convert("RGB").save(out, quality=92)
            print(f"[IMG OK] {out}")
            img_n += 1
        except Exception: pass
for q in VID_Q:
    p = {"action":"query","format":"json","generator":"search","gsrsearch":f"filetype:video {q}","gsrnamespace":6,"gsrlimit":5,"prop":"imageinfo","iiprop":"url|size"}
    try:
        pages = requests.get("https://commons.wikimedia.org/w/api.php", params=p, headers=HDR, timeout=15).json().get("query",{}).get("pages",{})
    except Exception: pages = {}
    for pg in pages.values():
        u = pg.get("imageinfo",[{}])[0].get("url","")
        if not u or u in seen or any(b in u.lower() for b in BAD): continue
        seen.add(u)
        raw, mp4 = f"assets_pool/videos/raw_{vid_n:02d}.webm", f"assets_pool/videos/vid_{vid_n:02d}.mp4"
        try:
            with requests.get(u, headers=HDR, stream=True, timeout=30) as r:
                with open(raw, "wb") as f:
                    for ch in r.iter_content(65536): f.write(ch)
            if os.path.getsize(raw) < 250000: os.remove(raw); continue
            subprocess.run(["ffmpeg","-y","-i",raw,"-t","15","-vf","scale=1280:-2","-c:v","libx264","-preset","fast","-crf","23","-an","-pix_fmt","yuv420p",mp4], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=True)
            os.remove(raw)
            print(f"[VID OK] {mp4}")
            vid_n += 1
        except Exception:
            if os.path.exists(raw): os.remove(raw)
print(f"TOTAL -> Imágenes: {img_n} | Videos MP4: {vid_n}")

```

### `scripts/prep_acto1.py`
```py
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

```

### `.hyperframes/render-outputs.json`
```json
{"version":1,"paths":["output/intro_raw.mp4"]}

```

### `actos/acto1/index.html`
```html
<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<title>Acto 1 Definitivo - El Origen Invisible (48 Cortes)</title>
<link href="https://fonts.googleapis.com/css2?family=Courier+Prime:ital,wght@0,400;0,700;1,400&family=Libre+Baskerville:ital,wght@0,400;0,700;1,400&display=swap" rel="stylesheet">
<script src="https://cdn.jsdelivr.net/npm/gsap@3.12.5/dist/gsap.min.js"></script>
<script src="libs/d3.min.js"></script>
<script src="libs/topojson-client.min.js"></script>
<script src="libs/rough.js"></script>
<script src="libs/world-data-50m.js"></script>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body, #root { width: 1920px; height: 1080px; overflow: hidden; background: #070B0F; color: #F2ECE1; font-family: 'Libre Baskerville', serif; position: relative; }
  #stage { position: absolute; inset: 0; width: 1920px; height: 1080px; }
  .scene { position: absolute; inset: 0; opacity: 0; overflow: hidden; will-change: transform, opacity; }

  .bg-obsidian { background: radial-gradient(circle at 50% 44%, #1B1713 0%, #080706 100%); }
  .bg-parchment { background-color: #EFE6D2; background-image: radial-gradient(circle at 50% 45%, #F5EFE0 0%, #D9CCA9 100%); color: #1A1612; }
  .paper-grain { position: absolute; inset: 0; pointer-events: none; opacity: 0.14; background-image: repeating-linear-gradient(to bottom, transparent 0px, transparent 54px, rgba(40,32,22,0.22) 55px, rgba(40,32,22,0.22) 56px); }

  .stage-3d { position: absolute; inset: 0; perspective: 1450px; perspective-origin: 50% 48%; overflow: hidden; background: #070B0F; }
  .plane-3d { position: absolute; left: -440px; top: -410px; width: 2800px; height: 1900px; transform-style: preserve-3d; will-change: transform; }
  .map-layer { position: absolute; inset: 0; width: 2800px; height: 1900px; }

  .desk-plane { position: absolute; left: -320px; top: -220px; width: 2560px; height: 1520px; transform-style: preserve-3d; will-change: transform; }
  .plate-folio { position: absolute; background: #1B1610; padding: 12px; border: 1px solid rgba(200,155,60,0.40); box-shadow: 0 50px 110px rgba(0,0,0,0.95); overflow: hidden; }
  .plate-folio img { width: 100%; height: 100%; display: block; object-fit: cover; filter: sepia(0.22) contrast(1.12) brightness(0.90); }
  .desk-spot { position: absolute; inset: 0; pointer-events: none; z-index: 20; background: radial-gradient(ellipse at 50% 48%, rgba(255,218,160,0.14) 0%, rgba(7,6,5,0.88) 72%); }

  .scope-mask { position: absolute; inset: 0; pointer-events: none; z-index: 15; background: radial-gradient(circle at 50% 50%, transparent 36%, rgba(120,40,35,0.14) 38.5%, rgba(8,7,6,0.97) 41.2%, #050403 100%); }
  .scope-ring { position: absolute; left: 50%; top: 50%; width: 830px; height: 830px; transform: translate(-50%,-50%); border-radius: 50%; border: 2px solid rgba(229,185,92,0.34); box-shadow: inset 0 0 60px rgba(0,0,0,0.85), 0 0 0 14px rgba(18,15,12,0.9); pointer-events: none; z-index: 16; }

  .pure-center { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; padding: 100px 140px; }
  .pure-title { font-size: 86px; font-weight: 700; letter-spacing: 3px; line-height: 1.14; max-width: 1460px; will-change: transform, opacity; }
  .pure-mega { font-size: 205px; font-weight: 700; color: #B8292F; line-height: 0.95; letter-spacing: -2px; }
  .pure-mono { font-family: 'Courier Prime', monospace; font-size: 25px; letter-spacing: 6px; color: #E5B95C; text-transform: uppercase; margin-top: 20px; }
  .quote-pure { max-width: 1380px; border-left: 5px solid #9E1C20; padding: 12px 0 12px 48px; text-align: left; }

  .split-vis { position: absolute; inset: 0; display: flex; }
  .split-half { width: 50%; height: 100%; position: relative; overflow: hidden; }
  .split-hair { width: 2px; height: 100%; background: #C89B3C; z-index: 10; transform-origin: top center; }
  .vignette { position: absolute; inset: 0; pointer-events: none; z-index: 80; opacity: 0.85; background: radial-gradient(circle at center, transparent 48%, rgba(4,4,3,0.92) 100%); }
</style>
</head>
<body>
<div id="root" data-composition-id="root" data-width="1920" data-height="1080" data-fps="30">
  <div id="stage"></div>
  <div class="vignette" id="vig"></div>
</div>
<script src="cuts.js"></script>
<script src="engine.js"></script>
</body>
</html>

```

### `actos/acto2/index.html`
```html
<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<title>Acto 2 Definitivo - La Tormenta sobre Europa</title>
<link href="https://fonts.googleapis.com/css2?family=Courier+Prime:ital,wght@0,400;0,700;1,400&family=Libre+Baskerville:ital,wght@0,400;0,700;1,400&display=swap" rel="stylesheet">
<script src="https://cdn.jsdelivr.net/npm/gsap@3.12.5/dist/gsap.min.js"></script>
<script src="libs/d3.min.js"></script>
<script src="libs/topojson-client.min.js"></script>
<script src="libs/rough.js"></script>
<script src="libs/world-data-50m.js"></script>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body, #root { width: 1920px; height: 1080px; overflow: hidden; background: #070B0F; color: #F2ECE1; font-family: 'Libre Baskerville', serif; position: relative; }
  #stage { position: absolute; inset: 0; width: 1920px; height: 1080px; }
  .scene { position: absolute; inset: 0; opacity: 0; overflow: hidden; will-change: transform, opacity; }

  .bg-obsidian { background: radial-gradient(circle at 50% 44%, #1B1713 0%, #080706 100%); }
  .bg-parchment { background-color: #EFE6D2; background-image: radial-gradient(circle at 50% 45%, #F5EFE0 0%, #D9CCA9 100%); color: #1A1612; }
  .paper-grain { position: absolute; inset: 0; pointer-events: none; opacity: 0.14; background-image: repeating-linear-gradient(to bottom, transparent 0px, transparent 54px, rgba(40,32,22,0.22) 55px, rgba(40,32,22,0.22) 56px); }

  .stage-3d { position: absolute; inset: 0; perspective: 1450px; perspective-origin: 50% 48%; overflow: hidden; background: #070B0F; }
  .plane-3d { position: absolute; left: -440px; top: -410px; width: 2800px; height: 1900px; transform-style: preserve-3d; will-change: transform; }
  .map-layer { position: absolute; inset: 0; width: 2800px; height: 1900px; }

  .desk-plane { position: absolute; left: -320px; top: -220px; width: 2560px; height: 1520px; transform-style: preserve-3d; will-change: transform; }
  .plate-folio { position: absolute; background: #1B1610; padding: 12px; border: 1px solid rgba(200,155,60,0.42); box-shadow: 0 50px 110px rgba(0,0,0,0.95); overflow: hidden; }
  .plate-folio img { width: 100%; height: 100%; display: block; object-fit: cover; filter: sepia(0.20) contrast(1.12) brightness(0.90); }
  .desk-spot { position: absolute; inset: 0; pointer-events: none; z-index: 20; background: radial-gradient(ellipse at 50% 48%, rgba(255,218,160,0.14) 0%, rgba(7,6,5,0.88) 72%); }

  .scope-mask { position: absolute; inset: 0; pointer-events: none; z-index: 15; background: radial-gradient(circle at 50% 50%, transparent 36%, rgba(120,40,35,0.14) 38.5%, rgba(8,7,6,0.97) 41.2%, #050403 100%); }
  .scope-ring { position: absolute; left: 50%; top: 50%; width: 830px; height: 830px; transform: translate(-50%,-50%); border-radius: 50%; border: 2px solid rgba(229,185,92,0.34); box-shadow: inset 0 0 60px rgba(0,0,0,0.85), 0 0 0 14px rgba(18,15,12,0.9); pointer-events: none; z-index: 16; }

  .pure-center { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; padding: 100px 140px; }
  .pure-title { font-size: 82px; font-weight: 700; letter-spacing: 3px; line-height: 1.15; max-width: 1460px; will-change: transform, opacity; }
  .pure-mega { font-size: 200px; font-weight: 700; color: #B8292F; line-height: 0.95; letter-spacing: -2px; }
  .pure-mono { font-family: 'Courier Prime', monospace; font-size: 24px; letter-spacing: 5px; color: #E5B95C; text-transform: uppercase; margin-top: 20px; }
  .quote-pure { max-width: 1380px; border-left: 5px solid #9E1C20; padding: 12px 0 12px 48px; text-align: left; }

  .vignette { position: absolute; inset: 0; pointer-events: none; z-index: 80; opacity: 0.85; background: radial-gradient(circle at center, transparent 48%, rgba(4,4,3,0.92) 100%); }
  .grain { position: absolute; inset: 0; pointer-events: none; z-index: 90; opacity: 0.045; background-image: url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E"); }
</style>
</head>
<body>
<div id="root" data-composition-id="root" data-width="1920" data-height="1080" data-fps="30">
  <div id="stage"></div>
  <div class="vignette" id="vig"></div>
  <div class="grain"></div>
</div>
<script src="cuts.js"></script>
<script src="engine.js"></script>
</body>
</html>

```

### `actos/acto3/index.html`
```html
<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<title>Acto 3 v2 Definitivo - Miedo, Medicina y Fanatismo (Motor Rapido v8.2)</title>
<link href="https://fonts.googleapis.com/css2?family=Courier+Prime:ital,wght@0,400;0,700;1,400&family=Libre+Baskerville:ital,wght@0,400;0,700;1,400&display=swap" rel="stylesheet">
<script src="https://cdn.jsdelivr.net/npm/gsap@3.12.5/dist/gsap.min.js"></script>
<script src="libs/d3.min.js"></script>
<script src="libs/topojson-client.min.js"></script>
<script src="libs/world-data-50m.js"></script>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body, #root { width: 1920px; height: 1080px; overflow: hidden; background: #070B0F; color: #F2ECE1; font-family: 'Libre Baskerville', serif; position: relative; }
  #stage { position: absolute; inset: 0; width: 1920px; height: 1080px; }
  .scene { position: absolute; inset: 0; opacity: 0; overflow: hidden; will-change: transform, opacity; }

  .bg-obsidian { background: radial-gradient(circle at 50% 44%, #1A1511 0%, #080706 100%); }
  .bg-parchment { background-color: #EFE6D2; background-image: radial-gradient(circle at 50% 45%, #F5EFE0 0%, #D9CCA9 100%); color: #1A1612; }
  .paper-grain { position: absolute; inset: 0; pointer-events: none; opacity: 0.12; background-image: repeating-linear-gradient(to bottom, transparent 0px, transparent 54px, rgba(40,32,22,0.20) 55px, rgba(40,32,22,0.20) 56px); }

  .stage-3d { position: absolute; inset: 0; perspective: 1450px; perspective-origin: 50% 48%; overflow: hidden; background: #070B0F; }
  .plane-3d { position: absolute; left: -240px; top: -260px; width: 2400px; height: 1600px; transform-style: preserve-3d; will-change: transform; }
  .map-layer { position: absolute; inset: 0; width: 2400px; height: 1600px; display: block; }

  .desk-plane { position: absolute; left: -320px; top: -220px; width: 2560px; height: 1520px; transform-style: preserve-3d; will-change: transform; }
  .plate-folio { position: absolute; background: #1B1610; padding: 10px; border: 1px solid rgba(200,155,60,0.46); box-shadow: 0 22px 46px rgba(0,0,0,0.88); overflow: hidden; }
  .plate-folio img { width: 100%; height: 100%; display: block; object-fit: cover; }
  .desk-spot { position: absolute; inset: 0; pointer-events: none; z-index: 20; background: radial-gradient(ellipse at 50% 48%, rgba(255,218,160,0.12) 0%, rgba(7,6,5,0.86) 74%); }

  .pure-center { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; padding: 100px 140px; }
  .pure-title { font-size: 80px; font-weight: 700; letter-spacing: 3px; line-height: 1.15; max-width: 1460px; will-change: transform, opacity; }
  .pure-mega { font-size: 196px; font-weight: 700; color: #B8292F; line-height: 0.95; letter-spacing: -2px; }
  .pure-mono { font-family: 'Courier Prime', monospace; font-size: 24px; letter-spacing: 5px; color: #E5B95C; text-transform: uppercase; margin-top: 20px; }
  .quote-pure { max-width: 1380px; border-left: 5px solid #9E1C20; padding: 12px 0 12px 48px; text-align: left; }

  .vignette { position: absolute; inset: 0; pointer-events: none; z-index: 900; opacity: 0.84; background: radial-gradient(circle at center, transparent 50%, rgba(4,4,3,0.90) 100%); }
</style>
</head>
<body>
<div id="root" data-composition-id="root" data-width="1920" data-height="1080" data-fps="30">
  <div id="stage"></div>
  <div class="vignette" id="vig"></div>
</div>
<script src="cuts.js"></script>
<script src="engine.js"></script>
</body>
</html>

```

### `actos/acto4/index.html`
```html
<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<title>Acto 4 Definitivo - Las Cenizas y el Nuevo Mundo (Motor Rapido v8.2)</title>
<link href="https://fonts.googleapis.com/css2?family=Courier+Prime:ital,wght@0,400;0,700;1,400&family=Libre+Baskerville:ital,wght@0,400;0,700;1,400&display=swap" rel="stylesheet">
<script src="https://cdn.jsdelivr.net/npm/gsap@3.12.5/dist/gsap.min.js"></script>
<script src="libs/d3.min.js"></script>
<script src="libs/topojson-client.min.js"></script>
<script src="libs/world-data-50m.js"></script>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body, #root { width: 1920px; height: 1080px; overflow: hidden; background: #070B0F; color: #F2ECE1; font-family: 'Libre Baskerville', serif; position: relative; }
  #stage { position: absolute; inset: 0; width: 1920px; height: 1080px; }
  .scene { position: absolute; inset: 0; opacity: 0; overflow: hidden; will-change: transform, opacity; }

  .bg-obsidian { background: radial-gradient(circle at 50% 44%, #1A1511 0%, #080706 100%); }
  .bg-parchment { background-color: #EFE6D2; background-image: radial-gradient(circle at 50% 45%, #F5EFE0 0%, #D9CCA9 100%); color: #1A1612; }
  .paper-grain { position: absolute; inset: 0; pointer-events: none; opacity: 0.12; background-image: repeating-linear-gradient(to bottom, transparent 0px, transparent 54px, rgba(40,32,22,0.20) 55px, rgba(40,32,22,0.20) 56px); }

  .stage-3d { position: absolute; inset: 0; perspective: 1450px; perspective-origin: 50% 48%; overflow: hidden; background: #070B0F; }
  .plane-3d { position: absolute; left: -240px; top: -260px; width: 2400px; height: 1600px; transform-style: preserve-3d; will-change: transform; }
  .map-layer { position: absolute; inset: 0; width: 2400px; height: 1600px; display: block; }

  .desk-plane { position: absolute; left: -320px; top: -220px; width: 2560px; height: 1520px; transform-style: preserve-3d; will-change: transform; }
  .plate-folio { position: absolute; background: #1B1610; padding: 10px; border: 1px solid rgba(200,155,60,0.46); box-shadow: 0 22px 46px rgba(0,0,0,0.88); overflow: hidden; }
  .plate-folio img { width: 100%; height: 100%; display: block; object-fit: cover; }
  .desk-spot { position: absolute; inset: 0; pointer-events: none; z-index: 20; background: radial-gradient(ellipse at 50% 48%, rgba(255,218,160,0.12) 0%, rgba(7,6,5,0.86) 74%); }

  .pure-center { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; padding: 100px 140px; }
  .pure-title { font-size: 78px; font-weight: 700; letter-spacing: 3px; line-height: 1.15; max-width: 1460px; will-change: transform, opacity; }
  .pure-mega { font-size: 184px; font-weight: 700; color: #B8292F; line-height: 0.95; letter-spacing: -2px; }
  .pure-mono { font-family: 'Courier Prime', monospace; font-size: 24px; letter-spacing: 5px; color: #E5B95C; text-transform: uppercase; margin-top: 20px; }
  .quote-pure { max-width: 1380px; border-left: 5px solid #9E1C20; padding: 12px 0 12px 48px; text-align: left; }

  .vignette { position: absolute; inset: 0; pointer-events: none; z-index: 900; opacity: 0.84; background: radial-gradient(circle at center, transparent 50%, rgba(4,4,3,0.90) 100%); }
</style>
</head>
<body>
<div id="root" data-composition-id="root" data-width="1920" data-height="1080" data-fps="30">
  <div id="stage"></div>
  <div class="vignette" id="vig"></div>
</div>
<script src="cuts.js"></script>
<script src="engine.js"></script>
</body>
</html>

```

### `actos/intro/index.html`
```html
<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<title>Intro v8 - Editorial Natural</title>
<link href="https://fonts.googleapis.com/css2?family=Courier+Prime:ital,wght@0,400;0,700;1,400&family=DM+Sans:wght@400;500;700&family=Libre+Baskerville:ital,wght@0,400;0,700;1,400&display=swap" rel="stylesheet">
<script src="https://cdn.jsdelivr.net/npm/gsap@3.12.5/dist/gsap.min.js"></script>
<script src="libs/d3.min.js"></script>
<script src="libs/topojson-client.min.js"></script>
<script src="libs/rough.js"></script>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body, #root { width: 1920px; height: 1080px; overflow: hidden; background: #14120F; color: #F2ECE1; font-family: 'DM Sans', sans-serif; position: relative; }
  .scene { position: absolute; inset: 0; opacity: 0; overflow: hidden; will-change: transform, opacity; }
  .parchment-dark { background: radial-gradient(circle at 50% 45%, #241F18 0%, #120F0C 100%); }
  .parchment-light { background: radial-gradient(circle at 50% 46%, #EFE8D8 0%, #D9CEB8 100%); color: #1C1915; }
  .paper-lines { background-image: repeating-linear-gradient(to bottom, transparent 0px, transparent 62px, rgba(28,25,21,0.11) 63px, rgba(28,25,21,0.11) 64px); }
  .full-img { position: absolute; inset: -6%; width: 112%; height: 112%; object-fit: cover; filter: sepia(0.36) contrast(1.16) brightness(0.75); will-change: transform; }
  .scrim-bottom { position: absolute; inset: 0; background: linear-gradient(180deg, rgba(16,14,11,0.16) 0%, rgba(16,14,11,0.26) 46%, rgba(10,8,6,0.96) 100%); }
  .vignette { position: absolute; inset: 0; pointer-events: none; z-index: 80; opacity: 0.85; background: radial-gradient(circle at center, transparent 54%, rgba(8,7,5,0.88) 100%); }
  .kicker { font-family: 'Courier Prime', monospace; font-size: 21px; font-weight: 700; letter-spacing: 2.5px; color: #E5B95C; text-transform: uppercase; line-height: 1.3; }
  .serif-xl { font-family: 'Libre Baskerville', serif; font-size: 92px; font-weight: 700; line-height: 1.12; letter-spacing: -0.5px; }
  .serif-lg { font-family: 'Libre Baskerville', serif; font-size: 62px; font-weight: 700; line-height: 1.16; letter-spacing: -0.3px; }
  .lower-cap { position: absolute; left: 86px; bottom: 76px; z-index: 30; max-width: 1240px; display: flex; flex-direction: column; gap: 14px; text-shadow: 0 8px 28px rgba(0,0,0,0.95); }
  .slam-center { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; padding: 80px; gap: 22px; }
  .ledger-sheet { width: 1260px; padding: 64px 80px; position: relative; text-align: left; }
  .ledger-row { display: flex; justify-content: space-between; align-items: baseline; padding: 26px 0; border-bottom: 2px solid rgba(28,25,21,0.2); }
  .ledger-item { font-family: 'Libre Baskerville', serif; font-size: 50px; font-weight: 700; color: #1C1915; }
  .ledger-meta { font-family: 'Courier Prime', monospace; font-size: 20px; color: #574E40; letter-spacing: 1.5px; }
  .pillar-strip { display: flex; align-items: center; gap: 44px; margin-top: 28px; font-family: 'Courier Prime', monospace; font-size: 28px; font-weight: 700; letter-spacing: 3.5px; }
  .pillar-div { width: 2px; height: 32px; background: #C89B3C; opacity: 0.65; }
</style>
</head>
<body>
<div id="root" data-composition-id="root" data-width="1920" data-height="1080" data-fps="30">
  <div class="scene" id="s1" style="background:#171B1E;">
    <svg id="map-svg" viewBox="0 0 1920 1080" width="1920" height="1080"><g id="map-cam"></g></svg>
    <div class="lower-cap" id="cap1">
      <div class="kicker">OCTUBRE 1347 · RUTA MAR NEGRO → SICILIA</div>
      <div class="serif-lg">12 galeras genovesas atracan en Mesina</div>
    </div>
  </div>

  <div class="scene parchment-light" id="s2">
    <div class="slam-center">
      <div class="ledger-sheet paper-lines">
        <div style="font-family:'Courier Prime',monospace; font-size:20px; font-weight:700; letter-spacing:2.5px; color:#8B2024; margin-bottom:18px;">REGISTRO DE ADUANA · PUERTO DE MESINA · CARGA DECLARADA</div>
        <div class="ledger-row" id="lr1"><span class="ledger-item">I. Especias de Oriente</span><span class="ledger-meta">PIMIENTA · CANELA · CLAVO</span></div>
        <div class="ledger-row" id="lr2"><span class="ledger-item">II. Pieles del Mar Negro</span><span class="ledger-meta">PELETERÍA FINA · CAFFA</span></div>
        <div class="ledger-row" id="lr3"><span class="ledger-item">III. Seda Cruda</span><span class="ledger-meta">RUTA DE CONSTANTINOPLA</span></div>
        <svg id="ledger-ink" viewBox="0 0 1260 480" style="position:absolute; inset:0; width:1260px; height:480px; pointer-events:none;"></svg>
      </div>
    </div>
  </div>

  <div class="scene parchment-dark" id="s3">
    <div class="slam-center">
      <div class="kicker" style="color:#E5B95C;">INSPECCIÓN DE CUBIERTA · PUERTO DE MESINA</div>
      <div class="serif-xl" id="s3-t" style="max-width:1400px;">UNA ESCENA QUE DESAFÍA TODA LÓGICA</div>
      <svg id="ul-s3" viewBox="0 0 980 24" width="980" height="24"></svg>
    </div>
  </div>

  <div class="scene" id="s4">
    <img class="full-img" id="img4" src="assets/intro_img_1.jpg">
    <div class="scrim-bottom"></div>
    <div class="lower-cap" id="cap4">
      <div class="kicker">CRÓNICA DE ABORDAJE · CUBIERTA DE GALERAS</div>
      <div class="serif-lg">La mayoría de los marineros yacía muerta sobre cubierta</div>
    </div>
  </div>

  <div class="scene" id="s5">
    <div id="zoom-stage" style="position:absolute; inset:0; width:1920px; height:1080px; transform-origin: 24% 34%; will-change: transform;">
      <img class="full-img" src="assets/intro_img_1.jpg">
      <svg id="forensic-svg" viewBox="0 0 1920 1080" style="position:absolute; inset:0; width:1920px; height:1080px; z-index:20;"></svg>
    </div>
    <div class="scrim-bottom"></div>
    <div class="lower-cap" id="cap5">
      <div class="kicker">SÍNTOMAS CLÍNICOS · CUELLO Y AXILAS</div>
      <div class="serif-lg">Fiebres ardientes y bultos negros del tamaño de un huevo</div>
    </div>
  </div>

  <div class="scene parchment-light" id="s6">
    <div class="slam-center">
      <div style="font-family:'Courier Prime',monospace; font-size:21px; font-weight:700; letter-spacing:2.5px; color:#574E40;">DECRETO DE CAPITANÍA · OCTUBRE 1347</div>
      <div class="serif-xl" style="font-size:74px; color:#1C1915; max-width:1380px;">ORDEN DE EXPULSIÓN INMEDIATA DE LAS 12 GALERAS</div>
      <div style="position:relative; width:880px; height:140px; margin-top:10px;" id="stamp-wrap">
        <svg id="ink-stamp-svg" viewBox="0 0 880 140" width="880" height="140"></svg>
        <div style="position:absolute; inset:0; display:flex; align-items:center; justify-content:center; font-family:'Courier Prime',monospace; font-size:40px; font-weight:700; letter-spacing:3.5px; color:#9E1C20; transform:rotate(-3deg);">PERO YA ERA DEMASIADO TARDE</div>
      </div>
    </div>
  </div>

  <div class="scene parchment-dark" id="s7">
    <div class="slam-center" style="justify-content:flex-start; padding-top:110px; gap:14px;">
      <div class="kicker">DESEMBARCO EN CUESTIÓN DE DÍAS · YERSINIA PESTIS</div>
      <div class="serif-lg" style="font-size:52px;">De las bodegas a los muelles de Mesina</div>
      <svg id="harbor-svg" viewBox="0 0 1600 580" width="1600" height="580" style="margin-top:8px;"></svg>
    </div>
  </div>

  <div class="scene parchment-dark" id="s8">
    <div class="slam-center" style="justify-content:flex-start; padding-top:125px;">
      <div class="kicker">IMPACTO DEMOGRÁFICO · EN MENOS DE 5 AÑOS</div>
      <div style="font-family:'Libre Baskerville',serif; font-size:112px; font-weight:700; color:#B8292F; line-height:1;" id="pct-num">0% DE EUROPA</div>
      <svg id="chart-svg" viewBox="0 0 1300 420" width="1300" height="420" style="margin-top:16px;"></svg>
    </div>
  </div>

  <div class="scene" id="s9" style="background:#110E0B;">
    <img id="s9-bg" src="assets/intro_img_2.jpg" style="position:absolute; inset:0; width:100%; height:100%; object-fit:cover; opacity:0.24; filter:sepia(0.45) contrast(1.25) brightness(0.65);">
    <div class="slam-center">
      <div class="kicker">EUROPA · 1347 – 1353 · REDIBUJANDO EL MUNDO OCCIDENTAL</div>
      <div style="position:relative; padding:12px 46px;">
        <div id="title-brush" style="position:absolute; inset:0; background:#9E1C20; opacity:0.88; transform-origin:left center; z-index:1;"></div>
        <div class="serif-xl" style="position:relative; z-index:2; font-size:112px; letter-spacing:2px;">LA PESTE NEGRA</div>
      </div>
      <div class="pillar-strip">
        <span id="p1" style="color:#F2ECE1;">ECONOMÍA</span>
        <span class="pillar-div"></span>
        <span id="p2" style="color:#F2ECE1;">MEDICINA</span>
        <span class="pillar-div"></span>
        <span id="p3" style="color:#E5B95C;">PODER OCCIDENTAL</span>
      </div>
    </div>
  </div>
  <div class="vignette" id="vig"></div>
</div>
<script>
const TOTAL_DUR = 54.78;
window.__timelines = window.__timelines || {};
const tl = gsap.timeline({ paused: true });
window.__timelines["root"] = tl;

const lInk = document.getElementById('ledger-ink');
const rL = rough.svg(lInk);
const ink1 = rL.line(80, 204, 650, 204, { stroke: '#9E1C20', strokeWidth: 4, roughness: 2.0, seed: 11 });
const ink2 = rL.line(80, 314, 690, 314, { stroke: '#9E1C20', strokeWidth: 4, roughness: 2.0, seed: 12 });
const ink3 = rL.line(80, 424, 480, 424, { stroke: '#9E1C20', strokeWidth: 4, roughness: 2.0, seed: 13 });
lInk.appendChild(ink1); lInk.appendChild(ink2); lInk.appendChild(ink3);

const ul3 = rough.svg(document.getElementById('ul-s3')).line(10, 12, 970, 12, { stroke: '#B8292F', strokeWidth: 5.5, roughness: 2.0, seed: 15 });
document.getElementById('ul-s3').appendChild(ul3);

const stSvg = document.getElementById('ink-stamp-svg');
const rSt = rough.svg(stSvg);
stSvg.appendChild(rSt.rectangle(24, 16, 832, 108, { stroke: '#9E1C20', strokeWidth: 5, roughness: 2.6, seed: 61 }));
stSvg.appendChild(rSt.rectangle(34, 24, 812, 92, { stroke: '#9E1C20', strokeWidth: 2, roughness: 2.4, seed: 62 }));

const fSvg = d3.select('#forensic-svg');
const bubonCirc = rough.svg(document.getElementById('forensic-svg')).circle(445, 360, 118, { stroke: '#B8292F', strokeWidth: 4.5, roughness: 2.1, seed: 21 });
document.getElementById('forensic-svg').appendChild(bubonCirc);
fSvg.append('line').attr('x1', 504).attr('y1', 360).attr('x2', 710).attr('y2', 310).attr('stroke', '#E5B95C').attr('stroke-width', 3.5).attr('stroke-dasharray', '10 6');
fSvg.append('rect').attr('x', 718).attr('y', 284).attr('width', 440).attr('height', 42).attr('rx', 4).attr('fill', 'rgba(14,12,10,0.86)');
fSvg.append('text').attr('x', 734).attr('y', 312).attr('fill', '#E5B95C').attr('font-family', 'Courier Prime').attr('font-size', '20px').attr('font-weight', '700').text('BUBONES LINFÁTICOS (AXILA)');

const hSvg = d3.select('#harbor-svg');
const sketchPaths = [];
function addSketchPath(d, stroke, sw, stage) {
  const p = hSvg.append('path').attr('d', d).attr('fill', 'none').attr('stroke', stroke).attr('stroke-width', sw).attr('stroke-linecap', 'round').attr('stroke-linejoin', 'round');
  const len = p.node().getTotalLength();
  p.attr('stroke-dasharray', len).attr('stroke-dashoffset', len);
  sketchPaths.push({ node: p.node(), stage });
  return p;
}

addSketchPath('M 60 432 Q 150 420 240 432 T 420 432 T 600 432 T 780 432 T 860 432', '#6E6456', 2.8, 0);
addSketchPath('M 90 452 Q 190 442 290 452 T 490 452 T 690 452 T 850 452', '#524A3F', 2.2, 0);
addSketchPath('M 845 432 L 845 318 L 1510 318 L 1510 432', '#A89B86', 3.4, 0);
addSketchPath('M 910 432 L 910 375 A 55 52 0 0 1 1020 375 L 1020 432', '#8E7D63', 3.0, 0);
addSketchPath('M 1090 432 L 1090 375 A 55 52 0 0 1 1200 375 L 1200 432', '#8E7D63', 3.0, 0);
addSketchPath('M 845 344 L 1510 344', '#6E6456', 1.8, 0);

addSketchPath('M 115 235 L 225 245 L 235 282 L 555 282 L 665 242 C 630 335 585 398 525 432 L 195 432 C 155 392 128 320 115 235 Z', '#D6B16A', 3.8, 1);
addSketchPath('M 128 298 Q 390 318 632 288', '#B8934C', 2.4, 1);
addSketchPath('M 142 336 Q 390 356 602 328', '#B8934C', 2.2, 1);
addSketchPath('M 115 235 L 115 205 L 215 215 L 215 245', '#D6B16A', 3.0, 1);
addSketchPath('M 135 205 L 135 162 L 185 170 L 135 182', '#B8292F', 2.8, 1);
addSketchPath('M 392 282 L 392 88', '#E6DEC8', 4.0, 1);
addSketchPath('M 368 134 L 416 134 L 410 150 L 374 150 Z', '#D6B16A', 2.8, 1);
addSketchPath('M 235 232 L 558 76', '#E6DEC8', 3.6, 1);
addSketchPath('M 255 224 Q 315 248 375 185 Q 445 198 538 88', '#A89B86', 2.4, 1);
addSketchPath('M 392 138 L 265 282 M 392 138 L 515 282', '#8E7D63', 2.0, 1);
[245, 290, 335, 380, 425, 470, 515].forEach(rx => { addSketchPath(`M ${rx} 322 L ${rx - 42} 458`, '#C89B3C', 2.6, 1); });

addSketchPath('M 875 318 L 875 284 A 12 10 0 0 1 899 284 L 899 318', '#E6DEC8', 3.2, 2);
addSketchPath('M 955 318 L 955 286 A 12 10 0 0 1 979 286 L 979 318', '#E6DEC8', 3.2, 2);
addSketchPath('M 1220 318 L 1220 185 L 1365 128 L 1505 185 L 1505 318', '#D6B16A', 3.6, 2);
addSketchPath('M 1205 192 L 1365 128 L 1520 192', '#B8292F', 3.8, 2);
addSketchPath('M 1320 318 L 1320 238 A 42 40 0 0 1 1404 238 L 1404 318', '#B8292F', 3.2, 2);
addSketchPath('M 1055 318 Q 1055 282 1095 282 Q 1135 282 1135 318 M 1115 318 Q 1115 276 1158 276 Q 1198 276 1198 318', '#C89B3C', 2.8, 2);
addSketchPath('M 648 262 Q 765 322 885 292', '#E6DEC8', 3.4, 3);
addSketchPath('M 632 276 Q 795 344 965 294', '#A89B86', 2.6, 3);

const ratRoute = hSvg.append('path').attr('d', 'M 648 262 Q 765 322 885 292 L 1120 296 Q 1240 288 1362 278').attr('fill', 'none').attr('stroke', '#B8292F').attr('stroke-width', 3.8).attr('stroke-dasharray', '10 8');
const rRouteLen = ratRoute.node().getTotalLength();
ratRoute.attr('stroke-dashoffset', rRouteLen);
const ratDots = [0, 1, 2].map(() => hSvg.append('circle').attr('r', 7.5).attr('fill', '#FF3B42').attr('opacity', 0));

hSvg.append('line').attr('x1', 790).attr('y1', 316).attr('x2', 790).attr('y2', 485).attr('stroke', '#8E7D63').attr('stroke-width', 1.8).attr('stroke-dasharray', '4 4');
hSvg.append('text').attr('x', 360).attr('y', 518).attr('text-anchor', 'middle').attr('fill', '#D6B16A').attr('font-family', 'Courier Prime').attr('font-size', '20px').attr('font-weight', '700').text('01 · BODEGAS DE LA GALERA');
hSvg.append('text').attr('x', 790).attr('y', 518).attr('text-anchor', 'middle').attr('fill', '#F2ECE1').attr('font-family', 'Courier Prime').attr('font-size', '20px').attr('font-weight', '700').text('02 · CABOS DE AMARRE');
hSvg.append('text').attr('x', 1320).attr('y', 518).attr('text-anchor', 'middle').attr('fill', '#B8292F').attr('font-family', 'Courier Prime').attr('font-size', '20px').attr('font-weight', '700').text('03 · MUELLES Y GRANEROS');

const cSvg = d3.select('#chart-svg');
cSvg.append('line').attr('x1', 140).attr('y1', 350).attr('x2', 1160).attr('y2', 350).attr('stroke', '#4A433B').attr('stroke-width', 2);
const areaP = cSvg.append('path').attr('d', 'M 200 350 L 200 65 L 650 145 L 1100 215 L 1100 350 Z').attr('fill', 'rgba(184,41,47,0.32)');
const lineP = cSvg.append('path').attr('d', 'M 200 65 L 650 145 L 1100 215').attr('fill', 'none').attr('stroke', '#B8292F').attr('stroke-width', 7);
const lpLen = lineP.node().getTotalLength();
lineP.attr('stroke-dasharray', lpLen).attr('stroke-dashoffset', lpLen);
[['AÑO 1 · 100%', 200, 42, '#F2ECE1'], ['AÑO 3 · PICO', 650, 122, '#C89B3C'], ['AÑO 5 · ~50% BORRADO', 1100, 192, '#B8292F']].forEach(p => {
  cSvg.append('circle').attr('cx', p[1]).attr('cy', p[2] + 23).attr('r', 9).attr('fill', p[3]);
  cSvg.append('text').attr('x', p[1]).attr('y', p[2]).attr('text-anchor', 'middle').attr('fill', p[3]).attr('font-family', 'Courier Prime').attr('font-size', '21px').attr('font-weight', '700').text(p[0]);
});
tl.set('#s1', { opacity: 1 }, 0).set('#vig', { opacity: 0.85 }, 0).from('#cap1', { y: 30, opacity: 0, duration: 0.5 }, 0.3).to('#s1', { opacity: 0, duration: 0.25 }, 7.3);

tl.set('#vig', { opacity: 0.26 }, 7.5).set('#s2', { opacity: 1 }, 7.5)
  .from('#lr1', { x: -30, opacity: 0, duration: 0.4 }, 8.5).fromTo(ink1, { scaleX: 0, transformOrigin: '80px 204px' }, { scaleX: 1, duration: 0.45, ease: 'power2.out' }, 8.85)
  .from('#lr2', { x: -30, opacity: 0, duration: 0.4 }, 9.4).fromTo(ink2, { scaleX: 0, transformOrigin: '80px 314px' }, { scaleX: 1, duration: 0.45, ease: 'power2.out' }, 9.75)
  .from('#lr3', { x: -30, opacity: 0, duration: 0.4 }, 10.3).fromTo(ink3, { scaleX: 0, transformOrigin: '80px 424px' }, { scaleX: 1, duration: 0.45, ease: 'power2.out' }, 10.65)
  .to('#s2', { opacity: 0, duration: 0.25 }, 13.6);

tl.set('#vig', { opacity: 0.85 }, 13.8).set('#s3', { opacity: 1 }, 13.8).from('#s3-t', { scale: 0.94, opacity: 0, duration: 0.45, ease: 'power3.out' }, 14.0).from(ul3, { opacity: 0, duration: 0.4 }, 14.6).to('#s3', { opacity: 0, duration: 0.25 }, 17.3);

tl.set('#s4', { opacity: 1 }, 17.5).fromTo('#img4', { scale: 1.0, x: 0 }, { scale: 1.14, x: -36, duration: 4.7, ease: 'none' }, 17.5).from('#cap4', { y: 28, opacity: 0, duration: 0.4 }, 17.7).to('#s4', { opacity: 0, duration: 0.25 }, 22.0);

tl.set('#s5', { opacity: 1 }, 22.2).fromTo('#zoom-stage', { scale: 1.22 }, { scale: 1.62, duration: 6.3, ease: 'power1.inOut' }, 22.2).from('#forensic-svg', { opacity: 0, duration: 0.45 }, 23.6).from('#cap5', { y: 28, opacity: 0, duration: 0.4 }, 22.5).to('#s5', { opacity: 0, duration: 0.25 }, 28.3);

tl.set('#vig', { opacity: 0.26 }, 28.5).set('#s6', { opacity: 1 }, 28.5).fromTo('#stamp-wrap', { scale: 2.0, opacity: 0 }, { scale: 1.0, opacity: 1, duration: 0.38, ease: 'power4.out' }, 31.0).to('#s6', { opacity: 0, duration: 0.25 }, 33.3);

tl.set('#vig', { opacity: 0.85 }, 33.5).set('#s7', { opacity: 1 }, 33.5);
sketchPaths.forEach((sp, i) => { tl.to(sp.node, { strokeDashoffset: 0, duration: 0.95, ease: 'power2.inOut' }, 33.6 + sp.stage * 0.72 + (i % 5) * 0.06); });
tl.to(ratRoute.node(), { strokeDashoffset: 0, duration: 2.4, ease: 'power1.inOut' }, 36.6);
ratDots.forEach((dot, idx) => {
  const proxy = { t: 0 }; const sTime = 36.6 + idx * 0.55;
  tl.set(dot.node(), { opacity: 1 }, sTime).to(proxy, { t: 1, duration: 2.4, ease: 'power1.inOut', onUpdate: () => { const pt = ratRoute.node().getPointAtLength(proxy.t * rRouteLen); dot.attr('cx', pt.x).attr('cy', pt.y); } }, sTime);
});
tl.to('#s7', { opacity: 0, duration: 0.25 }, 40.6);

tl.set('#s8', { opacity: 1 }, 40.8).to({ v: 0 }, { v: 50, duration: 2.4, ease: 'expo.out', onUpdate: function() { document.getElementById('pct-num').textContent = '-' + Math.round(this.targets()[0].v) + '% DE EUROPA'; } }, 41.2)
  .to(lineP.node(), { strokeDashoffset: 0, duration: 3.0, ease: 'power2.inOut' }, 41.5).from(areaP.node(), { opacity: 0, duration: 1.2 }, 43.0).fromTo('#chart-svg', { scale: 1.0 }, { scale: 1.05, duration: 7.0, ease: 'none' }, 40.8).to('#s8', { opacity: 0, duration: 0.25 }, 47.8);

tl.set('#s9', { opacity: 1 }, 48.0).fromTo('#s9-bg', { scale: 1.0 }, { scale: 1.08, duration: 6.78, ease: 'none' }, 48.0).from('#title-brush', { scaleX: 0, duration: 0.55, ease: 'power4.out' }, 48.3)
  .from('#p1', { y: 18, opacity: 0, duration: 0.35 }, 49.2).from('#p2', { y: 18, opacity: 0, duration: 0.35 }, 50.3).from('#p3', { y: 18, opacity: 0, duration: 0.35 }, 51.4).to('#root', { opacity: 1, duration: 0.05 }, TOTAL_DUR);

fetch('libs/countries-110m.json').then(r => r.json()).then(world => {
  const cam = d3.select('#map-cam'); const rsMap = rough.svg(document.getElementById('map-svg'));
  const proj = d3.geoMercator().center([25.5, 40.5]).scale(2200).translate([960, 520]);
  cam.append('g').selectAll('path').data(topojson.feature(world, world.objects.countries).features).enter().append('path').attr('d', d3.geoPath().projection(proj)).attr('fill', '#C7B89E').attr('fill-opacity', 0.18).attr('stroke', '#8E7D63').attr('stroke-width', 1.4);
  const pts = [[35.38, 45.03], [28.97, 41.01], [23.5, 36.2], [15.55, 38.19]];
  const route = cam.append('path').attr('d', d3.line().x(d => proj(d)[0]).y(d => proj(d)[1]).curve(d3.curveCatmullRom)(pts)).attr('fill', 'none').attr('stroke', '#B8292F').attr('stroke-width', 6.5).attr('stroke-linecap', 'round');
  const rLen = route.node().getTotalLength(); route.attr('stroke-dasharray', rLen).attr('stroke-dashoffset', rLen);
  const cities = [{ id: 'caffa', name: 'CAFFA (1346)', c: [35.38, 45.03], dx: 18, dy: -10 }, { id: 'const', name: 'CONSTANTINOPLA', c: [28.97, 41.01], dx: 18, dy: 24 }, { id: 'messina', name: 'MESINA (OCT 1347)', c: [15.55, 38.19], dx: -235, dy: -22 }];
  const circles = {};
  cities.forEach((ct, idx) => {
    const [x, y] = proj(ct.c);
    cam.append('circle').attr('cx', x).attr('cy', y).attr('r', 8).attr('fill', '#C89B3C');
    cam.append('text').attr('x', x + ct.dx).attr('y', y + ct.dy).attr('fill', '#F2ECE1').attr('font-family', 'Courier Prime').attr('font-size', '20px').attr('font-weight', '700').text(ct.name);
    const rcEl = rsMap.circle(x, y, 56, { stroke: ct.id === 'messina' ? '#B8292F' : '#C89B3C', strokeWidth: 3.5, roughness: 2.0, seed: 50 + idx });
    cam.node().appendChild(rcEl); circles[ct.id] = rcEl;
  });
  const [mx, my] = proj([15.55, 38.19]); const camState = { k: 1 };
  tl.to(route.node(), { strokeDashoffset: 0, duration: 4.2, ease: 'power2.inOut' }, 0.2).from(circles.caffa, { opacity: 0, duration: 0.3 }, 0.3).from(circles.const, { opacity: 0, duration: 0.3 }, 2.1).from(circles.messina, { opacity: 0, duration: 0.3 }, 4.2)
    .to(camState, { k: 1.75, duration: 2.8, ease: 'power2.inOut', onUpdate: () => { cam.attr('transform', `translate(${960 - mx * camState.k},${460 - my * camState.k}) scale(${camState.k})`); } }, 4.4);
});
</script>
</body>
</html>
<body>
<div id="root" data-composition-id="root" data-width="1920" data-height="1080" data-fps="30">
  <div class="scene" id="s1" style="background:#171B1E;">
    <svg id="map-svg" viewBox="0 0 1920 1080" width="1920" height="1080"><g id="map-cam"></g></svg>
    <div class="lower-cap" id="cap1">
      <div class="kicker">OCTUBRE 1347 · RUTA MAR NEGRO → SICILIA</div>
      <div class="serif-lg">12 galeras genovesas atracan en Mesina</div>
    </div>
  </div>

  <div class="scene parchment-light" id="s2">
    <div class="slam-center">
      <div class="ledger-sheet paper-lines">
        <div style="font-family:'Courier Prime',monospace; font-size:20px; font-weight:700; letter-spacing:2.5px; color:#8B2024; margin-bottom:18px;">REGISTRO DE ADUANA · PUERTO DE MESINA · CARGA DECLARADA</div>
        <div class="ledger-row" id="lr1"><span class="ledger-item">I. Especias de Oriente</span><span class="ledger-meta">PIMIENTA · CANELA · CLAVO</span></div>
        <div class="ledger-row" id="lr2"><span class="ledger-item">II. Pieles del Mar Negro</span><span class="ledger-meta">PELETERÍA FINA · CAFFA</span></div>
        <div class="ledger-row" id="lr3"><span class="ledger-item">III. Seda Cruda</span><span class="ledger-meta">RUTA DE CONSTANTINOPLA</span></div>
        <svg id="ledger-ink" viewBox="0 0 1260 480" style="position:absolute; inset:0; width:1260px; height:480px; pointer-events:none;"></svg>
      </div>
    </div>
  </div>

  <div class="scene parchment-dark" id="s3">
    <div class="slam-center">
      <div class="kicker" style="color:#E5B95C;">INSPECCIÓN DE CUBIERTA · PUERTO DE MESINA</div>
      <div class="serif-xl" id="s3-t" style="max-width:1400px;">UNA ESCENA QUE DESAFÍA TODA LÓGICA</div>
      <svg id="ul-s3" viewBox="0 0 980 24" width="980" height="24"></svg>
    </div>
  </div>

  <div class="scene" id="s4">
    <img class="full-img" id="img4" src="assets/intro_img_1.jpg">
    <div class="scrim-bottom"></div>
    <div class="lower-cap" id="cap4">
      <div class="kicker">CRÓNICA DE ABORDAJE · CUBIERTA DE GALERAS</div>
      <div class="serif-lg">La mayoría de los marineros yacía muerta sobre cubierta</div>
    </div>
  </div>

  <div class="scene" id="s5">
    <div id="zoom-stage" style="position:absolute; inset:0; width:1920px; height:1080px; transform-origin: 24% 34%; will-change: transform;">
      <img class="full-img" src="assets/intro_img_1.jpg">
      <svg id="forensic-svg" viewBox="0 0 1920 1080" style="position:absolute; inset:0; width:1920px; height:1080px; z-index:20;"></svg>
    </div>
    <div class="scrim-bottom"></div>
    <div class="lower-cap" id="cap5">
      <div class="kicker">SÍNTOMAS CLÍNICOS · CUELLO Y AXILAS</div>
      <div class="serif-lg">Fiebres ardientes y bultos negros del tamaño de un huevo</div>
    </div>
  </div>

  <div class="scene parchment-light" id="s6">
    <div class="slam-center">
      <div style="font-family:'Courier Prime',monospace; font-size:21px; font-weight:700; letter-spacing:2.5px; color:#574E40;">DECRETO DE CAPITANÍA · OCTUBRE 1347</div>
      <div class="serif-xl" style="font-size:74px; color:#1C1915; max-width:1380px;">ORDEN DE EXPULSIÓN INMEDIATA DE LAS 12 GALERAS</div>
      <div style="position:relative; width:880px; height:140px; margin-top:10px;" id="stamp-wrap">
        <svg id="ink-stamp-svg" viewBox="0 0 880 140" width="880" height="140"></svg>
        <div style="position:absolute; inset:0; display:flex; align-items:center; justify-content:center; font-family:'Courier Prime',monospace; font-size:40px; font-weight:700; letter-spacing:3.5px; color:#9E1C20; transform:rotate(-3deg);">PERO YA ERA DEMASIADO TARDE</div>
      </div>
    </div>
  </div>

  <div class="scene parchment-dark" id="s7">
    <div class="slam-center" style="justify-content:flex-start; padding-top:110px; gap:14px;">
      <div class="kicker">DESEMBARCO EN CUESTIÓN DE DÍAS · YERSINIA PESTIS</div>
      <div class="serif-lg" style="font-size:52px;">De las bodegas a los muelles de Mesina</div>
      <svg id="harbor-svg" viewBox="0 0 1600 580" width="1600" height="580" style="margin-top:8px;"></svg>
    </div>
  </div>

  <div class="scene parchment-dark" id="s8">
    <div class="slam-center" style="justify-content:flex-start; padding-top:125px;">
      <div class="kicker">IMPACTO DEMOGRÁFICO · EN MENOS DE 5 AÑOS</div>
      <div style="font-family:'Libre Baskerville',serif; font-size:112px; font-weight:700; color:#B8292F; line-height:1;" id="pct-num">0% DE EUROPA</div>
      <svg id="chart-svg" viewBox="0 0 1300 420" width="1300" height="420" style="margin-top:16px;"></svg>
    </div>
  </div>

  <div class="scene" id="s9" style="background:#110E0B;">
    <img id="s9-bg" src="assets/intro_img_2.jpg" style="position:absolute; inset:0; width:100%; height:100%; object-fit:cover; opacity:0.24; filter:sepia(0.45) contrast(1.25) brightness(0.65);">
    <div class="slam-center">
      <div class="kicker">EUROPA · 1347 – 1353 · REDIBUJANDO EL MUNDO OCCIDENTAL</div>
      <div style="position:relative; padding:12px 46px;">
        <div id="title-brush" style="position:absolute; inset:0; background:#9E1C20; opacity:0.88; transform-origin:left center; z-index:1;"></div>
        <div class="serif-xl" style="position:relative; z-index:2; font-size:112px; letter-spacing:2px;">LA PESTE NEGRA</div>
      </div>
      <div class="pillar-strip">
        <span id="p1" style="color:#F2ECE1;">ECONOMÍA</span>
        <span class="pillar-div"></span>
        <span id="p2" style="color:#F2ECE1;">MEDICINA</span>
        <span class="pillar-div"></span>
        <span id="p3" style="color:#E5B95C;">PODER OCCIDENTAL</span>
      </div>
    </div>
  </div>
  <div class="vignette" id="vig"></div>
</div>
<script>
const TOTAL_DUR = 54.78;
window.__timelines = window.__timelines || {};
const tl = gsap.timeline({ paused: true });
window.__timelines["root"] = tl;

const lInk = document.getElementById('ledger-ink');
const rL = rough.svg(lInk);
const ink1 = rL.line(80, 204, 650, 204, { stroke: '#9E1C20', strokeWidth: 4, roughness: 2.0, seed: 11 });
const ink2 = rL.line(80, 314, 690, 314, { stroke: '#9E1C20', strokeWidth: 4, roughness: 2.0, seed: 12 });
const ink3 = rL.line(80, 424, 480, 424, { stroke: '#9E1C20', strokeWidth: 4, roughness: 2.0, seed: 13 });
lInk.appendChild(ink1); lInk.appendChild(ink2); lInk.appendChild(ink3);

const ul3 = rough.svg(document.getElementById('ul-s3')).line(10, 12, 970, 12, { stroke: '#B8292F', strokeWidth: 5.5, roughness: 2.0, seed: 15 });
document.getElementById('ul-s3').appendChild(ul3);

const stSvg = document.getElementById('ink-stamp-svg');
const rSt = rough.svg(stSvg);
stSvg.appendChild(rSt.rectangle(24, 16, 832, 108, { stroke: '#9E1C20', strokeWidth: 5, roughness: 2.6, seed: 61 }));
stSvg.appendChild(rSt.rectangle(34, 24, 812, 92, { stroke: '#9E1C20', strokeWidth: 2, roughness: 2.4, seed: 62 }));

const fSvg = d3.select('#forensic-svg');
const bubonCirc = rough.svg(document.getElementById('forensic-svg')).circle(445, 360, 118, { stroke: '#B8292F', strokeWidth: 4.5, roughness: 2.1, seed: 21 });
document.getElementById('forensic-svg').appendChild(bubonCirc);
fSvg.append('line').attr('x1', 504).attr('y1', 360).attr('x2', 710).attr('y2', 310).attr('stroke', '#E5B95C').attr('stroke-width', 3.5).attr('stroke-dasharray', '10 6');
fSvg.append('rect').attr('x', 718).attr('y', 284).attr('width', 440).attr('height', 42).attr('rx', 4).attr('fill', 'rgba(14,12,10,0.86)');
fSvg.append('text').attr('x', 734).attr('y', 312).attr('fill', '#E5B95C').attr('font-family', 'Courier Prime').attr('font-size', '20px').attr('font-weight', '700').text('BUBONES LINFÁTICOS (AXILA)');

const hSvg = d3.select('#harbor-svg');
const sketchPaths = [];
function addSketchPath(d, stroke, sw, stage) {
  const p = hSvg.append('path').attr('d', d).attr('fill', 'none').attr('stroke', stroke).attr('stroke-width', sw).attr('stroke-linecap', 'round').attr('stroke-linejoin', 'round');
  const len = p.node().getTotalLength();
  p.attr('stroke-dasharray', len).attr('stroke-dashoffset', len);
  sketchPaths.push({ node: p.node(), stage });
  return p;
}

addSketchPath('M 60 432 Q 150 420 240 432 T 420 432 T 600 432 T 780 432 T 860 432', '#6E6456', 2.8, 0);
addSketchPath('M 90 452 Q 190 442 290 452 T 490 452 T 690 452 T 850 452', '#524A3F', 2.2, 0);
addSketchPath('M 845 432 L 845 318 L 1510 318 L 1510 432', '#A89B86', 3.4, 0);
addSketchPath('M 910 432 L 910 375 A 55 52 0 0 1 1020 375 L 1020 432', '#8E7D63', 3.0, 0);
addSketchPath('M 1090 432 L 1090 375 A 55 52 0 0 1 1200 375 L 1200 432', '#8E7D63', 3.0, 0);
addSketchPath('M 845 344 L 1510 344', '#6E6456', 1.8, 0);

addSketchPath('M 115 235 L 225 245 L 235 282 L 555 282 L 665 242 C 630 335 585 398 525 432 L 195 432 C 155 392 128 320 115 235 Z', '#D6B16A', 3.8, 1);
addSketchPath('M 128 298 Q 390 318 632 288', '#B8934C', 2.4, 1);
addSketchPath('M 142 336 Q 390 356 602 328', '#B8934C', 2.2, 1);
addSketchPath('M 115 235 L 115 205 L 215 215 L 215 245', '#D6B16A', 3.0, 1);
addSketchPath('M 135 205 L 135 162 L 185 170 L 135 182', '#B8292F', 2.8, 1);
addSketchPath('M 392 282 L 392 88', '#E6DEC8', 4.0, 1);
addSketchPath('M 368 134 L 416 134 L 410 150 L 374 150 Z', '#D6B16A', 2.8, 1);
addSketchPath('M 235 232 L 558 76', '#E6DEC8', 3.6, 1);
addSketchPath('M 255 224 Q 315 248 375 185 Q 445 198 538 88', '#A89B86', 2.4, 1);
addSketchPath('M 392 138 L 265 282 M 392 138 L 515 282', '#8E7D63', 2.0, 1);
[245, 290, 335, 380, 425, 470, 515].forEach(rx => { addSketchPath(`M ${rx} 322 L ${rx - 42} 458`, '#C89B3C', 2.6, 1); });

addSketchPath('M 875 318 L 875 284 A 12 10 0 0 1 899 284 L 899 318', '#E6DEC8', 3.2, 2);
addSketchPath('M 955 318 L 955 286 A 12 10 0 0 1 979 286 L 979 318', '#E6DEC8', 3.2, 2);
addSketchPath('M 1220 318 L 1220 185 L 1365 128 L 1505 185 L 1505 318', '#D6B16A', 3.6, 2);
addSketchPath('M 1205 192 L 1365 128 L 1520 192', '#B8292F', 3.8, 2);
addSketchPath('M 1320 318 L 1320 238 A 42 40 0 0 1 1404 238 L 1404 318', '#B8292F', 3.2, 2);
addSketchPath('M 1055 318 Q 1055 282 1095 282 Q 1135 282 1135 318 M 1115 318 Q 1115 276 1158 276 Q 1198 276 1198 318', '#C89B3C', 2.8, 2);
addSketchPath('M 648 262 Q 765 322 885 292', '#E6DEC8', 3.4, 3);
addSketchPath('M 632 276 Q 795 344 965 294', '#A89B86', 2.6, 3);

const ratRoute = hSvg.append('path').attr('d', 'M 648 262 Q 765 322 885 292 L 1120 296 Q 1240 288 1362 278').attr('fill', 'none').attr('stroke', '#B8292F').attr('stroke-width', 3.8).attr('stroke-dasharray', '10 8');
const rRouteLen = ratRoute.node().getTotalLength();
ratRoute.attr('stroke-dashoffset', rRouteLen);
const ratDots = [0, 1, 2].map(() => hSvg.append('circle').attr('r', 7.5).attr('fill', '#FF3B42').attr('opacity', 0));

hSvg.append('line').attr('x1', 790).attr('y1', 316).attr('x2', 790).attr('y2', 485).attr('stroke', '#8E7D63').attr('stroke-width', 1.8).attr('stroke-dasharray', '4 4');
hSvg.append('text').attr('x', 360).attr('y', 518).attr('text-anchor', 'middle').attr('fill', '#D6B16A').attr('font-family', 'Courier Prime').attr('font-size', '20px').attr('font-weight', '700').text('01 · BODEGAS DE LA GALERA');
hSvg.append('text').attr('x', 790).attr('y', 518).attr('text-anchor', 'middle').attr('fill', '#F2ECE1').attr('font-family', 'Courier Prime').attr('font-size', '20px').attr('font-weight', '700').text('02 · CABOS DE AMARRE');
hSvg.append('text').attr('x', 1320).attr('y', 518).attr('text-anchor', 'middle').attr('fill', '#B8292F').attr('font-family', 'Courier Prime').attr('font-size', '20px').attr('font-weight', '700').text('03 · MUELLES Y GRANEROS');

const cSvg = d3.select('#chart-svg');
cSvg.append('line').attr('x1', 140).attr('y1', 350).attr('x2', 1160).attr('y2', 350).attr('stroke', '#4A433B').attr('stroke-width', 2);
const areaP = cSvg.append('path').attr('d', 'M 200 350 L 200 65 L 650 145 L 1100 215 L 1100 350 Z').attr('fill', 'rgba(184,41,47,0.32)');
const lineP = cSvg.append('path').attr('d', 'M 200 65 L 650 145 L 1100 215').attr('fill', 'none').attr('stroke', '#B8292F').attr('stroke-width', 7);
const lpLen = lineP.node().getTotalLength();
lineP.attr('stroke-dasharray', lpLen).attr('stroke-dashoffset', lpLen);
[['AÑO 1 · 100%', 200, 42, '#F2ECE1'], ['AÑO 3 · PICO', 650, 122, '#C89B3C'], ['AÑO 5 · ~50% BORRADO', 1100, 192, '#B8292F']].forEach(p => {
  cSvg.append('circle').attr('cx', p[1]).attr('cy', p[2] + 23).attr('r', 9).attr('fill', p[3]);
  cSvg.append('text').attr('x', p[1]).attr('y', p[2]).attr('text-anchor', 'middle').attr('fill', p[3]).attr('font-family', 'Courier Prime').attr('font-size', '21px').attr('font-weight', '700').text(p[0]);
});
tl.set('#s1', { opacity: 1 }, 0).set('#vig', { opacity: 0.85 }, 0).from('#cap1', { y: 30, opacity: 0, duration: 0.5 }, 0.3).to('#s1', { opacity: 0, duration: 0.25 }, 7.3);

tl.set('#vig', { opacity: 0.26 }, 7.5).set('#s2', { opacity: 1 }, 7.5)
  .from('#lr1', { x: -30, opacity: 0, duration: 0.4 }, 8.5).fromTo(ink1, { scaleX: 0, transformOrigin: '80px 204px' }, { scaleX: 1, duration: 0.45, ease: 'power2.out' }, 8.85)
  .from('#lr2', { x: -30, opacity: 0, duration: 0.4 }, 9.4).fromTo(ink2, { scaleX: 0, transformOrigin: '80px 314px' }, { scaleX: 1, duration: 0.45, ease: 'power2.out' }, 9.75)
  .from('#lr3', { x: -30, opacity: 0, duration: 0.4 }, 10.3).fromTo(ink3, { scaleX: 0, transformOrigin: '80px 424px' }, { scaleX: 1, duration: 0.45, ease: 'power2.out' }, 10.65)
  .to('#s2', { opacity: 0, duration: 0.25 }, 13.6);

tl.set('#vig', { opacity: 0.85 }, 13.8).set('#s3', { opacity: 1 }, 13.8).from('#s3-t', { scale: 0.94, opacity: 0, duration: 0.45, ease: 'power3.out' }, 14.0).from(ul3, { opacity: 0, duration: 0.4 }, 14.6).to('#s3', { opacity: 0, duration: 0.25 }, 17.3);

tl.set('#s4', { opacity: 1 }, 17.5).fromTo('#img4', { scale: 1.0, x: 0 }, { scale: 1.14, x: -36, duration: 4.7, ease: 'none' }, 17.5).from('#cap4', { y: 28, opacity: 0, duration: 0.4 }, 17.7).to('#s4', { opacity: 0, duration: 0.25 }, 22.0);

tl.set('#s5', { opacity: 1 }, 22.2).fromTo('#zoom-stage', { scale: 1.22 }, { scale: 1.62, duration: 6.3, ease: 'power1.inOut' }, 22.2).from('#forensic-svg', { opacity: 0, duration: 0.45 }, 23.6).from('#cap5', { y: 28, opacity: 0, duration: 0.4 }, 22.5).to('#s5', { opacity: 0, duration: 0.25 }, 28.3);

tl.set('#vig', { opacity: 0.26 }, 28.5).set('#s6', { opacity: 1 }, 28.5).fromTo('#stamp-wrap', { scale: 2.0, opacity: 0 }, { scale: 1.0, opacity: 1, duration: 0.38, ease: 'power4.out' }, 31.0).to('#s6', { opacity: 0, duration: 0.25 }, 33.3);

tl.set('#vig', { opacity: 0.85 }, 33.5).set('#s7', { opacity: 1 }, 33.5);
sketchPaths.forEach((sp, i) => { tl.to(sp.node, { strokeDashoffset: 0, duration: 0.95, ease: 'power2.inOut' }, 33.6 + sp.stage * 0.72 + (i % 5) * 0.06); });
tl.to(ratRoute.node(), { strokeDashoffset: 0, duration: 2.4, ease: 'power1.inOut' }, 36.6);
ratDots.forEach((dot, idx) => {
  const proxy = { t: 0 }; const sTime = 36.6 + idx * 0.55;
  tl.set(dot.node(), { opacity: 1 }, sTime).to(proxy, { t: 1, duration: 2.4, ease: 'power1.inOut', onUpdate: () => { const pt = ratRoute.node().getPointAtLength(proxy.t * rRouteLen); dot.attr('cx', pt.x).attr('cy', pt.y); } }, sTime);
});
tl.to('#s7', { opacity: 0, duration: 0.25 }, 40.6);

tl.set('#s8', { opacity: 1 }, 40.8).to({ v: 0 }, { v: 50, duration: 2.4, ease: 'expo.out', onUpdate: function() { document.getElementById('pct-num').textContent = '-' + Math.round(this.targets()[0].v) + '% DE EUROPA'; } }, 41.2)
  .to(lineP.node(), { strokeDashoffset: 0, duration: 3.0, ease: 'power2.inOut' }, 41.5).from(areaP.node(), { opacity: 0, duration: 1.2 }, 43.0).fromTo('#chart-svg', { scale: 1.0 }, { scale: 1.05, duration: 7.0, ease: 'none' }, 40.8).to('#s8', { opacity: 0, duration: 0.25 }, 47.8);

tl.set('#s9', { opacity: 1 }, 48.0).fromTo('#s9-bg', { scale: 1.0 }, { scale: 1.08, duration: 6.78, ease: 'none' }, 48.0).from('#title-brush', { scaleX: 0, duration: 0.55, ease: 'power4.out' }, 48.3)
  .from('#p1', { y: 18, opacity: 0, duration: 0.35 }, 49.2).from('#p2', { y: 18, opacity: 0, duration: 0.35 }, 50.3).from('#p3', { y: 18, opacity: 0, duration: 0.35 }, 51.4).to('#root', { opacity: 1, duration: 0.05 }, TOTAL_DUR);

fetch('libs/countries-110m.json').then(r => r.json()).then(world => {
  const cam = d3.select('#map-cam'); const rsMap = rough.svg(document.getElementById('map-svg'));
  const proj = d3.geoMercator().center([25.5, 40.5]).scale(2200).translate([960, 520]);
  cam.append('g').selectAll('path').data(topojson.feature(world, world.objects.countries).features).enter().append('path').attr('d', d3.geoPath().projection(proj)).attr('fill', '#C7B89E').attr('fill-opacity', 0.18).attr('stroke', '#8E7D63').attr('stroke-width', 1.4);
  const pts = [[35.38, 45.03], [28.97, 41.01], [23.5, 36.2], [15.55, 38.19]];
  const route = cam.append('path').attr('d', d3.line().x(d => proj(d)[0]).y(d => proj(d)[1]).curve(d3.curveCatmullRom)(pts)).attr('fill', 'none').attr('stroke', '#B8292F').attr('stroke-width', 6.5).attr('stroke-linecap', 'round');
  const rLen = route.node().getTotalLength(); route.attr('stroke-dasharray', rLen).attr('stroke-dashoffset', rLen);
  const cities = [{ id: 'caffa', name: 'CAFFA (1346)', c: [35.38, 45.03], dx: 18, dy: -10 }, { id: 'const', name: 'CONSTANTINOPLA', c: [28.97, 41.01], dx: 18, dy: 24 }, { id: 'messina', name: 'MESINA (OCT 1347)', c: [15.55, 38.19], dx: -235, dy: -22 }];
  const circles = {};
  cities.forEach((ct, idx) => {
    const [x, y] = proj(ct.c);
    cam.append('circle').attr('cx', x).attr('cy', y).attr('r', 8).attr('fill', '#C89B3C');
    cam.append('text').attr('x', x + ct.dx).attr('y', y + ct.dy).attr('fill', '#F2ECE1').attr('font-family', 'Courier Prime').attr('font-size', '20px').attr('font-weight', '700').text(ct.name);
    const rcEl = rsMap.circle(x, y, 56, { stroke: ct.id === 'messina' ? '#B8292F' : '#C89B3C', strokeWidth: 3.5, roughness: 2.0, seed: 50 + idx });
    cam.node().appendChild(rcEl); circles[ct.id] = rcEl;
  });
  const [mx, my] = proj([15.55, 38.19]); const camState = { k: 1 };
  tl.to(route.node(), { strokeDashoffset: 0, duration: 4.2, ease: 'power2.inOut' }, 0.2).from(circles.caffa, { opacity: 0, duration: 0.3 }, 0.3).from(circles.const, { opacity: 0, duration: 0.3 }, 2.1).from(circles.messina, { opacity: 0, duration: 0.3 }, 4.2)
    .to(camState, { k: 1.75, duration: 2.8, ease: 'power2.inOut', onUpdate: () => { cam.attr('transform', `translate(${960 - mx * camState.k},${460 - my * camState.k}) scale(${camState.k})`); } }, 4.4);
});
</script>
</body>
</html>

```

### `actos/piloto_a2/index.html`
```html
<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<title>Piloto 45s - Acto 2 Calidad Cine</title>
<link href="https://fonts.googleapis.com/css2?family=Courier+Prime:ital,wght@0,400;0,700;1,400&family=Libre+Baskerville:ital,wght@0,400;0,700;1,400&display=swap" rel="stylesheet">
<script src="https://cdn.jsdelivr.net/npm/gsap@3.12.5/dist/gsap.min.js"></script>
<script src="libs/d3.min.js"></script>
<script src="libs/topojson-client.min.js"></script>
<script src="libs/rough.js"></script>
<script src="libs/world-data.js"></script>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body, #root { width: 1920px; height: 1080px; overflow: hidden; background: #0C0A08; color: #F2ECE1; font-family: 'Libre Baskerville', serif; position: relative; }
  .scene { position: absolute; inset: 0; opacity: 0; overflow: hidden; will-change: transform, opacity; }

  /* Fondos con contraste garantizado (sin sobreescribir background-image) */
  .bg-obsidian { background: radial-gradient(circle at 50% 42%, #1C1814 0%, #090806 100%); }
  .bg-parchment { background-color: #EFE6D2; background-image: radial-gradient(circle at 50% 45%, #F5EFE0 0%, #D9CCA9 100%); color: #1A1612; }
  .paper-grain { position: absolute; inset: 0; pointer-events: none; opacity: 0.14; background-image: repeating-linear-gradient(to bottom, transparent 0px, transparent 54px, rgba(40,32,22,0.22) 55px, rgba(40,32,22,0.22) 56px); }

  /* Post-procesado 35mm global */
  .vignette { position: absolute; inset: 0; pointer-events: none; z-index: 80; opacity: 0.85; background: radial-gradient(circle at center, transparent 48%, rgba(5,4,3,0.92) 100%); }
  .grain { position: absolute; inset: 0; pointer-events: none; z-index: 90; opacity: 0.06; background-image: url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E"); }

  /* Escenario 3D para Mapas y Mesa de Luz */
  .stage-3d { position: absolute; inset: 0; perspective: 1350px; perspective-origin: 50% 48%; overflow: hidden; }
  .plane-3d { position: absolute; inset: -160px; width: 2240px; height: 1400px; transform-style: preserve-3d; will-change: transform; }

  /* Recurso 02: Mesa de Luz 3D */
  .desk-bg { background: radial-gradient(circle at 50% 44%, #251F19 0%, #0D0A08 78%); }
  .desk-spot { position: absolute; inset: 0; pointer-events: none; z-index: 20; background: radial-gradient(ellipse at 50% 46%, rgba(255,224,168,0.16) 0%, rgba(12,9,7,0.82) 72%); }
  .doc-card { position: absolute; background: #EAE0CA; padding: 18px; box-shadow: 0 38px 75px rgba(0,0,0,0.85), 0 8px 20px rgba(0,0,0,0.6); border: 1px solid rgba(160,138,100,0.45); transform-style: preserve-3d; }
  .doc-card img { display: block; width: 100%; height: 100%; object-fit: cover; filter: sepia(0.32) contrast(1.12); }

  /* Recurso 03: Lente Microscopica */
  .scope-mask { position: absolute; inset: 0; pointer-events: none; z-index: 15; background: radial-gradient(circle at 50% 50%, transparent 36%, rgba(120,40,35,0.14) 38.5%, rgba(8,7,6,0.96) 41.5%, #050403 100%); }
  .scope-ring { position: absolute; left: 50%; top: 50%; width: 830px; height: 830px; transform: translate(-50%,-50%); border-radius: 50%; border: 2px solid rgba(229,185,92,0.34); box-shadow: inset 0 0 60px rgba(0,0,0,0.85), 0 0 0 14px rgba(18,15,12,0.9); pointer-events: none; z-index: 16; }

  /* Tipografia pura */
  .pure-center { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; padding: 90px; }
  .pure-title { font-size: 92px; font-weight: 700; letter-spacing: 3px; line-height: 1.12; }
  .pure-mega { font-size: 210px; font-weight: 700; color: #B8292F; line-height: 0.95; letter-spacing: -2px; }
  .pure-mono { font-family: 'Courier Prime', monospace; font-size: 26px; letter-spacing: 6px; color: #E5B95C; text-transform: uppercase; margin-top: 18px; }

  /* Pantalla Dividida Visual (sin bloques PowerPoint) */
  .split-vis { position: absolute; inset: 0; display: flex; }
  .split-half { width: 50%; height: 100%; position: relative; overflow: hidden; }
  .split-hair { width: 2px; height: 100%; background: #C89B3C; z-index: 10; transform-origin: top center; }
</style>
</head>
<body>
<div id="root" data-composition-id="root" data-width="1920" data-height="1080" data-fps="30" data-duration="45.0">
  <!-- 1. MAPA 3D PERSPECTIVA (0.0 - 6.5s) SIN TITULO -->
  <div class="scene" id="c1"><div class="stage-3d" style="background:#080C10;"><div class="plane-3d" id="map1-plane"><svg id="map1-svg" viewBox="0 0 2240 1400" width="2240" height="1400"></svg></div></div></div>

  <!-- 2. TIPOGRAFIA PURA RAPIDA (6.5 - 9.2s) -->
  <div class="scene bg-obsidian" id="c2"><div class="pure-center"><div class="pure-title" id="c2-txt">EL PEOR ERROR</div></div></div>

  <!-- 3. RECURSO 02: MESA DE LUZ 3D Y ARCHIVOS (9.2 - 14.8s) SIN TITULO -->
  <div class="scene desk-bg" id="c3">
    <div class="stage-3d">
      <div class="plane-3d" id="desk-plane">
        <div class="doc-card" id="doc1" style="left:410px;top:240px;width:760px;height:560px;transform:rotate(-6deg);"><img src="assets/a2_decameron.jpg"></div>
        <div class="doc-card" id="doc2" style="left:1040px;top:330px;width:720px;height:620px;transform:rotate(5deg);"><img src="assets/a2_mourn.jpg" style="object-position:center 22%;"></div>
        <svg id="desk-ink" viewBox="0 0 2240 1400" style="position:absolute;inset:0;width:2240px;height:1400px;pointer-events:none;"></svg>
      </div>
    </div>
    <div class="desk-spot"></div>
  </div>

  <!-- 4. SELLO PERGAMINO REAL 100% LEGIBLE (14.8 - 17.2s) -->
  <div class="scene bg-parchment" id="c4">
    <div class="paper-grain"></div>
    <div class="pure-center">
      <div id="stamp-box" style="position:relative;width:820px;height:170px;">
        <svg id="stamp-svg" viewBox="0 0 820 170" width="820" height="170"></svg>
        <div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-family:'Courier Prime',monospace;font-size:52px;font-weight:700;letter-spacing:6px;color:#8F181C;transform:rotate(-2.5deg);">NOVIEMBRE 1347</div>
      </div>
    </div>
  </div>

  <!-- 5. RECURSO 03: LENTE MICROSCOPICA ORGANICA (17.2 - 23.5s) SIN TITULO -->
  <div class="scene" id="c5" style="background:#050403;">
    <canvas id="scope-canvas" width="1920" height="1080" style="position:absolute;inset:0;"></canvas>
    <div class="scope-mask"></div>
    <div class="scope-ring" id="scope-ring"></div>
  </div>

  <!-- 6. PANTALLA DIVIDIDA VISUAL PURA (23.5 - 26.5s) -->
  <div class="scene" id="c6">
    <div class="split-vis">
      <div class="split-half" style="background:#0E0C0A;"><img id="c6-img" src="assets/a2_despair.jpg" style="width:112%;height:112%;margin:-6%;object-fit:cover;filter:sepia(0.35) contrast(1.18) brightness(0.8);"></div>
      <div class="split-hair" id="c6-hair"></div>
      <div class="split-half bg-parchment"><div class="paper-grain"></div><div class="pure-center"><div class="pure-mega" id="c6-num">60%</div><div class="pure-mono" style="color:#1A1612;letter-spacing:5px;">EN CINCO DÍAS</div></div></div>
    </div>
  </div>

  <!-- 7. RECURSO 08: CRONOLOGIA HORIZONTAL 1347-1353 (26.5 - 32.8s) SIN TITULO -->
  <div class="scene bg-obsidian" id="c7"><svg id="tl-svg" viewBox="0 0 1920 1080" width="1920" height="1080"></svg></div>

  <!-- 8. CONTADOR BRUTALISTA PURO (32.8 - 35.5s) -->
  <div class="scene bg-obsidian" id="c8"><div class="pure-center"><div class="pure-mega"><span id="c8-val">0</span></div><div class="pure-mono">POR JORNADA · PARÍS</div></div></div>

  <!-- 9. MAPA 3D NOCTURNO — RODANO A LONDRES (35.5 - 41.5s) SIN TITULO -->
  <div class="scene" id="c9"><div class="stage-3d" style="background:#070B0F;"><div class="plane-3d" id="map2-plane"><svg id="map2-svg" viewBox="0 0 2240 1400" width="2240" height="1400"></svg></div></div></div>

  <!-- 10. CIERRE EDITORIAL LIMPIO (41.5 - 45.0s) -->
  <div class="scene" id="c10" style="background:#0A0807;">
    <img id="c10-img" src="assets/a2_europe_old.jpg" style="position:absolute;inset:-6%;width:112%;height:112%;object-fit:cover;opacity:0.34;filter:sepia(0.45) contrast(1.2);">
    <div class="pure-center"><div class="pure-title" id="c10-txt" style="letter-spacing:8px;">LA TORMENTA</div></div>
  </div>

  <div class="vignette" id="vig"></div>
  <div class="grain"></div>
</div>
<script src="pilot.js"></script>
</body>
</html>

```

### `actos/test_v3/index.html`
```html
<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<title>Test 15s Fast - Mapa 3D 50m sin fronteras + Texto sin vibracion</title>
<link href="https://fonts.googleapis.com/css2?family=Courier+Prime:wght@700&family=Libre+Baskerville:wght@700&display=swap" rel="stylesheet">
<script src="https://cdn.jsdelivr.net/npm/gsap@3.12.5/dist/gsap.min.js"></script>
<script src="libs/d3.min.js"></script>
<script src="libs/topojson-client.min.js"></script>
<script src="libs/world-data-50m.js"></script>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body, #root { width: 1920px; height: 1080px; overflow: hidden; background: #070B0F; color: #F2ECE1; font-family: 'Libre Baskerville', serif; position: relative; }
  .scene { position: absolute; inset: 0; opacity: 0; overflow: hidden; will-change: transform, opacity; }
  .stage-3d { position: absolute; inset: 0; perspective: 1450px; perspective-origin: 50% 48%; overflow: hidden; background: #070B0F; }
  /* Plano 2800x1900: suficiente para cero bordes negros y la mitad de peso en CPU */
  .plane-3d { position: absolute; left: -440px; top: -410px; width: 2800px; height: 1900px; transform-style: preserve-3d; will-change: transform; }
  .map-layer { position: absolute; inset: 0; width: 2800px; height: 1900px; }
  .bg-obsidian { background: radial-gradient(circle at 50% 44%, #1B1713 0%, #080706 100%); }
  .pure-center { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; text-align: center; padding: 120px; }
  .pure-title { font-size: 88px; font-weight: 700; letter-spacing: 3px; line-height: 1.14; max-width: 1460px; will-change: transform, opacity; }
  .desk-plane { position: absolute; left: -320px; top: -220px; width: 2560px; height: 1520px; transform-style: preserve-3d; will-change: transform; }
  .plate-folio { position: absolute; left: 560px; top: 240px; width: 1440px; height: 980px; background: #1B1610; padding: 12px; border: 1px solid rgba(200,155,60,0.38); box-shadow: 0 50px 110px rgba(0,0,0,0.95); }
  .plate-folio img { width: 100%; height: 100%; object-fit: cover; filter: sepia(0.22) contrast(1.12) brightness(0.9); }
  .desk-spot { position: absolute; inset: 0; pointer-events: none; z-index: 20; background: radial-gradient(ellipse at 50% 48%, rgba(255,218,160,0.14) 0%, rgba(7,6,5,0.88) 72%); }
  .vignette { position: absolute; inset: 0; pointer-events: none; z-index: 80; background: radial-gradient(circle at center, transparent 48%, rgba(4,4,3,0.92) 100%); }
</style>
</head>
<body>
<div id="root" data-composition-id="root" data-width="1920" data-height="1080" data-fps="30" data-duration="15.0">
  <div class="scene" id="s1">
    <div class="stage-3d">
      <div class="plane-3d" id="m-plane">
        <canvas class="map-layer" id="m-canvas" width="2800" height="1900"></canvas>
        <svg class="map-layer" id="m-svg" viewBox="0 0 2800 1900" width="2800" height="1900"></svg>
      </div>
    </div>
  </div>
  <div class="scene bg-obsidian" id="s2"><div class="pure-center"><div class="pure-title" id="t2">EL PEOR ERROR ESTRATÉGICO</div></div></div>
  <div class="scene bg-obsidian" id="s3"><div class="stage-3d"><div class="desk-plane" id="d-plane"><div class="plate-folio"><img src="assets/01_galeras_mesina.jpg"></div></div><div class="desk-spot"></div></div></div>
  <div class="vignette"></div>
</div>
<script>
window.__timelines = window.__timelines || {};
const tl = gsap.timeline({ paused: true });
window.__timelines["root"] = tl;

// CORTE 1 (0.0 - 9.4s): MAPA 3D 50M RASTERIZADO UNA SOLA VEZ EN CANVAS
tl.set('#s1', { opacity: 1 }, 0);
tl.to('#s1', { opacity: 0, duration: 0.18 }, 9.22);

const W = 2800, H = 1900;
const proj = d3.geoMercator().center([13.2, 40.8]).scale(3200).translate([W / 2, H / 2]);
const mergedLand = topojson.merge(window.WORLD_TOPO_50M, window.WORLD_TOPO_50M.objects.countries.geometries);

const ctx = document.getElementById('m-canvas').getContext('2d');
const pathCtx = d3.geoPath(proj, ctx);

// Fondo oceanico radial
const oc = ctx.createRadialGradient(W/2, H/2, 80, W/2, H/2, W*0.58);
oc.addColorStop(0, '#172532');
oc.addColorStop(1, '#060A0E');
ctx.fillStyle = oc;
ctx.fillRect(0, 0, W, H);

// Reticula geografica portulana
ctx.beginPath();
pathCtx(d3.geoGraticule().step([3, 3])());
ctx.strokeStyle = 'rgba(200,155,60,0.085)';
ctx.lineWidth = 1.2;
ctx.stroke();

// Lineas de rumbo
ctx.strokeStyle = 'rgba(200,155,60,0.045)';
ctx.lineWidth = 1.1;
for (let a = 0; a < 16; a++) {
  const ang = a * Math.PI / 8;
  ctx.beginPath();
  ctx.moveTo(W/2, H/2);
  ctx.lineTo(W/2 + Math.cos(ang)*2600, H/2 + Math.sin(ang)*2600);
  ctx.stroke();
}

// 3 capas de batimetria + sombra + masa continental historica (0 fronteras modernas)
ctx.lineJoin = 'round';
ctx.beginPath(); pathCtx(mergedLand);
ctx.strokeStyle = 'rgba(74,110,138,0.12)'; ctx.lineWidth = 30; ctx.stroke();
ctx.strokeStyle = 'rgba(94,133,163,0.20)'; ctx.lineWidth = 14; ctx.stroke();

ctx.save();
ctx.translate(6, 10);
ctx.beginPath(); pathCtx(mergedLand);
ctx.fillStyle = 'rgba(4,6,8,0.68)'; ctx.fill();
ctx.restore();

ctx.beginPath(); pathCtx(mergedLand);
ctx.fillStyle = '#251E16'; ctx.fill();
ctx.strokeStyle = '#C8B088'; ctx.lineWidth = 1.8; ctx.stroke();

// Capa SVG liviana encima: calor, ruta animada, punta luminosa y etiquetas 24px
const svg = d3.select('#m-svg');
const defs = svg.append('defs');
const heat = defs.append('radialGradient').attr('id', 'heat');
heat.append('stop').attr('offset', '0%').attr('stop-color', '#D92B32').attr('stop-opacity', '0.58');
heat.append('stop').attr('offset', '60%').attr('stop-color', '#9E1C20').attr('stop-opacity', '0.18');
heat.append('stop').attr('offset', '100%').attr('stop-color', '#9E1C20').attr('stop-opacity', '0');

const [mx, my] = proj([15.55, 38.19]);
const heatMes = svg.append('circle').attr('cx', mx).attr('cy', my).attr('r', 12).attr('fill', 'url(#heat)').attr('opacity', 0);
tl.to(heatMes.node(), { attr: { r: 155 }, opacity: 1, duration: 2.8, ease: 'power2.out' }, 0.4);

const lineGen = d3.line().x(p => proj(p)[0]).y(p => proj(p)[1]).curve(d3.curveCatmullRom.alpha(0.5));
const routePts = [[15.55,38.19],[14.2,39.4],[12.2,40.8],[10.3,42.7],[8.93,44.41]];
const dStr = lineGen(routePts);
const rGroup = svg.append('g').attr('opacity', 0);
const pGlow = rGroup.append('path').attr('d', dStr).attr('fill', 'none').attr('stroke', '#C92A30').attr('stroke-width', 20).attr('stroke-linecap', 'round').attr('opacity', 0.28);
const pMain = rGroup.append('path').attr('d', dStr).attr('fill', 'none').attr('stroke', '#D93238').attr('stroke-width', 5.5).attr('stroke-linecap', 'round');
const pCore = rGroup.append('path').attr('d', dStr).attr('fill', 'none').attr('stroke', '#FFF1D6').attr('stroke-width', 1.6).attr('stroke-linecap', 'round').attr('opacity', 0.8);
const tip = rGroup.append('circle').attr('r', 8.5).attr('fill', '#FFF5E0').attr('stroke', '#FF4D54').attr('stroke-width', 3.5);
const len = pMain.node().getTotalLength();
[pGlow, pMain, pCore].forEach(p => p.attr('stroke-dasharray', len).attr('stroke-dashoffset', len));

const prog = { v: 0 };
tl.set(rGroup.node(), { opacity: 1 }, 1.2);
tl.to([pGlow.node(), pMain.node(), pCore.node()], { strokeDashoffset: 0, duration: 6.4, ease: 'power2.inOut' }, 1.2);
tl.to(prog, { v: 1, duration: 6.4, ease: 'power2.inOut', onUpdate: () => {
  const pt = pMain.node().getPointAtLength(prog.v * len);
  tip.attr('cx', pt.x).attr('cy', pt.y);
}}, 1.2);

function addCity(name, ll, ox, oy, delay) {
  const [x, y] = proj(ll);
  const g = svg.append('g').attr('opacity', 0);
  g.append('circle').attr('cx', x).attr('cy', y).attr('r', 8).attr('fill', '#D93238').attr('stroke', '#F2ECE1').attr('stroke-width', 2.4);
  const tw = name.length * 16 + 34, bx = ox < 0 ? x + ox - tw : x + ox, by = y + oy;
  g.append('line').attr('x1', x).attr('y1', y).attr('x2', ox < 0 ? bx + tw : bx).attr('y2', by + 20).attr('stroke', '#E5B95C').attr('stroke-width', 1.6);
  g.append('rect').attr('x', bx).attr('y', by).attr('width', tw).attr('height', 40).attr('rx', 4).attr('fill', 'rgba(8,11,15,0.92)').attr('stroke', 'rgba(229,185,92,0.72)').attr('stroke-width', 1.5);
  g.append('text').attr('x', bx + 17).attr('y', by + 27).attr('fill', '#F2ECE1').attr('font-family', 'Courier Prime').attr('font-size', '24px').attr('font-weight', '700').text(name);
  tl.to(g.node(), { opacity: 1, duration: 0.4 }, delay);
}
addCity('MESINA · 1347', [15.55, 38.19], 26, -34, 0.35);
addCity('GÉNOVA', [8.93, 44.41], -28, -42, 6.8);

tl.fromTo('#m-plane',
  { rotateX: 30, rotateZ: -4, scale: 1.06, x: -75, y: 35 },
  { rotateX: 18, rotateZ: 2, scale: 1.22, x: 70, y: -50, duration: 9.4, ease: 'power1.inOut' }, 0);

// CORTE 2 (9.4 - 12.2s): TEXTO PURO SIN VIBRACION
tl.set('#s2', { opacity: 1 }, 9.4);
tl.to('#s2', { opacity: 0, duration: 0.16 }, 12.04);
tl.fromTo('#t2', { opacity: 0, scale: 0.94, y: 14 }, { opacity: 1, scale: 1.03, y: 0, duration: 2.6, ease: 'power2.out' }, 9.45);

// CORTE 3 (12.2 - 15.0s): NUEVA MESA DE LUZ 3D SIN POLAROID
tl.set('#s3', { opacity: 1 }, 12.2);
tl.fromTo('#d-plane',
  { rotateX: 26, rotateY: -6, rotateZ: 2, scale: 1.02, x: 40, y: 20 },
  { rotateX: 14, rotateY: 4, rotateZ: -1.5, scale: 1.15, x: -45, y: -25, duration: 2.8, ease: 'power1.inOut' }, 12.2);
</script>
</body>
</html>

```
