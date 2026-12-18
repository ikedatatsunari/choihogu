# 環境音11本（assets/ambient）を計算だけで作る。外部の録音・素材は使わない
# 使い方: python3 scripts/gen-ambient.py [出力dir]   （numpy と ffmpeg が必要）
# どれも60秒で、最後と最初がつながる（ループ再生しても継ぎ目が出ない）。乱数の種は固定なので毎回同じ音になる
import numpy as np, subprocess, sys, os

SR = 44100
SEC = 60
N = SR * SEC
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'assets', 'ambient')
F = np.fft.rfftfreq(N, 1 / SR)


def noise(rng, slope=0.0, lo=0.0, hi=SR / 2, soft=1.0):
    """周期的なノイズ（FFTで形を作るので60秒で必ずつながる）。slope: 0=白 1=ピンク 2=ブラウン"""
    spec = rng.normal(size=F.size) + 1j * rng.normal(size=F.size)
    f = np.maximum(F, 1.0)
    spec *= f ** (-slope / 2)
    band = 1 / (1 + (lo / f) ** (4 * soft)) / (1 + (f / hi) ** (4 * soft))
    spec *= band
    spec[0] = 0
    x = np.fft.irfft(spec, N)
    return x / (np.abs(x).max() + 1e-12)


def lfo(cycles, phase=0.0):
    """60秒でちょうど cycles 回まわるゆっくりした波（0〜1）"""
    t = np.arange(N) / N
    return 0.5 + 0.5 * np.sin(2 * np.pi * cycles * t + phase)


def slow(rng, hz):
    """ゆらぎ用のなめらかな乱数（0〜1）"""
    x = noise(rng, 0, 0.02, hz, 0.5)
    x = (x - x.min()) / (x.max() - x.min())
    return x


def place(buf, ev, pos):
    """音の粒を pos に置く（はみ出た分は先頭へ回すのでループがつながる）"""
    idx = (pos + np.arange(ev.size)) % N
    np.add.at(buf, idx, ev)


def env(n, attack, decay):
    t = np.arange(n) / SR
    return np.minimum(1, t / max(attack, 1e-4)) * np.exp(-t / decay)


def tone(freq, n, phase=0.0):
    t = np.arange(n) / SR
    return np.sin(2 * np.pi * freq * t + phase)


def chirp(f0, f1, dur):
    n = int(dur * SR)
    f = np.linspace(f0, f1, n)
    return np.sin(2 * np.pi * np.cumsum(f) / SR)


def rain(rng):
    x = noise(rng, 1.3, 200, 4500) * (0.75 + 0.25 * slow(rng, 0.3))
    drops = np.zeros(N)
    for _ in range(2600):
        n = int(rng.uniform(0.004, 0.02) * SR)
        g = rng.normal(size=n) * env(n, 0.0005, rng.uniform(0.002, 0.008))
        place(drops, g * rng.uniform(0.2, 1.0), rng.integers(N))
    drops = np.fft.irfft(np.fft.rfft(drops) / (1 + (1500 / np.maximum(F, 1)) ** 2) / (1 + (np.maximum(F, 1) / 5000) ** 2), N)
    return x + 0.35 * drops / (np.abs(drops).max() + 1e-12)


def waves(rng):
    body = noise(rng, 1.6, 40, 1500)
    foam = noise(rng, 1.0, 500, 3000)
    swell = lfo(7) ** 2.2  # 60秒で7回寄せる（約8.6秒ごと）
    wash = np.roll(lfo(7), int(SR * 1.2)) ** 4
    return body * (0.25 + 0.75 * swell) + 0.18 * foam * wash


def brook(rng):
    x = noise(rng, 0.3, 900, 7000) * (0.5 + 0.5 * slow(rng, 6))
    bub = np.zeros(N)
    for _ in range(1400):
        d = rng.uniform(0.02, 0.06)
        f0 = rng.uniform(500, 1600)
        c = chirp(f0, f0 * rng.uniform(1.4, 2.2), d)
        bub_ev = c * env(c.size, 0.003, d / 3)
        place(bub, bub_ev * rng.uniform(0.2, 0.7), rng.integers(N))
    return x + 0.45 * bub / (np.abs(bub).max() + 1e-12)


def wind(rng):
    low = noise(rng, 1.2, 60, 600)
    high = noise(rng, 0.8, 400, 2500)
    g1 = 0.2 + 0.8 * slow(rng, 0.12)
    g2 = slow(rng, 0.2) ** 2
    return low * g1 + 0.6 * high * g2


