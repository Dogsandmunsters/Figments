"""Renders the original Figments MIDI themes to MP3, and makes from them the three accordion versions
(Drizzle's goes wrong on purpose) and the birthday song.

    python3 tools/music.py music assets/music /usr/share/sounds/sf2/FluidR3_GM.sf2

Needs fluidsynth, ffmpeg and the Python package mido. The soundfont is where the instrument sounds come from;
the MP3s in assets/music were made with FluidR3 GM. A better soundfont gives better music."""

import mido, random, subprocess, sys, os, json, tempfile
from mido import MidiFile, MidiTrack, Message, MetaMessage

SRC, OUT, SF = sys.argv[1:4]
os.makedirs(OUT, exist_ok=True)
TMP = tempfile.mkdtemp()


def load(n):
    real = next(f for f in os.listdir(SRC) if f.lower() == n.lower())  # file names vary in case
    d = open(os.path.join(SRC, real), "rb").read()
    d = d[d.find(b"MThd") :]  # DRIZZLE.MID has a RIFF wrapper
    p = os.path.join(TMP, n)
    open(p, "wb").write(d)
    return MidiFile(p)


def render(mid, name, gain=0.5, cut=None, fade=2.5, lufs=-18, rate="128k"):
    p = os.path.join(TMP, name + ".mid")
    w = os.path.join(TMP, name + ".wav")
    mid.save(p)
    subprocess.run(
        ["fluidsynth", "-ni", "-g", str(gain), "-r", "44100", "-o", "synth.chorus.active=0", "-F", w, SF, p],
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    f = []
    if cut:
        f += ["atrim=0:%.2f" % cut, "afade=t=out:st=%.2f:d=%.2f" % (cut - fade, fade)]
    f += ["silenceremove=start_periods=1:start_threshold=-60dB", "loudnorm=I=%d:TP=-1.5:LRA=11" % lufs, "aresample=44100"]
    m = os.path.join(OUT, name + ".mp3")
    subprocess.run(
        ["ffmpeg", "-y", "-loglevel", "error", "-i", w, "-af", ",".join(f), "-c:a", "libmp3lame", "-b:a", rate, m], check=True
    )
    d = float(
        subprocess.run(
            ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", m], capture_output=True, text=True
        ).stdout
    )
    print("%-22s %5.1fs %6d KB" % (name, d, os.path.getsize(m) // 1024), flush=True)
    return d


def track(m, name):
    return next(t for t in m.tracks if t.name == name)


def notes(t):
    T = 0
    on = {}
    out = []
    for e in t:
        T += e.time
        if e.type == "note_on" and e.velocity > 0:
            on.setdefault(e.note, []).append((T, e.velocity))
        elif e.type in ("note_off", "note_on") and on.get(e.note):
            s, v = on[e.note].pop(0)
            out.append([s, T - s, e.note, v])
    return sorted(out)


def build(tpb, bpm, parts):
    """parts: list of (channel, program, pan, notes)  notes=[start,dur,pitch,vel] in ticks"""
    m = MidiFile(type=1, ticks_per_beat=tpb)
    t = MidiTrack()
    m.tracks.append(t)
    t.append(MetaMessage("set_tempo", tempo=mido.bpm2tempo(bpm)))
    for ch, prog, pan, ns, *bend in parts:
        t = MidiTrack()
        m.tracks.append(t)
        t.append(Message("program_change", channel=ch, program=prog, time=0)) if prog is not None else None
        t.append(Message("control_change", channel=ch, control=10, value=pan, time=0))
        ev = []
        for s, d, p, v in ns:
            ev += [
                (int(s), 1, Message("note_on", channel=ch, note=int(p), velocity=max(1, min(127, int(v))))),
                (int(s + d), 0, Message("note_off", channel=ch, note=int(p))),
            ]
        for s, b in (bend[0] if bend else []):
            ev.append((int(s), 0, Message("pitchwheel", channel=ch, pitch=int(b))))
        ev.sort(key=lambda e: (e[0], e[1]))
        T = 0
        for s, _, msg in ev:
            msg.time = max(0, s - T)
            T = max(T, s)
            t.append(msg)
    return m


def themes():
    for f, n in (
        ("overt.mid", "overture"),
        ("FILBERT.MID", "filbert"),
        ("CLYDE.MID", "clyde"),
        ("drizzle.mid", "drizzle"),
        ("RUG.MID", "rug"),
    ):
        yield load(f), n


def accordions():
    m = load("FILBERT.MID")
    tpb = m.ticks_per_beat
    mel = [[s, d, p, v] for s, d, p, v in notes(track(m, "clari"))]
    acc = [[s, d * 0.8, p, v * 0.62] for s, d, p, v in notes(track(m, "pi2"))]
    yield build(
        tpb, 120, [(0, 21, 54, [[s, d, p, min(120, v + 14)] for s, d, p, v in mel]), (1, 23, 76, acc)]
    ), "accordion-filbert", dict(cut=17.5)
    m = load("CLYDE.MID")
    mel = notes(track(m, "bb"))
    acc = notes(track(m, "clyde - master"))
    yield build(
        tpb,
        126,
        [
            (0, 21, 54, [[s, d, p, min(122, v + 16)] for s, d, p, v in mel]),
            (1, 23, 76, [[s, d * 0.7, p, v * 0.62] for s, d, p, v in acc]),
        ],
    ), "accordion-clyde", dict(cut=17.0)
    m = load("DRIZZLE.MID")
    rnd = random.Random(5)
    mel = notes(track(m, "oboe"))
    acc = notes(track(m, "harp"))
    bad = []  # wrong notes, late entries, notes that hang on too long
    for s, d, p, v in mel:
        s2 = s + rnd.randint(-60, 190)
        bad.append([max(0, s2), d * rnd.choice([0.6, 1, 1.5]), p + rnd.choice([0, 0, 0, 1, -1, 2, -1, 6]), min(127, v + 25)])
        if rnd.random() < 0.4:
            bad.append([max(0, s2 + rnd.randint(20, 160)), d * 0.8, p + rnd.choice([1, -1, -13]), v])
    wob = [(k * 60, 3400 * __import__("math").sin(k / 7.0) + rnd.randint(-900, 900)) for k in range(0, 520)]
    bacc = [
        [s + rnd.randint(-40, 120), d * 1.4, p + rnd.choice([0, 0, 0, 0, 1, -1]), v * 0.6]
        for s, d, p, v in acc
        if rnd.random() < 0.72
    ]
    yield build(tpb, 104, [(0, 21, 60, bad, wob), (1, 23, 72, bacc, [(a, b * 0.7) for a, b in wob])]), "accordion-drizzle", dict(
        cut=17.0, fade=1.0
    )


def birthday():
    B = 480
    F4, G4, A4, Bb4, C5, D5, E5, F5 = 65, 67, 69, 70, 72, 74, 76, 77
    E4 = 64
    tune = [
        (C5, 1),
        (A4, 1),
        (Bb4, 1),
        (G4, 0.5),
        (A4, 0.5),
        (F4, 2),
        (None, 2),
        (D5, 1),
        (Bb4, 1),
        (C5, 1),
        (A4, 0.5),
        (Bb4, 0.5),
        (G4, 2),
        (None, 2),
        (C5, 0.5),
        (C5, 0.5),
        (F5, 1.5),
        (E5, 0.5),
        (D5, 0.5),
        (C5, 0.5),
        (D5, 2),
        (None, 1),
        (C5, 1),
        (F5, 1),
        (D5, 1),
        (C5, 1),
        (G4, 0.5),
        (E4 + 12 if False else E4, 0.5),
        (F4, 3),
        (None, 1),
    ]
    t = 0
    mel = []
    for p, d in tune:
        if p:
            mel.append([t * B, d * B * 0.92, p, 104])
        t += d
    ch = {
        0: (41, [57, 60, 65]),
        1: (41, [57, 60, 65]),
        2: (46, [58, 62, 67]),
        3: (48, [58, 60, 64]),
        4: (41, [57, 60, 65]),
        5: (46, [58, 62, 65]),
        6: (48, [58, 60, 64]),
        7: (41, [57, 60, 65]),
    }
    bass = []
    ch2 = []
    perc = []
    for b, (lo, tri) in ch.items():
        for q in (0, 2):
            bass.append([(b * 4 + q) * B, B * 0.8, lo if q == 0 else lo + 7 if lo != 46 else lo - 5, 96])
        for q in (1, 3):
            for p in tri:
                ch2.append([(b * 4 + q) * B, B * 0.45, p, 66])
        if b == 7:
            bass = bass[:-1]
            ch2 = [x for x in ch2 if x[0] < (b * 4 + 3) * B]
        for q in range(4):
            perc.append([(b * 4 + q) * B, 60, 42 if q % 2 else 36, 70 if q % 2 else 84])
    low = [[s, d, p - 12, v - 14] for s, d, p, v in mel]
    glock = [[s, d, p + 12, 58] for s, d, p, v in mel]
    json.dump(
        dict(bpm=126, notes=[[round(s / B, 3), round(d / B, 3), p] for s, d, p, v in mel]),
        open(os.path.join(OUT, "birthday.json"), "w"),
    )
    return (
        build(
            B,
            126,
            [
                (0, 21, 50, mel),
                (1, 52, 40, mel),
                (2, 53, 86, low),
                (3, 58, 64, bass),
                (4, 23, 80, ch2),
                (5, 9, 96, glock),
                (9, None, 64, perc),
            ],
        ),
        "birthday",
        {},
    )


if __name__ == "__main__":
    from concurrent.futures import ThreadPoolExecutor

    jobs = [(m, n, {}) for m, n in themes()] + list(accordions()) + [birthday()]
    with ThreadPoolExecutor(3) as ex:
        r = dict(zip([j[1] for j in jobs], ex.map(lambda j: render(j[0], j[1], **j[2]), jobs)))
