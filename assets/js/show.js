/* ============================================================
   Sternenflunk-Show (2.3): das Feuerwerk der Gefühle.
   Vollbild-Bühne am Steg (Tages-Show, Selbst zünden, Gefühls-
   Duett, Jahreswechsel), Klang aus dem Synthesizer, Duett-Album
   und die Karten in den Ansichten. Bilder kommen aus pyro.js,
   Texte aus day.feuerwerk (lib/Pyro.php).

   Alles läuft an der Bühnenuhr der Engine: Pause hält Raketen,
   Texte und Klang gemeinsam an.
   ============================================================ */
'use strict';

const SFShow = (() => {
  const { FEELINGS, KEYS } = SFPyro;
  const reducedMotion = SFPyro.reducedMotion;

  const esc = (s) => String(s)
    .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
  const de = (num) => String(num).replace('.', ',');
  const pick = (list) => list[Math.floor(Math.random() * list.length)];

  const A_RGB = [0.16, 0.74, 0.92];
  const B_RGB = [1, 0.3, 0.5];
  const GOLD = [1, 0.7, 0.3];

  // ------------------------------------------------------------- Speicher

  function lesen(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
  }
  function merken(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* dann eben nur für heute */ }
  }

  /** Gesammelte Duette dieses Paares: { 'x+y': 'JJJJ-MM-TT' }. */
  const album = (day) => lesen('sflunk_duett', {})[day.coupleKey] || {};

  /** Trägt ein Duett ein. Liefert true, wenn es neu im Album ist. */
  function eintragen(day, key) {
    const all = lesen('sflunk_duett', {});
    const mine = all[day.coupleKey] || {};
    if (mine[key]) return false;
    mine[key] = day.date;
    all[day.coupleKey] = mine;
    merken('sflunk_duett', all);
    return true;
  }

  // ---------------------------------------------------------------- Klang

  /*
   * Alles gerechnet, keine Audiodateien. Tonart D-Dur: Die Glocken liegen
   * auf der Pentatonik, darum passt jeder Knall zu jedem Akkord.
   */
  const Ton = (() => {
    let ctx = null;
    let master = null;
    let hall = null;
    let noise = null;
    let timer = null;
    let takt = 0;
    let an = lesen('sflunk_ton', true) !== false;

    const NOTES = { verliebtheit: 5, lachlust: 7, geborgenheit: 1, abenteuerlust: 4, uebermut: 6, sehnsucht: 2, stolz: 3, gelassenheit: 0 };
    const PENTA = [293.66, 329.63, 369.99, 440, 493.88, 587.33, 659.25, 739.99];
    const CHORDS = [[73.42, 146.83, 220, 369.99], [55, 138.59, 220, 329.63], [61.74, 146.83, 246.94, 369.99], [49, 146.83, 246.94, 293.66]];

    function build() {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -16;
      comp.ratio.value = 5;
      comp.connect(ctx.destination);
      master = ctx.createGain();
      master.gain.value = 0.6;
      master.connect(comp);

      const len = ctx.sampleRate * 2;
      noise = ctx.createBuffer(1, len, ctx.sampleRate);
      const n = noise.getChannelData(0);
      for (let i = 0; i < len; i++) n[i] = Math.random() * 2 - 1;

      // Nachhall über dem See: abklingendes Rauschen als Impulsantwort
      const ir = ctx.createBuffer(2, ctx.sampleRate * 2.6, ctx.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const d = ir.getChannelData(ch);
        for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3.2;
      }
      hall = ctx.createConvolver();
      hall.buffer = ir;
      const wet = ctx.createGain();
      wet.gain.value = 0.34;
      hall.connect(wet).connect(master);
      return true;
    }

    function node(x, wet = 1) {
      const g = ctx.createGain();
      let out = g;
      if (ctx.createStereoPanner) {
        out = ctx.createStereoPanner();
        out.pan.value = Math.max(-0.8, Math.min(0.8, x * 1.4));
        g.connect(out);
      }
      out.connect(master);
      if (wet) out.connect(hall);
      return g;
    }

    const bereit = () => an && ctx && ctx.state === 'running';

    function tone(freq, t, dur, vol, { type = 'sine', to = null, x = 0, attack = 0.005 } = {}) {
      const o = ctx.createOscillator();
      const g = node(x);
      o.type = type;
      o.frequency.setValueAtTime(freq, t);
      if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + attack);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g);
      o.start(t);
      o.stop(t + dur + 0.05);
    }

    function hiss(t, dur, vol, freq, { x = 0, to = null, q = 0.8, type = 'lowpass' } = {}) {
      const s = ctx.createBufferSource();
      s.buffer = noise;
      const f = ctx.createBiquadFilter();
      f.type = type;
      f.Q.value = q;
      f.frequency.setValueAtTime(freq, t);
      if (to) f.frequency.exponentialRampToValueAtTime(to, t + dur);
      const g = node(x);
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      s.connect(f).connect(g);
      s.start(t, Math.random() * 1.2, dur + 0.05);
    }

    function bell(freq, t, vol, x = 0) {
      tone(freq, t, 2.4, vol, { x });
      tone(freq * 2.76, t, 0.9, vol * 0.28, { x });
      tone(freq * 5.4, t, 0.35, vol * 0.12, { x });
    }

    /** Akkordteppich: alle vier Sekunden einer weiter, leise unter allem. */
    function teppich() {
      if (!bereit()) return;
      const t = ctx.currentTime + 0.05;
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 640;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.05, t + 1.6);
      g.gain.setValueAtTime(0.05, t + 3.2);
      g.gain.linearRampToValueAtTime(0.0001, t + 5.4);
      f.connect(g);
      g.connect(master);
      g.connect(hall);
      CHORDS[takt++ % CHORDS.length].forEach((hz, i) => {
        for (const d of [-3, 4]) {
          const o = ctx.createOscillator();
          o.type = i === 0 ? 'sine' : 'triangle';
          o.frequency.value = hz;
          o.detune.value = d;
          o.connect(f);
          o.start(t);
          o.stop(t + 5.5);
        }
      });
    }

    return {
      get an() { return an; },
      /** Muss aus einem Fingertipp heraus starten, sonst bleibt der Browser stumm. */
      start() {
        if (!an) return;
        if (!ctx && !build()) return;
        ctx.resume?.();
        clearInterval(timer);
        takt = 0;
        setTimeout(teppich, 120);
        timer = setInterval(teppich, 4000);
      },
      stop() {
        clearInterval(timer);
        timer = null;
        if (ctx && ctx.state === 'running') setTimeout(() => { if (!timer) ctx.suspend(); }, 900);
      },
      pause(p) { if (ctx) { if (p) ctx.suspend(); else if (an) ctx.resume(); } },
      schalten() {
        an = !an;
        merken('sflunk_ton', an);
        if (an) this.start(); else { clearInterval(timer); timer = null; ctx?.suspend(); }
        return an;
      },
      start_rakete(x, dur) {
        if (!bereit()) return;
        const t = ctx.currentTime;
        tone(520 + Math.random() * 160, t, dur, 0.018, { to: 1500 + Math.random() * 500, x, attack: 0.12 });
        hiss(t, dur, 0.035, 900, { x, to: 3200, type: 'bandpass', q: 1.2 });
      },
      knall(x, feeling, size) {
        if (!bereit()) return;
        const t = ctx.currentTime + 0.09;       // der Schall braucht länger als das Licht
        const v = Math.min(1, 0.5 * size);
        tone(96, t, 0.75, 0.5 * v, { to: 34, x });
        hiss(t, 0.5, 0.3 * v, 1500, { x, to: 160 });
        const f = PENTA[NOTES[feeling]];
        bell(f, t + 0.05, 0.07 * v, x);
        if (feeling === 'verliebtheit') { tone(82, t + 0.36, 0.5, 0.36 * v, { to: 34, x }); bell(f * 1.5, t + 0.4, 0.05 * v, x); }
        if (feeling === 'gelassenheit') [0, 2, 4, 7].forEach((n, i) => bell(PENTA[n] * 2, t + 0.3 + i * 0.32, 0.022, x));
        if (feeling === 'uebermut') tone(700, t, 0.9, 0.022, { to: 1900, x, type: 'triangle' });
        const ticks = { lachlust: 34, stolz: 20, geborgenheit: 16, abenteuerlust: 8 }[feeling] || 0;
        for (let i = 0; i < ticks; i++) {
          const spaet = feeling === 'geborgenheit' ? 0.8 + Math.random() * 1.8 : 0.4 + Math.random() * 1.2;
          hiss(t + spaet, 0.03, 0.1 * v * Math.random(), 3500, { x: x + (Math.random() - 0.5) * 0.4, type: 'highpass' });
        }
      },
      glanz() {
        if (!bereit()) return;
        [0, 2, 3, 5, 7].forEach((n, i) => bell(PENTA[n] * 2, ctx.currentTime + i * 0.09, 0.03, (i - 2) * 0.2));
      },
      spirale(dur) {
        if (!bereit()) return;
        const t = ctx.currentTime;
        tone(293.66, t, dur, 0.03, { to: 880, x: -0.4, type: 'triangle', attack: 0.3 });
        tone(369.99, t, dur, 0.03, { to: 1108.7, x: 0.4, type: 'triangle', attack: 0.3 });
      },
      tick(hoch) { if (bereit()) bell(hoch ? 1174.7 : 587.33, ctx.currentTime, 0.09); },
      glocken() {
        if (!bereit()) return;
        for (let i = 0; i < 12; i++) {
          tone(146.83, ctx.currentTime + i * 1.25, 3.2, 0.1, { x: -0.1 });
          bell(293.66, ctx.currentTime + i * 1.25, 0.09, 0.1);
        }
      },
    };
  })();

  // ----------------------------------------------------- Ersatz ohne WebGL 2

  /** Dieselbe Schnittstelle, nur mit Konfetti statt Raketen. */
  function einfach(canvas) {
    let queue = [];
    let clock = 0;
    let timer = null;
    let last = 0;
    const colorsOf = (f) => [FEELINGS[f].css, '#efeafd', '#e2b45f'];
    const at = (dt, fn) => { queue.push({ t: clock + dt, fn }); };
    const burst = ({ feeling }) => SFWidgets.confettiBurst(canvas, colorsOf(feeling));
    return {
      einfach: true,
      aspect: innerWidth / Math.max(1, innerHeight),
      at, burst,
      launch(o) { at(0.5, () => { if (o.then) o.then(); else burst(o); }); return 0.5; },
      write() {}, lean() {}, still() {}, draw() {},
      duett(a, b, { onMeet } = {}) { at(1.2, () => { burst({ feeling: a }); if (onMeet) onMeet(); }); return 1.2; },
      measure() { return this.aspect; },
      toWorld: (x, y) => [(x - 0.5) * innerWidth / Math.max(1, innerHeight), 1 - y],
      clear() { queue = []; },
      play() {
        if (timer) return;
        last = performance.now();
        timer = setInterval(() => {
          const now = performance.now();
          clock += (now - last) / 1000;
          last = now;
          const due = queue.filter((q) => q.t <= clock);
          queue = queue.filter((q) => q.t > clock);
          due.forEach((q) => q.fn());
        }, 60);
      },
      pause() { clearInterval(timer); timer = null; },
      destroy() { this.pause(); queue = []; },
    };
  }

  // ---------------------------------------------------------------- Bühne

  let stage = null;           // höchstens eine Bühne gleichzeitig

  function sceneOptions(day) {
    const month = Number(day.date.slice(5, 7));
    const fw = day.feuerwerk;
    const mix = [0, 1, 2].map((i) => (FEELINGS[fw.lage.a.gefuehl].c[0][i] + FEELINGS[fw.lage.b.gefuehl].c[0][i]) / 2);
    const top = Math.max(...mix, 0.2);
    return {
      moon: { k: day.astro.moon.illumination / 100, waxing: SFMotion.moonWaxing(day.date) },
      hats: month === 12 || month <= 2,
      tint: mix.map((v) => (v / top) * 0.7 + 0.1),
    };
  }

  /** Text in höchstens drei möglichst gleich lange Zeilen teilen. */
  function zeilen(text) {
    const words = text.trim().split(/\s+/);
    if (text.length <= 9 || words.length === 1) return [text.trim()];
    let best = null;
    const max = text.length > 22 ? 3 : 2;
    const teile = (rest, n) => {
      if (n === 1 || rest.length === 1) return [[rest.join(' ')]];
      const out = [];
      for (let i = 1; i <= rest.length - 1; i++) {
        for (const r of teile(rest.slice(i), n - 1)) out.push([rest.slice(0, i).join(' '), ...r]);
      }
      return out;
    };
    for (let n = 2; n <= Math.min(max, words.length); n++) {
      for (const v of teile(words, n)) {
        const long = Math.max(...v.map((l) => l.length));
        if (!best || long < best.long) best = { long, v };
      }
    }
    return best.v;
  }

  function buildStage(day, { onClose = null, label = 'Feuerwerk der Gefühle' } = {}) {
    if (stage) stage.close();
    const vorher = document.activeElement;
    const root = document.createElement('div');
    root.className = 'show';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-label', label);
    root.innerHTML = `
      <canvas class="show-sky" tabindex="0" aria-label="Himmel über dem See. Antippen zündet eine Rakete."></canvas>
      <div class="show-shade" aria-hidden="true"></div>
      <div class="show-bars" aria-hidden="true"></div>
      <div class="show-top">
        <button type="button" class="show-btn" data-do="ton"></button>
        <button type="button" class="show-btn" data-do="pause" aria-label="Pause" hidden>❚❚</button>
        <button type="button" class="show-btn" data-do="zu" aria-label="Feuerwerk schließen">✕</button>
      </div>
      <div class="show-title" aria-live="polite"></div>
      <div class="show-foot">
        <div class="show-caption" aria-live="polite"></div>
        <div class="show-panel"></div>
      </div>`;
    document.body.appendChild(root);
    document.body.classList.add('show-open');
    const app = document.getElementById('app');
    if (app) app.inert = true;

    const $ = (sel) => root.querySelector(sel);
    const canvas = $('.show-sky');
    const still = reducedMotion();
    let closed = false;
    let paused = false;
    let turn = 0;
    const cleanups = [];

    let engine = null;
    try {
      engine = SFPyro.create(canvas, {
        ...sceneOptions(day),
        onEvent: (kind, e) => {
          if (kind === 'start') Ton.start_rakete(e.x, e.dur);
          else if (kind === 'burst') Ton.knall(e.x, e.feeling, e.size);
          else if (kind === 'schrift') Ton.glanz();
        },
      });
    } catch (err) {
      console.warn('Sternenflunk-Pyro:', err);
    }
    if (!engine) {
      // Eine Leinwand, die schon einmal WebGL war, gibt keinen 2D-Kontext mehr her.
      const c2 = document.createElement('canvas');
      c2.className = 'show-sky';
      c2.tabIndex = 0;
      canvas.replaceWith(c2);
      engine = einfach(c2);
      root.classList.add('is-einfach');
    }
    engine.measure();

    const S = {
      root, engine, day, still, $,
      get closed() { return closed; },
      get turn() { return turn; },

      /** Neuer Abschnitt: ältere geplante Schritte verfallen. */
      neu() { turn++; return turn; },
      plan(dt, fn) {
        const mine = turn;
        engine.at(dt, () => { if (!closed && mine === turn) fn(); });
      },

      caption(who, text, color = '') {
        const el = $('.show-caption');
        el.innerHTML = who || text
          ? `<div class="show-cap"${color ? ` style="--fc:${color}"` : ''}>${who ? `<p class="show-who">${who}</p>` : ''}${text ? `<p class="show-text">${esc(text)}</p>` : ''}</div>`
          : '';
      },
      title(html) { $('.show-title').innerHTML = html ? `<div class="show-head">${html}</div>` : ''; },
      panel(html) { $('.show-panel').innerHTML = html || ''; return $('.show-panel'); },
      bars(n, i) {
        $('.show-bars').innerHTML = Array.from({ length: n }, (_, k) => `<i class="${k < i ? 'is-done' : ''}"></i>`).join('');
      },
      bar(i, dur) {
        const list = root.querySelectorAll('.show-bars i');
        list.forEach((b, k) => {
          b.className = k < i ? 'is-done' : (k === i ? 'is-now' : '');
          if (k === i) b.style.setProperty('--dur', `${dur}s`);
        });
      },

      /** Eine Rakete, bei reduzierter Bewegung stattdessen ein Standbild. */
      zuenden(o) {
        if (still) {
          engine.clear();
          engine.burst(o);
          engine.still(0.75);
        } else {
          engine.launch(o);
        }
      },

      salve(feelings, n, dauer, { size = 0.85 } = {}) {
        const A = engine.aspect;
        for (let i = 0; i < n; i++) {
          const side = i % 2 ? 1 : -1;
          S.plan((i / n) * dauer, () => engine.launch({
            x: side * A * (0.06 + Math.random() * 0.3),
            y: 0.6 + Math.random() * 0.28,
            feeling: feelings[i % feelings.length],
            size: size * (0.8 + Math.random() * 0.4),
          }));
        }
      },

      pausierbar(on) { $('[data-do="pause"]').hidden = !on; },
      pause(p) {
        paused = p;
        root.classList.toggle('is-paused', p);
        const b = $('[data-do="pause"]');
        b.textContent = p ? '▶' : '❚❚';
        b.setAttribute('aria-label', p ? 'Weiter' : 'Pause');
        if (p) engine.pause(); else engine.play();
        Ton.pause(p);
      },
      tipp: null,             // (x, y in Bildschirm-Anteilen, Stärke) => void
      onCleanup(fn) { cleanups.push(fn); },

      close() {
        if (closed) return;
        closed = true;
        turn++;
        cleanups.forEach((fn) => fn());
        document.removeEventListener('keydown', onKey, true);
        Ton.stop();
        engine.destroy();
        root.remove();
        document.body.classList.remove('show-open');
        if (app) app.inert = false;
        stage = null;
        if (vorher && document.contains(vorher)) vorher.focus({ preventScroll: true });
        if (onClose) onClose();
      },
    };

    const tonBtn = $('[data-do="ton"]');
    const tonLabel = () => {
      tonBtn.textContent = Ton.an ? '🔊' : '🔇';
      tonBtn.setAttribute('aria-label', Ton.an ? 'Ton ausschalten' : 'Ton einschalten');
    };
    tonLabel();
    $('.show-top').addEventListener('click', (e) => {
      const what = e.target.closest('[data-do]')?.dataset.do;
      if (what === 'zu') S.close();
      if (what === 'pause') S.pause(!paused);
      if (what === 'ton') { Ton.schalten(); tonLabel(); }
    });

    // Himmel antippen: kurz = Rakete, halten = größere Rakete
    const sky = $('.show-sky');
    const griffe = new Map();
    const anteil = (e) => { const r = sky.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; };
    sky.addEventListener('pointerdown', (e) => {
      if (!S.tipp || paused) return;
      sky.setPointerCapture?.(e.pointerId);
      const ring = document.createElement('i');
      ring.className = 'show-ring';
      ring.style.left = `${e.clientX}px`;
      ring.style.top = `${e.clientY}px`;
      root.appendChild(ring);
      griffe.set(e.pointerId, { t: performance.now(), ring });
    });
    const los = (e) => {
      const g = griffe.get(e.pointerId);
      if (!g) return;
      griffe.delete(e.pointerId);
      g.ring.remove();
      if (e.type === 'pointercancel' || !S.tipp) return;
      const [x, y] = anteil(e);
      S.tipp(x, y, Math.min(1, (performance.now() - g.t) / 1100));
    };
    sky.addEventListener('pointerup', los);
    sky.addEventListener('pointercancel', los);
    sky.addEventListener('contextmenu', (e) => e.preventDefault());

    function onKey(e) {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); S.close(); return; }
      if ((e.key === 'Enter' || e.key === ' ') && document.activeElement === sky && S.tipp) {
        e.preventDefault();
        if (!e.repeat) S.tipp(0.2 + Math.random() * 0.6, 0.12 + Math.random() * 0.35, 0.35);
        return;
      }
      if (e.key === 'Tab') {
        const f = [...root.querySelectorAll('button:not([hidden]):not([disabled]), input, canvas[tabindex]')].filter((n) => n.offsetParent !== null || n === sky);
        if (!f.length) return;
        const first = f[0];
        const lastEl = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); lastEl.focus(); }
        else if (!e.shiftKey && document.activeElement === lastEl) { e.preventDefault(); first.focus(); }
      }
    }
    document.addEventListener('keydown', onKey, true);

    if (still) engine.still(0.1); else engine.play();
    Ton.start();
    $('[data-do="zu"]').focus({ preventScroll: true });
    stage = S;
    return S;
  }

  /** Bildschirmpunkt → Rakete mit Gefühl. Unten am Steg wird nichts gezündet. */
  function raketeNach(S, x, y, kraft, feeling) {
    const [wx, wy] = S.engine.toWorld(x, y);
    S.zuenden({
      x: wx, y: Math.max(SFPyro.HZ + 0.14, Math.min(0.93, wy)),
      feeling, size: 0.72 + kraft * 0.85, T: 0.75,
    });
    if (navigator.vibrate) navigator.vibrate(10 + Math.round(kraft * 25));
  }

  // ------------------------------------------------------------ Tages-Show

  function tagesShow(day, opts = {}) {
    const S = buildStage(day, opts);
    const { engine } = S;
    const fw = day.feuerwerk;
    const A = () => engine.aspect;
    const fa = fw.lage.a;
    const fb = fw.lage.b;
    const mix = fw.duette[fw.mischung];
    const lese = (text) => Math.max(7.5, 2.4 + text.length * 0.058);
    const wer = (name, key, pct) => `${esc(name)} <span>${FEELINGS[key].emoji} ${FEELINGS[key].name}${pct ? ` ${de(pct)} %` : ''}</span>`;

    const solo = (l, dir) => {
      const s = 0.86 + (l.pct / 100) * 0.36;
      S.plan(0.1, () => engine.launch({ x: dir * A() * 0.1, y: 0.72, feeling: l.gefuehl, size: s }));
      S.plan(2.7, () => engine.launch({ x: -dir * A() * 0.25, y: 0.63, feeling: l.gefuehl, size: s * 0.62 }));
      S.plan(3.5, () => engine.launch({ x: dir * A() * 0.27, y: 0.79, feeling: l.gefuehl, size: s * 0.66 }));
      S.plan(5.4, () => engine.launch({ x: 0, y: 0.7, feeling: l.gefuehl, size: s * 0.95 }));
    };

    const akte = [
      {
        dur: 4, who: '', text: '',
        an() {
          S.title(`<p>${esc(day.displayDate)}</p><h2>${esc(fw.titel)}</h2>`);
          S.plan(1.2, () => engine.launch({ x: -A() * 0.3, y: 0.62, feeling: fa.gefuehl, size: 0.45 }));
          S.plan(1.9, () => engine.launch({ x: A() * 0.3, y: 0.62, feeling: fb.gefuehl, size: 0.45 }));
        },
        bild() { S.title(`<p>${esc(day.displayDate)}</p><h2>${esc(fw.titel)}</h2>`); },
      },
      {
        dur: lese(fa.text), who: wer(day.a.name, fa.gefuehl, fa.pct), text: fa.text, color: FEELINGS[fa.gefuehl].css,
        an() { solo(fa, -1); },
        bild() { engine.burst({ x: 0, y: 0.7, feeling: fa.gefuehl, size: 1.1 }); },
      },
      {
        dur: lese(fb.text), who: wer(day.b.name, fb.gefuehl, fb.pct), text: fb.text, color: FEELINGS[fb.gefuehl].css,
        an() { solo(fb, 1); },
        bild() { engine.burst({ x: 0, y: 0.7, feeling: fb.gefuehl, size: 1.1 }); },
      },
      {
        dur: lese(fw.gast.text), who: wer('Als Gast am Himmel:', fw.gast.gefuehl), text: fw.gast.text, color: FEELINGS[fw.gast.gefuehl].css,
        an() {
          engine.lean(0.35);
          [-0.26, 0.24, 0].forEach((x, i) => S.plan(0.1 + i * 0.75, () => engine.launch({ x: A() * x, y: 0.62 + i * 0.09, feeling: fw.gast.gefuehl, size: 0.6 + i * 0.2 })));
        },
        bild() { engine.lean(0.35, true); engine.burst({ x: 0, y: 0.7, feeling: fw.gast.gefuehl, size: 1.1 }); },
      },
      {
        dur: 3.2 + lese(mix.text), who: 'Und jetzt beide zusammen', text: '', color: '#e2b45f',
        an() { S.plan(0.2, () => duettZuenden(S, fa.gefuehl, fb.gefuehl)); },
        bild() {
          duettBild(S, fa.gefuehl, fb.gefuehl);
        },
      },
      {
        dur: 14, who: '', text: '', color: '#e2b45f',
        an() {
          engine.lean(1);
          S.salve([fa.gefuehl, fb.gefuehl, 'stolz', fw.gast.gefuehl, 'lachlust', 'geborgenheit'], 9, 3.6);
          S.plan(4.4, () => engine.launch({ x: 0, y: 0.68, feeling: 'verliebtheit', size: 1.35 }));
          S.plan(6.4, () => {
            engine.write(fw.finale.schrift, { y: 0.68, hold: 5, colors: finaleFarben(fw) });
            S.caption('', fw.finale.text);
          });
        },
        bild() {
          engine.lean(1, true);
          engine.write(fw.finale.schrift, { y: 0.68, hold: 30, colors: finaleFarben(fw) });
          S.caption('', fw.finale.text);
        },
      },
    ];

    function akt(i) {
      if (S.closed) return;
      if (i >= akte.length) { schluss(); return; }
      S.neu();
      const a = akte[i];
      S.bar(i, a.dur);
      S.title('');
      S.caption(a.who, a.text, a.color);
      if (S.still) {
        engine.clear();
        a.bild();
        engine.still(i === akte.length - 1 ? 2.6 : 0.9);
        S.panel('<button type="button" class="btn show-next">Weiter ›</button>')
          .querySelector('button').addEventListener('click', () => akt(i + 1));
        S.$('.show-next').focus({ preventScroll: true });
        return;
      }
      S.panel('<button type="button" class="show-skip">Weiter ›</button>')
        .querySelector('button').addEventListener('click', () => { S.pause(false); akt(i + 1); });
      a.an();
      S.plan(a.dur, () => akt(i + 1));
    }

    function schluss() {
      S.neu();
      S.bar(akte.length, 0);
      S.pausierbar(false);
      S.caption('Das war euer Abend am See.', 'Ihr dürft sitzen bleiben. Oder selbst zünden: Einfach in den Himmel tippen.', '#e2b45f');
      const p = S.panel(`
        <div class="show-actions">
          <button type="button" class="btn btn--gold" data-go="frei">Selbst zünden</button>
          <button type="button" class="btn" data-go="duett">Gefühls-Duett</button>
          <button type="button" class="btn" data-go="nochmal">Noch mal von vorn</button>
        </div>`);
      p.querySelector('.show-actions').addEventListener('click', (e) => {
        const go = e.target.closest('[data-go]')?.dataset.go;
        if (go === 'frei') frei(S);
        if (go === 'duett') duett(S);
        if (go === 'nochmal') { start(); }
      });
      leise(S);
    }

    function start() {
      engine.clear();
      engine.lean(0);
      S.pausierbar(!S.still);
      S.bars(akte.length, 0);
      S.tipp = S.still ? null : (x, y, kraft) => raketeNach(S, x, y, kraft * 0.6, pick([fa.gefuehl, fb.gefuehl, fw.gast.gefuehl]));
      akt(0);
    }

    start();
    return S;
  }

  function finaleFarben(fw) {
    return fw.finale.art === 'namen' ? [A_RGB, B_RGB, GOLD] : [GOLD, B_RGB, A_RGB];
  }

  /** Solange niemand etwas tut, steigt ab und zu etwas Kleines auf. */
  function leise(S) {
    if (S.still) return;
    const next = () => {
      S.engine.launch({ x: (Math.random() - 0.5) * S.engine.aspect * 0.7, y: 0.56 + Math.random() * 0.28, feeling: pick(KEYS), size: 0.45 + Math.random() * 0.3 });
      S.plan(3 + Math.random() * 2.5, next);
    };
    S.plan(2.5, next);
  }

  // --------------------------------------------------------- Selbst zünden

  function frei(S) {
    const { engine } = S;
    S.neu();
    engine.lean(0.5);
    S.title('');
    S.bars(0, 0);
    S.pausierbar(false);
    let wahl = pick(KEYS);
    let wo = Math.random();
    const gezuendet = new Set();
    let gefeiert = false;

    const hinweis = () => S.caption('', S.still
      ? 'Gefühl wählen, in den Himmel tippen.'
      : 'Gefühl wählen, in den Himmel tippen. Wer länger hält, zündet größer.');
    hinweis();

    function zeigen() {
      const p = S.panel(`
        <div class="show-chips" role="radiogroup" aria-label="Gefühl wählen">
          ${KEYS.map((k) => `<button type="button" class="show-chip${k === wahl ? ' is-on' : ''}${gezuendet.has(k) ? ' is-lit' : ''}" role="radio" aria-checked="${k === wahl}" data-k="${k}" style="--fc:${FEELINGS[k].css}"><span aria-hidden="true">${FEELINGS[k].emoji}</span>${FEELINGS[k].name}</button>`).join('')}
        </div>
        <div class="show-actions">
          <button type="button" class="btn" data-go="schrift">✍️ Himmelsschrift</button>
          <button type="button" class="btn" data-go="alle">Alles auf einmal</button>
        </div>`);
      p.querySelector('.show-chips').addEventListener('click', (e) => {
        const b = e.target.closest('[data-k]');
        if (!b) return;
        wahl = b.dataset.k;
        p.querySelectorAll('.show-chip').forEach((c) => {
          c.classList.toggle('is-on', c === b);
          c.setAttribute('aria-checked', String(c === b));
        });
        S.caption(`<span>${FEELINGS[wahl].emoji} ${FEELINGS[wahl].name}</span>`, `${FEELINGS[wahl].effekt}.`, FEELINGS[wahl].css);
        wo = (wo + 0.618) % 1; // goldener Schnitt: gut verteilt statt zufällig auf einem Haufen
        schuss(0.2 + wo * 0.6, 0.16 + Math.random() * 0.2, 0.3);
      });
      p.querySelector('.show-actions').addEventListener('click', (e) => {
        const go = e.target.closest('[data-go]')?.dataset.go;
        if (go === 'alle') alles();
        if (go === 'schrift') schreiben();
      });
      const chips = p.querySelector('.show-chips');
      const on = p.querySelector('.is-on');
      chips.scrollLeft = on.offsetLeft - (chips.clientWidth - on.offsetWidth) / 2;
    }

    function schuss(x, y, kraft) {
      raketeNach(S, x, y, kraft, wahl);
      gezuendet.add(wahl);
      S.root.querySelector(`.show-chip[data-k="${wahl}"]`)?.classList.add('is-lit');
      if (gezuendet.size === KEYS.length && !gefeiert) {
        gefeiert = true;
        S.plan(2, () => {
          S.caption('Volles Gefühlsspektrum!', 'Alle acht an einem Abend. Das schafft sonst nur ein Familienessen.', '#e2b45f');
          alles();
        });
      }
    }

    function alles() {
      if (S.still) {
        engine.clear();
        [[-0.25, 0.8], [0.25, 0.78], [0, 0.6]].forEach(([x, y]) => engine.burst({ x: engine.aspect * x, y, feeling: pick(KEYS), size: 0.75 }));
        engine.still(0.8);
        return;
      }
      S.salve(KEYS.slice().sort(() => Math.random() - 0.5), 16, 4.5, { size: 0.9 });
    }

    function schreiben() {
      S.caption('Himmelsschrift', 'Bis zu 28 Zeichen, für alle sichtbar bis zum anderen Ufer.', '#e2b45f');
      const p = S.panel(`
        <form class="show-form">
          <input type="text" maxlength="28" class="setup-name" placeholder="z. B. Ich mag dich" aria-label="Text für den Himmel" autocomplete="off" enterkeyhint="go">
          <button type="submit" class="btn btn--gold">Zünden</button>
          <button type="button" class="btn" data-go="zurueck">Zurück</button>
        </form>`);
      const input = p.querySelector('input');
      input.focus({ preventScroll: true });
      p.querySelector('[data-go]').addEventListener('click', () => { hinweis(); zeigen(); });
      p.querySelector('form').addEventListener('submit', (e) => {
        e.preventDefault();
        const text = input.value.trim();
        if (!text) return;
        input.blur();
        const farbe = [FEELINGS[wahl].c[0], FEELINGS[wahl].c[1], GOLD];
        S.caption('', '');
        zeigen();
        if (S.still) {
          engine.clear();
          engine.write(zeilen(text), { y: 0.68, hold: 30, colors: farbe });
          engine.still(2.4);
          return;
        }
        engine.launch({
          x: 0, y: 0.68, feeling: wahl,
          then: () => engine.write(zeilen(text), { y: 0.68, hold: 5.5, colors: farbe }),
        });
      });
    }

    S.tipp = schuss;
    zeigen();
    return S;
  }

  // -------------------------------------------------------- Gefühls-Duett

  function duettText(S, fa, fb, neu) {
    const d = S.day.feuerwerk.duette[SFPyro.duettKey(fa, fb)];
    S.caption(`${FEELINGS[fa].emoji} + ${FEELINGS[fb].emoji} = ${esc(d.name)}${neu ? ' <em class="show-new">neu im Album</em>' : ''}`, d.text, '#e2b45f');
  }

  function duettZuenden(S, fa, fb) {
    const { engine } = S;
    const d = S.day.feuerwerk.duette[SFPyro.duettKey(fa, fb)];
    engine.lean(0.7);
    const T = engine.duett(fa, fb, {
      y: 0.75,
      onMeet: () => {
        const neu = eintragen(S.day, SFPyro.duettKey(fa, fb));
        S.plan(0.9, () => {
          engine.write([d.name], { y: 0.52, height: 0.15, hold: 4, colors: [[0.86, 0.88, 1]] });
          duettText(S, fa, fb, neu);
        });
      },
    });
    Ton.spirale(T);
    return T;
  }

  function duettBild(S, fa, fb) {
    const { engine } = S;
    const neu = eintragen(S.day, SFPyro.duettKey(fa, fb));
    engine.lean(0.7, true);
    engine.burst({ x: 0, y: 0.72, feeling: fa, size: 1.15 });
    engine.burst({ x: 0, y: 0.73, feeling: fb, size: 0.8 });
    duettText(S, fa, fb, neu);
  }

  function duett(S) {
    const { engine, day } = S;
    const namen = { a: day.a.name, b: day.b.name };
    S.title('');
    S.bars(0, 0);
    S.pausierbar(false);
    S.tipp = null;

    function waehlen(slot, erste) {
      S.neu();
      leise(S);
      S.caption(`${esc(namen[slot])}, was zündest du?`,
        slot === 'a' ? `${namen.b} schaut bitte kurz weg.` : `${namen.a} hat gewählt und verrät nichts.`,
        slot === 'a' ? '#5fc6da' : '#ef7d9c');
      const p = S.panel(`<div class="show-grid">${KEYS.map((k) => `
        <button type="button" class="show-tile" data-k="${k}" style="--fc:${FEELINGS[k].css}"><span aria-hidden="true">${FEELINGS[k].emoji}</span>${FEELINGS[k].name}</button>`).join('')}</div>`);
      p.querySelector('.show-grid').addEventListener('click', (e) => {
        const k = e.target.closest('[data-k]')?.dataset.k;
        if (!k) return;
        if (slot === 'a') weitergeben(k); else lunten(erste, k);
      });
      p.querySelector('button').focus({ preventScroll: true });
    }

    function weitergeben(k) {
      S.caption(`Gewählt. Jetzt ${esc(namen.b)}.`, 'Gerät weiterreichen, unschuldig gucken.', '#5fc6da');
      const b = S.panel(`<div class="show-actions"><button type="button" class="btn btn--gold">${esc(namen.b)} ist bereit</button></div>`).querySelector('button');
      b.addEventListener('click', () => waehlen('b', k));
      b.focus({ preventScroll: true });
    }

    function lunten(ka, kb) {
      S.neu();
      S.caption('Zusammen zünden', 'Beide legen einen Finger auf ihre Lunte. Wer allein ist, drückt eben nacheinander.', '#e2b45f');
      const p = S.panel(`<div class="show-pads">
        <button type="button" class="show-pad show-pad--a" data-s="a"><span aria-hidden="true">🧨</span>${esc(namen.a)}</button>
        <button type="button" class="show-pad show-pad--b" data-s="b"><span aria-hidden="true">🧨</span>${esc(namen.b)}</button>
      </div>`);
      const brennt = { a: 0, b: 0 };
      let gezuendet = false;
      const pads = p.querySelectorAll('.show-pad');
      const an = (pad) => {
        if (gezuendet) return;
        const s = pad.dataset.s;
        const other = s === 'a' ? 'b' : 'a';
        const now = performance.now();
        brennt[s] = now;
        pad.classList.remove('is-lit');
        void pad.offsetWidth;                 // Lunten-Animation neu starten
        pad.classList.add('is-lit');
        if (navigator.vibrate) navigator.vibrate(20);
        if (brennt[other] && now - brennt[other] < 4000) {
          gezuendet = true;
          setTimeout(() => { if (!S.closed) hoch(ka, kb); }, 350);
        } else {
          setTimeout(() => { if (brennt[s] === now && !gezuendet) { brennt[s] = 0; pad.classList.remove('is-lit'); } }, 4000);
        }
      };
      pads.forEach((pad) => {
        pad.addEventListener('pointerdown', (e) => { e.preventDefault(); an(pad); });
        // Tastatur und Vorlesehilfen lösen click ohne Zeiger aus (detail 0)
        pad.addEventListener('click', (e) => { if (e.detail === 0) an(pad); });
        pad.addEventListener('contextmenu', (e) => e.preventDefault());
      });
      pads[0].focus({ preventScroll: true });
    }

    function hoch(ka, kb) {
      S.neu();
      S.panel('');
      S.caption(`${esc(namen.a)}: ${FEELINGS[ka].name} &nbsp;·&nbsp; ${esc(namen.b)}: ${FEELINGS[kb].name}`, '');
      if (S.still) {
        engine.clear();
        duettBild(S, ka, kb);
        engine.still(0.8);
        danach();
        return;
      }
      duettZuenden(S, ka, kb);
      S.plan(5, danach);
    }

    function danach() {
      const n = Object.keys(album(day)).length;
      const p = S.panel(`<div class="show-actions">
        <button type="button" class="btn btn--gold" data-go="noch">Noch ein Duett</button>
        <button type="button" class="btn" data-go="frei">Selbst zünden</button>
        <span class="show-count">${n} von 36 im Album</span></div>`);
      p.querySelector('[data-go="noch"]').addEventListener('click', () => waehlen('a'));
      p.querySelector('[data-go="frei"]').addEventListener('click', () => frei(S));
      S.tipp = S.still ? null : (x, y, kraft) => raketeNach(S, x, y, kraft, pick(KEYS));
    }

    waehlen('a');
    return S;
  }

  // -------------------------------------------------------- Jahreswechsel

  /** Nächster Jahreswechsel nach Gerätezeit. */
  const jahreswechsel = (now = new Date()) => new Date(now.getFullYear() + 1, 0, 1);

  function silvester(day, opts = {}) {
    const S = buildStage(day, { ...opts, label: 'Countdown zum Jahreswechsel' });
    const { engine } = S;
    const ziel = jahreswechsel();
    const jahr = ziel.getFullYear();
    const namen = `${esc(day.a.name)} &amp; ${esc(day.b.name)}`;
    let letzte = null;
    let fertig = false;
    engine.lean(0.5, true);
    S.tipp = S.still ? null : (x, y, kraft) => raketeNach(S, x, y, kraft * 0.5, pick(KEYS));
    S.caption('Der Platz am Steg gehört euch', `Punkt Mitternacht geht das große Feuerwerk hoch. Wer schon mal üben will, tippt in den Himmel.`, '#e2b45f');
    leise(S);

    function uhr() {
      if (S.closed || fertig) return;
      const rest = Math.max(0, ziel - Date.now());
      const sek = Math.ceil(rest / 1000);
      if (rest <= 0) { mitternacht(); return; }
      if (sek === letzte) return;
      letzte = sek;
      const pad = (v) => String(v).padStart(2, '0');
      if (sek > 10 || S.still || engine.einfach) {
        const h = Math.floor(sek / 3600);
        S.title(`<p>${jahr - 1} hat noch</p><div class="show-uhr mono">${h ? `${h}:${pad(Math.floor(sek / 60) % 60)}` : Math.floor(sek / 60)}:${pad(sek % 60)}</div>`);
        if (sek === 60) S.caption('Die letzte Minute', 'Gläser in Reichweite, Lieblingsmensch auch. Alles Weitere übernimmt der Himmel.', '#e2b45f');
      } else {
        if (sek === 10) { S.neu(); engine.clear(); S.title(''); S.caption(namen, 'Laut mitzählen ist Pflicht.', '#e2b45f'); }
        engine.write([String(sek)], { y: 0.7, height: 0.34, width: 0.6, hold: 0.42, sammeln: 0.22, colors: [sek % 2 ? B_RGB : A_RGB] });
      }
      if (sek <= 10) Ton.tick(sek === 1);
    }

    function mitternacht() {
      fertig = true;
      clearInterval(takt);
      S.neu();
      engine.clear();
      S.title('');
      Ton.glocken();
      S.caption(`Frohes neues Jahr, ${namen}!`, 'Jetzt küssen. Das Feuerwerk läuft auch ohne Aufsicht.', '#e2b45f');
      if (S.still || engine.einfach) {
        engine.lean(1, true);
        if (engine.einfach) { engine.burst({ feeling: 'verliebtheit' }); S.title(`<h2>${jahr}</h2>`); }
        engine.write([String(jahr)], { y: 0.7, hold: 60, colors: [GOLD] });
        if (S.still) engine.still(2.4);
        ende();
        return;
      }
      engine.lean(1);
      // Punkt null Uhr muss es knallen, nicht erst, wenn die Raketen oben sind.
      engine.burst({ x: -engine.aspect * 0.2, y: 0.72, feeling: 'stolz', size: 1.1 });
      engine.burst({ x: engine.aspect * 0.22, y: 0.64, feeling: 'geborgenheit', size: 0.9 });
      S.salve(['abenteuerlust', 'lachlust', 'stolz', 'verliebtheit'], 8, 3, { size: 1 });
      S.plan(3.8, () => engine.write([String(jahr)], { y: 0.7, height: 0.4, hold: 7, colors: [GOLD] }));
      S.plan(9, () => S.salve(['geborgenheit', 'uebermut', 'sehnsucht', 'stolz', 'gelassenheit'], 12, 7, { size: 0.95 }));
      S.plan(17.5, () => engine.launch({ x: 0, y: 0.7, feeling: 'verliebtheit', size: 1.4 }));
      S.plan(19.6, () => engine.write(day.feuerwerk.lage ? [day.a.name, `& ${day.b.name}`] : [], { y: 0.68, hold: 7, colors: [A_RGB, B_RGB] }));
      S.plan(22, () => S.salve(KEYS, 24, 14, { size: 0.9 }));
      S.plan(26, ende);
    }

    function ende() {
      const p = S.panel(`<div class="show-actions">
        <button type="button" class="btn btn--gold" data-go="frei">Weiter zünden</button>
        <button type="button" class="btn" data-go="zu">Zum ersten Flunkoskop ${jahr}</button></div>`);
      p.querySelector('[data-go="frei"]').addEventListener('click', () => frei(S));
      p.querySelector('[data-go="zu"]').addEventListener('click', () => S.close());
    }

    const takt = setInterval(uhr, 100);
    S.onCleanup(() => clearInterval(takt));
    uhr();
    return S;
  }

  // ------------------------------------------------------ Karten der Ansichten

  let vorschau = null;

  /** Räumt die laufende Vorschau weg (vor jedem Neuzeichnen der Ansicht). */
  function aufraeumen() {
    if (!vorschau) return;
    vorschau.weg();
    vorschau = null;
  }

  /** Kleine Live-Szene: läuft nur, solange sie zu sehen ist. */
  function vorschauStarten(canvas, day) {
    let engine = null;
    try {
      engine = SFPyro.create(canvas, { ...sceneOptions(day), maxPixels: 3.6e5, fps: 30 });
    } catch (err) {
      console.warn('Sternenflunk-Pyro:', err);
    }
    if (!engine) { canvas.closest('.fw-stage')?.classList.add('is-einfach'); return; }
    const fw = day.feuerwerk;
    engine.measure();
    engine.lean(0.6, true);
    if (reducedMotion()) {
      engine.burst({ x: -engine.aspect * 0.16, y: 0.72, feeling: fw.lage.a.gefuehl, size: 1 });
      engine.burst({ x: engine.aspect * 0.16, y: 0.72, feeling: fw.lage.b.gefuehl, size: 1 });
      engine.still(0.8);
      const neu = () => engine.draw();
      window.addEventListener('resize', neu);
      vorschau = { weg() { window.removeEventListener('resize', neu); engine.destroy(); } };
      return;
    }
    const folge = [fw.lage.a.gefuehl, fw.lage.b.gefuehl, fw.gast.gefuehl];
    let i = 0;
    const next = () => {
      const A = engine.aspect;
      const seite = i % 2 ? 1 : -1;
      engine.launch({ x: seite * A * (0.1 + Math.random() * 0.2), y: 0.68 + Math.random() * 0.12, feeling: folge[i++ % folge.length], size: 0.95, T: 0.8 });
      engine.at(2.6, next);
    };
    engine.at(0.4, next);
    let sichtbar = false;
    const regeln = () => { if (sichtbar && !stage) engine.play(); else engine.pause(); };
    const io = new IntersectionObserver((es) => { sichtbar = es[es.length - 1].isIntersecting; regeln(); }, { threshold: 0.05 });
    io.observe(canvas);
    vorschau = { regeln, weg() { io.disconnect(); engine.destroy(); } };
  }

  const mitVorschau = (opts) => ({
    ...opts,
    onClose: () => { vorschau?.regeln?.(); opts.onClose?.(); },
  });

  function zeigen(art, day, opts = {}) {
    let S;
    const o = mitVorschau(opts);
    if (art === 'show') S = tagesShow(day, o);
    else if (art === 'silvester') S = silvester(day, o);
    else {
      S = buildStage(day, o);
      if (art === 'duett') duett(S); else frei(S);
    }
    vorschau?.regeln?.();
    return S;
  }

  /** Karte „Feuerwerk der Gefühle“ in der gemeinsamen Ansicht. */
  function karte(el, { day, heute, onClose }) {
    const fw = day.feuerwerk;
    const g = (l, name, cls) => `<li class="${cls}"><span class="fw-emo" aria-hidden="true">${FEELINGS[l.gefuehl].emoji}</span>
      <span><strong>${esc(name)}</strong> <span style="color:${FEELINGS[l.gefuehl].css}">${FEELINGS[l.gefuehl].name}</span></span><span class="mono">${de(l.pct)} %</span></li>`;
    const istSilvester = heute && day.date.endsWith('-12-31');
    el.innerHTML = `
      <div class="fw-stage">
        <canvas aria-hidden="true"></canvas>
        <button type="button" class="fw-play" data-fw="${istSilvester ? 'silvester' : 'show'}"><span aria-hidden="true">▶</span>${istSilvester ? 'Platz am Steg nehmen' : 'Feuerwerk starten'}</button>
      </div>
      <div class="fw-body">
        <div class="eyebrow">Feuerwerk der Gefühle · ${heute ? 'heute am See' : esc(day.displayDate)}</div>
        <h3 class="fw-titel">${esc(fw.titel)}</h3>
        ${istSilvester ? '<p class="fw-silvester">Heute Nacht zählt der Himmel herunter: noch <strong class="mono" data-silvester>–</strong> bis zum großen Jahresfeuerwerk.</p>' : ''}
        <ul class="fw-lage">${g(fw.lage.a, day.a.name, 'is-a')}${g(fw.lage.b, day.b.name, 'is-b')}</ul>
        <div class="fw-actions">
          ${istSilvester ? '<button type="button" class="btn" data-fw="show">Tages-Show</button>' : ''}
          <button type="button" class="btn" data-fw="frei">Selbst zünden</button>
          <button type="button" class="btn" data-fw="duett">Gefühls-Duett</button>
        </div>
      </div>`;
    el.addEventListener('click', (e) => {
      const art = e.target.closest('[data-fw]')?.dataset.fw;
      if (art) zeigen(art, day, { onClose });
    });
    vorschauStarten(el.querySelector('canvas'), day);
  }

  /** Karte „Gefühlslage“ in der Einzelansicht. */
  function lage(el, { day, slot }) {
    const l = day.feuerwerk.lage[slot];
    const f = FEELINGS[l.gefuehl];
    el.innerHTML = `
      <div class="eyebrow">Gefühlslage · frisch gemessen</div>
      <div class="lage">
        <span class="lage-emo" style="--fc:${f.css}" aria-hidden="true">${f.emoji}</span>
        <div>
          <h3 class="lage-name" style="color:${f.css}">${f.name} <span class="mono">${de(l.pct)} %</span></h3>
          <p>${esc(l.text)}</p>
        </div>
        <button type="button" class="btn lage-los">Zünden</button>
      </div>`;
    const btn = el.querySelector('.lage-los');
    btn.addEventListener('click', () => {
      if (!SFPyro.salut({ feelings: [l.gefuehl], count: 3 })) {
        SFWidgets.toast(`${f.emoji} ${f.name}: ${f.effekt}.`);
        SFWidgets.confettiBurst(document.getElementById('confetti'), [f.css, '#efeafd', '#e2b45f']);
      }
    });
  }

  /**
   * Karte „Gefühls-Duett“ mit Album in der Spielwiese. Das Album ist eine
   * Dreiecks-Tafel: Zeile und Spalte sind Gefühle, jedes Feld ein Duett.
   */
  function albumKarte(el, { day, onClose }) {
    const alle = day.feuerwerk.duette;
    const gesamt = Object.keys(alle).length;
    let wahl = null;

    const nochmal = (key) => {
      const [x, y] = key.split('+');
      const S = buildStage(day, mitVorschau({ onClose: zu }));
      S.panel('<div class="show-actions"><button type="button" class="btn" data-go="zu">Zurück zum Album</button></div>')
        .querySelector('button').addEventListener('click', () => S.close());
      if (S.still) { duettBild(S, x, y); S.engine.still(0.8); } else S.plan(0.4, () => duettZuenden(S, x, y));
    };

    function detail(mine, n) {
      if (!wahl) {
        return n === 0
          ? '<p>Noch leer. Das erste Duett gibt es auch in der Tages-Show.</p>'
          : (n === gesamt
            ? '<p>Album voll. Die Sternwarte verneigt sich und bestellt neue Seiten.</p>'
            : '<p>Leuchtende Felder antippen und noch einmal anschauen.</p>');
      }
      const [x, y] = wahl.split('+').map((k) => FEELINGS[k]);
      return mine[wahl]
        ? `<h4>${esc(alle[wahl].name)}</h4><p class="album-aus">${x.emoji} ${x.name} + ${y.emoji} ${y.name}</p><p>${esc(alle[wahl].text)}</p>
           <button type="button" class="btn" data-nochmal>Noch einmal zünden</button>`
        : `<h4>Noch unentdeckt</h4><p class="album-aus">${x.emoji} ${x.name} + ${y.emoji} ${y.name}</p><p>Was daraus wird, weiß erst, wer es zündet.</p>`;
    }

    function malen() {
      const mine = album(day);
      const n = Object.keys(alle).filter((k) => mine[k]).length;
      const kopf = (k) => `<span class="album-achse" title="${FEELINGS[k].name}" aria-hidden="true">${FEELINGS[k].emoji}</span>`;
      const feld = (row, col) => {
        const k = SFPyro.duettKey(row, col);
        const label = `${FEELINGS[row].name} und ${FEELINGS[col].name}: ${mine[k] ? alle[k].name : 'noch unentdeckt'}`;
        return `<button type="button" class="album-feld${mine[k] ? ' is-da' : ''}${k === wahl ? ' is-on' : ''}" data-key="${k}" aria-label="${esc(label)}"
          style="--x:${FEELINGS[row].css};--y:${FEELINGS[col].css}"><i></i></button>`;
      };
      el.innerHTML = `
        <div class="eyebrow">Gefühls-Duett · Zündeln zu zweit</div>
        <div class="album-karte">
          <div class="album-text">
            <h3>Zwei Gefühle, eine Rakete</h3>
            <p>Beide wählen geheim, beide zünden zusammen. Was oben herauskommt, hat einen Namen und landet im Album.</p>
            <button type="button" class="btn btn--violet" data-duett>Duett zünden</button>
            <div class="meter">
              <div class="meter-head"><span>Album</span><span class="val">${n} von ${gesamt}</span></div>
              <div class="meter-track"><div class="meter-fill" style="--fill:var(--violet);--w:${(n / gesamt) * 100}%"></div></div>
            </div>
            <div class="album-detail" aria-live="polite">${detail(mine, n)}</div>
          </div>
          <div class="album" role="group" aria-label="Duett-Album">
            ${KEYS.map((row, i) => `${kopf(row)}${KEYS.map((col, j) => (j <= i ? feld(row, col) : '<span></span>')).join('')}`).join('')}
            <span></span>${KEYS.map(kopf).join('')}
          </div>
        </div>`;
    }

    const zu = () => { malen(); onClose?.(); };
    malen();
    el.addEventListener('click', (e) => {
      if (e.target.closest('[data-duett]')) { zeigen('duett', day, { onClose: zu }); return; }
      if (e.target.closest('[data-nochmal]')) { nochmal(wahl); return; }
      const key = e.target.closest('[data-key]')?.dataset.key;
      if (!key) return;
      wahl = key;
      const mine = album(day);
      el.querySelectorAll('.album-feld').forEach((f) => f.classList.toggle('is-on', f.dataset.key === key));
      el.querySelector('.album-detail').innerHTML = detail(mine, Object.keys(mine).length);
    });
  }

  return {
    karte, lage, albumKarte, aufraeumen, zeigen, jahreswechsel,
    offen: () => Boolean(stage),
  };
})();