def fire(rng):
    base = noise(rng, 1.8, 30, 500) * (0.7 + 0.3 * slow(rng, 1.5))
    hiss = noise(rng, 1.0, 1500, 5000) * 0.04
    crack = np.zeros(N)
    for _ in range(1800):
        n = int(rng.uniform(0.001, 0.008) * SR)
        g = rng.normal(size=n) * env(n, 0.0002, rng.uniform(0.0008, 0.004))
        place(crack, g * rng.uniform(0.1, 1.0) ** 2, rng.integers(N))
    crack = np.fft.irfft(np.fft.rfft(crack) / (1 + (np.maximum(F, 1) / 3000) ** 2), N)
    return base + hiss + 0.5 * crack / (np.abs(crack).max() + 1e-12)


def forest(rng):
    bed = noise(rng, 1.0, 150, 4000) * 0.35 * (0.7 + 0.3 * slow(rng, 0.2))
    birds = np.zeros(N)
    for _ in range(150):  # さえずりのまとまり
        start = rng.integers(N)
        f0 = rng.uniform(2200, 4200)
        notes = rng.integers(2, 7)
        pos = start
        for _ in range(notes):
            d = rng.uniform(0.05, 0.16)
            c = chirp(f0 * rng.uniform(0.9, 1.1), f0 * rng.uniform(1.1, 1.6), d)
            c *= np.sin(np.pi * np.arange(c.size) / c.size) ** 2
            place(birds, c * rng.uniform(0.3, 1.0), pos)
            pos += int((d + rng.uniform(0.03, 0.12)) * SR)
    return bed + 0.55 * birds / (np.abs(birds).max() + 1e-12)


def insects(rng):
    bed = noise(rng, 1.0, 200, 3000) * 0.15
    out = np.zeros(N)
    for f, rate, count in ((4300, 28, 60), (5100, 34, 50), (3700, 22, 40)):
        for _ in range(count):  # 鳴き声のまとまり（0.4〜1.2秒）
            d = rng.uniform(0.4, 1.2)
            n = int(d * SR)
            t = np.arange(n) / SR
            pulse = (np.sin(2 * np.pi * rate * t) > 0.2).astype(float)
            ev = tone(f * rng.uniform(0.98, 1.02), n) * pulse * np.sin(np.pi * t / d)
            place(out, ev * rng.uniform(0.2, 0.8), rng.integers(N))
    return bed + 0.6 * out / (np.abs(out).max() + 1e-12)


def pink(rng):
    return noise(rng, 1.0, 20, 9000)


def brown(rng):
    return noise(rng, 2.0, 20, 1200)


def k(f):
    """60秒でちょうど回りきる周波数に丸める（ループの継ぎ目をなくす）"""
    return round(f * SEC) / SEC


def pad(rng):
    x = np.zeros(N)
    for f, a in ((110, 1.0), (164.8, 0.7), (220, 0.6), (277.2, 0.35), (329.6, 0.3)):
        for det in (-0.15, 0.15):
            x += a * tone(k(f + det), N, rng.uniform(0, 6.28))
    return x * (0.7 + 0.3 * lfo(3)) + 0.05 * noise(rng, 1.0, 100, 3000)


def alpha(rng):
    """左右で10Hzだけ高さのちがう音を重ねたやわらかい和音（ステレオ）"""
    common = sum(a * tone(k(f), N, rng.uniform(0, 6.28)) for f, a in ((87, 0.6), (131, 0.5), (175, 0.4)))
    common *= 0.75 + 0.25 * lfo(2)
    left = common + 0.8 * tone(k(200), N)
    right = common + 0.8 * tone(k(210), N)
    bed = 0.04 * noise(rng, 1.0, 100, 3000)
    return np.stack([left + bed, right + bed], 1)


SOUNDS = [
    ('01-rain', rain), ('02-waves', waves), ('03-brook', brook), ('04-wind', wind), ('05-fire', fire),
    ('06-forest', forest), ('07-insects', insects), ('08-pink', pink), ('09-brown', brown), ('10-pad', pad), ('11-alpha', alpha),
]


def write(name, x):
    x = x - x.mean(0)
    x = x * (0.12 / np.sqrt((x ** 2).mean()))  # 11本とも同じくらいの大きさにそろえる
    x = np.clip(x, -0.98, 0.98)
    ch = 1 if x.ndim == 1 else x.shape[1]
    pcm = (x * 32767).astype('<i2').tobytes()
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(SR), '-ac', str(ch), '-i', '-',
                    '-c:a', 'aac', '-b:a', '56k' if ch == 1 else '80k', '-map_metadata', '-1', f'{OUT}/{name}.m4a'],
                   input=pcm, check=True)


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    for i, (name, fn) in enumerate(SOUNDS):
        write(name, fn(np.random.default_rng(1000 + i)))
        print(name)
