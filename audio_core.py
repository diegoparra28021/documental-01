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
