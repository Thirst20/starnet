"""Music bed + SFX for the luck story. Event times come from the same timeline as video (src/main.js).
python src/sound.py out.wav [duration=59.6] [voice.mp3]   -> if a voiceover is given it is placed at t=0 and the music ducks under it."""
import sys, subprocess, shutil, os
import numpy as np
SR = 44100
dur = float(sys.argv[2]) if len(sys.argv) > 2 else 59.6
voice = sys.argv[3] if len(sys.argv) > 3 else None
n = int(dur * SR); mix = np.zeros(n); t_ax = np.arange(n) / SR
rng = np.random.default_rng(7)
G = 1.0  # bus gain: 1.0 for the music bed, lowered for SFX so effects sit ~6 LU above the bed at most
def add(sig, t0, g=1.0):
    i = int(t0 * SR); 
    if i >= n: return
    j = min(n, i + len(sig)); mix[i:j] += sig[:j - i] * g * G
def env(L, a=.005, r=.3, p=2.0):
    x = np.arange(L) / SR; e = np.minimum(1, x / a) * np.exp(-x / r * p); return e
def tone(f, L, a=.005, r=.4, harm=(1, .35, .12), p=2.0):
    x = np.arange(int(L * SR)) / SR; s = sum(h * np.sin(2 * np.pi * f * (k + 1) * x) for k, h in enumerate(harm)); return s * env(len(x), a, r, p)
def lp(x, fc):  # one-pole low-pass
    a = np.exp(-2 * np.pi * fc / SR); y = np.zeros_like(x); s = 0.0
    for i in range(len(x)): s = (1 - a) * x[i] + a * s; y[i] = s
    return y
def midi(m): return 440 * 2 ** ((m - 69) / 12)

# ── music: Am – F – C – G, 4 s per chord (60 BPM feel), soft piano arpeggio + pad ──
prog = [(57, [57, 60, 64]), (53, [53, 57, 60]), (48, [48, 52, 55]), (55, [55, 59, 62])]
bar = 4.0; nb = int(np.ceil(dur / bar))
def intens(t): return np.interp(t, [0, 8, 26, 40, 46, 54, 57.5, 59.6], [.55, .7, .85, .8, 1.0, .9, .6, .2])
for b in range(nb):
    root, ch = prog[b % 4]; t0 = b * bar; I = intens(t0)
    for k, m in enumerate([root - 12, root - 12 + 7]): add(tone(midi(m), 3.8, .15, 1.6, (1, .2), 1.2), t0, .045 * I)       # bass
    for k, m in enumerate(ch): add(tone(midi(m + 12), 4.0, .6, 2.2, (1, .15), 1.0), t0, .02 * I)                              # pad
    arp = [ch[0], ch[1], ch[2], ch[1], ch[2], ch[1] + 12 if False else ch[2] + 5, ch[2], ch[1]]
    for k in range(8):                                                                                                    # piano-ish arpeggio, 8th notes
        tt = t0 + k * .5
        if tt < dur: add(tone(midi(arp[k] + 12), 1.4, .004, .55, (1, .4, .15, .05), 1.8), tt, .05 * I * (1 if k % 2 == 0 else .75))
G = 0.33
# ── SFX (clean tones; short filtered noise only for claps/rips) ──
def burst(L, fc, g=1.0):
    x = rng.standard_normal(int(L * SR)); return lp(x, fc) * env(len(x), .001, L / 4, 1.0) * g
def chime(t0, f=880, g=.1, up=True):
    for k, m in enumerate([0, 4, 7, 12] if up else [12, 7, 4, 0]): add(tone(f * 2 ** (m / 12), .9, .004, .35, (1, .3), 1.6), t0 + k * .07, g)
def thump(t0, f=70, g=.25): add(tone(f, .35, .002, .12, (1,), 2.0), t0, g)
def shimmer(t0, t1, up=True, g=.035):
    k = 0; t = t0
    while t < t1:
        f = 700 * 2 ** (((k * 3) % 12) / 12) * (1 if up else 1); f = f * (1 + .35 * (t - t0) / (t1 - t0)) if up else f * (1.35 - .35 * (t - t0) / (t1 - t0))
        add(tone(f, .5, .004, .18, (1, .25), 1.7), t, g * (.6 + .4 * np.sin((t - t0) / (t1 - t0) * np.pi))); t += .12; k += 1
# 0.0  world intro: tiny sparkle on each pill
for tt in [.35, .8, 1.25, 1.7, 3.9]: add(tone(1320 if tt != 3.9 else 440, .6, .003, .25, (1, .2), 1.8), tt, .05)
add(tone(196, 1.2, .01, .7, (1, .3), 1.5), 5.2, .07)                                    # grey / unlucky: low sad note
thump(13.65, 90, .3); add(burst(.08, 5000), 13.65, .12); chime(14.95, 988, .09)          # high-five + GOOD LUCK
shimmer(17.2, 19.6); chime(19.65, 1175, .08); add(tone(1760, .6, .004, .25), 21.3, .05)   # long high-five, test aced
shimmer(22.6, 25.6)
add(burst(.12, 6000), 27.3, .1); chime(27.35, 1318, .1)                                  # raffle pop
for i, f in enumerate([1568, 2093]): add(tone(f, .5, .002, .2, (1, .2), 1.6), 29.5 + i * .09, .09)  # coin
shimmer(29.9, 31.6)
thump(32.85, 60, .35); add(burst(.15, 900), 32.85, .12)                                  # trip
for i in range(7): add(burst(.05, 4000), 34.2 + i * .03, .05)
add(tone(330, .25, .001, .08, (1, .5), 2.0), 34.8, .1); thump(34.8, 120, .18)             # umbrella snap
for i, d in enumerate([0, .09, .17, .3, .38]): add(burst(.05, 3500), 36.6 + d, .08); add(tone(520 + 70 * i, .2, .001, .08, (1, .3), 2.0), 36.6 + d, .04)  # tray
add(tone(98, 2.2, .3, 1.2, (1, .3), 1.2), 37.4, .08)                                     # Mia's glow goes grey
for i in range(10): add(tone(300 + 40 * i, .12, .002, .05, (1, .4), 2.0), 41.7 + i * .12, .03)  # drum rattle
thump(43.8, 110, .16); chime(43.85, 1046, .06)                                           # ball drops out
add(burst(.18, 6000), 44.5, .05); chime(44.6, 1318, .06); add(burst(.35, 7000), 44.75, .02)   # confetti
add(tone(110, 1.4, .02, .8, (1, .5), 1.2), 47.0, .09)                                    # YOU KNEW
add(burst(.45, 3500), 50.45, .09); add(burst(.25, 2000), 50.6, .06)                      # ticket rip
shimmer(51.4, 53.6, up=False); chime(53.5, 1318, .1); add(tone(1976, 1.2, .01, .6), 53.6, .05)   # glow comes back
add(tone(880, 1.6, .01, .9), 56.5, .035)
# normalise music+sfx bus, then optional voiceover with ducking
mix = np.tanh(mix * 1.2) * 0.9
fade = np.clip((dur - t_ax) / 1.5, 0, 1); mix *= fade
if voice:
    ff = shutil.which('ffmpeg') or os.path.expanduser('~/.claude/skills/reverse-engineer-video/node_modules/ffmpeg-static/ffmpeg')
    raw = subprocess.run([ff, '-loglevel', 'error', '-i', voice, '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
    v = np.frombuffer(raw, dtype=np.float32).astype(np.float64)[:n]; v = np.pad(v, (0, n - len(v)))
    rms = np.sqrt(lp(v * v, 6)); duck = 1 - .6 * np.clip(rms / (rms.max() * .35 + 1e-9), 0, 1)
    mix = mix * duck * .8 + v * 1.9 / max(1e-9, np.abs(v).max())
import wave
pk = np.abs(mix).max(); mix = mix / pk * .8 if pk > .8 else mix
with wave.open(sys.argv[1], 'wb') as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix * 32767).astype('<i2').tobytes())
print('wrote', sys.argv[1], f'{dur:.1f}s', 'with voice' if voice else 'music+sfx only')
