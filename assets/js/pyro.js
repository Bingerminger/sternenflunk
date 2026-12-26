/* ============================================================
   Sternenflunk-Pyro (2.3): die Feuerwerks-Maschine.
   WebGL 2, keine Bibliotheken. Jeder Funke folgt einer
   geschlossenen Formel (Startwert + Zeit → Ort), gerechnet wird
   im Vertex-Shader: Schweife sind einfach frühere Zeitpunkte
   derselben Formel. Dadurch sieht eine Rakete auf 60- und
   120-Hz-Geräten gleich aus und lässt sich bei jeder Sekunde
   anhalten (Standbild bei prefers-reduced-motion).

   Welt-Koordinaten: y 0 (unten) … 1 (oben), x um die Mitte,
   Breite = Seitenverhältnis. Unten liegt der See (Horizont HZ).
   ============================================================ */
'use strict';

const SFPyro = (() => {
  const reducedMotion = () =>
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /*
   * Die acht Gefühle. Schlüssel + Reihenfolge = Pyro::GEFUEHLE (lib/Pyro.php),
   * neue Gefühle immer auf beiden Seiten ergänzen.
   * c = Funkenfarben (linear, 0–1), css = Farbe für Oberfläche und Schrift.
   */
  const FEELINGS = {
    verliebtheit: { name: 'Verliebtheit', emoji: '💘', css: '#ff7a9f', effekt: 'Ein Herz, das zweimal schlägt', c: [[1, 0.16, 0.36], [1, 0.52, 0.66]] },
    lachlust: { name: 'Lachlust', emoji: '😂', css: '#ffd35c', effekt: 'Knistert, prustet, platzt noch mal nach', c: [[1, 0.72, 0.12], [1, 0.42, 0.08], [1, 0.93, 0.62]] },
    geborgenheit: { name: 'Geborgenheit', emoji: '🫂', css: '#ffb566', effekt: 'Goldweide, die sich bis zum See hinunterbeugt', c: [[1, 0.55, 0.16], [1, 0.72, 0.34]] },
    abenteuerlust: { name: 'Abenteuerlust', emoji: '🧭', css: '#54d3e8', effekt: 'Kometen in alle Himmelsrichtungen', c: [[0.1, 0.72, 0.95], [0.6, 0.96, 1]] },
    uebermut: { name: 'Übermut', emoji: '🤪', css: '#c09aff', effekt: 'Dreht sich, bis ihm schwindlig wird', c: [[0.56, 0.26, 1], [0.62, 1, 0.24], [1, 0.3, 0.82]] },
    sehnsucht: { name: 'Sehnsucht', emoji: '🌙', css: '#8ea6ff', effekt: 'Ein Planet, der seinen Ring festhält', c: [[0.2, 0.32, 1], [0.7, 0.76, 1]] },
    stolz: { name: 'Stolz', emoji: '👑', css: '#ff8f73', effekt: 'Doppelte Blüte mit Blitzlicht', c: [[1, 0.86, 0.6], [1, 0.16, 0.1]] },
    gelassenheit: { name: 'Gelassenheit', emoji: '🍃', css: '#86e6b6', effekt: 'Glühwürmchen ohne Terminkalender', c: [[0.32, 0.95, 0.56], [0.82, 1, 0.42]] },
  };
  const KEYS = Object.keys(FEELINGS);

  const HZ = 0.355;          // Horizontlinie der Szene
  const UFER = 0.055;        // so weit ist der Steg angehoben: Platz für Bildtexte
  const FLOATS = 12;         // Werte je Funke
  const GOLD = [1, 0.7, 0.3];
  const WHITE = [1, 0.95, 0.88];

  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /** Kleiner xorshift: gleicher Seed, gleiche Show. */
  function seeded(seed) {
    let s = (seed >>> 0) || 0x9e3779b9;
    return () => {
      s ^= s << 13; s >>>= 0;
      s ^= s >>> 17;
      s ^= s << 5; s >>>= 0;
      return s / 4294967296;
    };
  }

  // --------------------------------------------------------------- Effekte

  /*
   * Ein Effekt liefert Funken-Gruppen. Felder einer Gruppe:
   *   mode   0 Flugbahn · 1 Schrift · 2 Rakete · 3 Glühwürmchen
   *   k, g   Luftwiderstand, Schwerkraft
   *   J, dt  Schweif: Anzahl Punkte und zeitlicher Abstand
   *   spin   Drehung · flick Flackern 0–1 · end Zielfarbe
   *   data   je Funke: v1.xy v2.xy | Leben Größe Verzögerung Zufall | rgb Teilungszeit
   */
  function group(opts, sparks) {
    const data = new Float32Array(sparks.length * FLOATS);
    let life = 0;
    sparks.forEach((s, i) => {
      data.set([
        s.v[0], s.v[1], s.w ? s.w[0] : 0, s.w ? s.w[1] : 0,
        s.life, s.size, s.delay || 0, s.seed,
        s.c[0], s.c[1], s.c[2], s.split || 0,
      ], i * FLOATS);
      life = Math.max(life, s.life + (s.delay || 0));
    });
    return {
      mode: 0, k: 2, g: 0.1, J: 8, dt: 0.02, spin: 0, flick: 0, end: null, path: [0, 0, 1, 0],
      ...opts, data, n: sparks.length, life,
    };
  }

  /** Zufälliger Punkt einer Kugelschale, von vorn gesehen. */
  function ball(r) {
    const z = r() * 2 - 1;
    const a = r() * TAU;
    const q = Math.sqrt(1 - z * z);
    return [Math.cos(a) * q, Math.sin(a) * q];
  }

  const pick = (r, list) => list[Math.floor(r() * list.length)];
  const many = (n, fn) => Array.from({ length: Math.round(n) }, (_, i) => fn(i));

  const heartPoint = (a) => {
    const s = Math.sin(a);
    return [s * s * s * 0.98, (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 16.5 + 0.12];
  };

  const EFFECTS = {
    verliebtheit(R, r, c) {
      const k = 2.6;
      const tilt = (r() - 0.5) * 0.36;
      const turn = ([x, y]) => [x * Math.cos(tilt) - y * Math.sin(tilt), x * Math.sin(tilt) + y * Math.cos(tilt)];
      const heart = (n, rad, delay, col, size, life) => many(n, (i) => {
        const p = turn(heartPoint((i / n) * TAU + r() * 0.02));
        const j = rad * (0.97 + r() * 0.06);
        return { v: [p[0] * j * k, p[1] * j * k], life: life + r() * 0.7, size: size * (0.8 + r() * 0.5), delay, seed: r(), c: col };
      });
      return [
        group({ k, g: 0.05, J: 11, dt: 0.02, flick: 0.35, end: [1, 0.45, 0.55] },
          [...heart(210, R * 1.02, 0, c[0], 4.4, 2.1), ...heart(120, R * 0.62, 0.42, c[1], 3.6, 1.9)]),
        group({ k, g: 0.05, J: 4, dt: 0.02, flick: 1 },
          many(60, () => {
            const p = turn(heartPoint(r() * TAU));
            const j = R * Math.sqrt(r()) * 0.9;
            return { v: [p[0] * j * k, p[1] * j * k], life: 1.4 + r() * 1.4, size: 2.2, delay: 0.3 * r(), seed: r(), c: WHITE };
          })),
      ];
    },

    lachlust(R, r, c) {
      const k = 2.3;
      const kids = [];
      many(38, () => {
        const p = ball(r);
        const j = R * (0.62 + r() * 0.3);
        const v = [p[0] * j * k, p[1] * j * k];
        const split = 0.55 + r() * 0.75;
        const col = pick(r, c);
        many(10, () => {
          const q = ball(r);
          const l = R * (0.2 + r() * 0.16) * k;
          kids.push({ v, w: [q[0] * l, q[1] * l], life: split + 0.55 + r() * 0.5, size: 2.9 + r(), seed: r(), c: col, split });
        });
      });
      return [group({ k, g: 0.12, J: 9, dt: 0.017, flick: 1, end: [1, 0.35, 0.1] }, kids)];
    },

    geborgenheit(R, r, c) {
      const k = 1.25;
      return [
        group({ k, g: 0.15, J: 26, dt: 0.05, flick: 0.75, end: [0.9, 0.3, 0.06] }, many(150, () => {
          const p = ball(r);
          const j = R * (0.75 + r() * 0.45);
          return { v: [p[0] * j * k, (p[1] * 0.85 + 0.28) * j * k], life: 3.2 + r() * 1.5, size: 2.8 + r() * 1.3, seed: r(), c: pick(r, c) };
        })),
      ];
    },

    abenteuerlust(R, r, c) {
      const k = 1.15;
      const n = 17;
      return [
        group({ k, g: 0.13, J: 34, dt: 0.026, flick: 0.2, end: [0.1, 0.35, 0.9] }, many(n, (i) => {
          const a = (i / n) * TAU + r() * 0.2;
          const j = R * (1.05 + r() * 0.35);
          return { v: [Math.cos(a) * j * k, (Math.sin(a) + 0.18) * j * k], life: 2.1 + r() * 0.7, size: 7 + r() * 2.5, seed: r(), c: c[i % 2] };
        })),
        group({ k: 2.4, g: 0.08, J: 5, dt: 0.02, flick: 1 }, many(130, () => {
          const p = ball(r);
          const j = R * (0.3 + r() * 0.75) * 2.4;
          return { v: [p[0] * j, p[1] * j], life: 1.3 + r() * 1.4, size: 2.3, delay: r() * 0.25, seed: r(), c: WHITE };
        })),
      ];
    },

    uebermut(R, r, c) {
      const k = 1.9;
      const arms = 5;
      const dir = r() < 0.5 ? -1 : 1;
      return [group({ k, g: 0.05, J: 17, dt: 0.024, spin: 3.6 * dir, flick: 0.5 }, many(270, (i) => {
        const arm = i % arms;
        const q = Math.sqrt(r());
        const a = (arm / arms) * TAU + q * 1.5 * dir + (r() - 0.5) * 0.2;
        const j = R * (0.18 + q * 0.95);
        return { v: [Math.cos(a) * j * k, Math.sin(a) * j * k], life: 1.9 + r() * 0.8, size: 3.1 + r(), seed: r(), c: c[arm % c.length] };
      }))];
    },

    sehnsucht(R, r, c) {
      const k = 2;
      const tilt = -0.42 + (r() - 0.5) * 0.5;
      return [
        group({ k, g: 0.022, J: 8, dt: 0.03, flick: 0.15, end: [0.3, 0.2, 0.9] }, many(190, (i) => {
          const a = (i / 190) * TAU;
          const x = Math.cos(a) * 1.14;
          const y = Math.sin(a) * 0.31;
          const j = R * (0.97 + r() * 0.08);
          return { v: [(x * Math.cos(tilt) - y * Math.sin(tilt)) * j * k, (x * Math.sin(tilt) + y * Math.cos(tilt)) * j * k], life: 2.6 + r() * 1.1, size: 3.3, delay: 0.12, seed: r(), c: c[1] };
        })),
        group({ k, g: 0.022, J: 6, dt: 0.025, flick: 0.2, end: [0.42, 0.24, 1] }, many(170, () => {
          const p = ball(r);
          const j = R * 0.52;
          return { v: [p[0] * j * k, p[1] * j * k], life: 2.4 + r() * 1.1, size: 3.4 + r(), seed: r(), c: c[0] };
        })),
      ];
    },

    stolz(R, r, c) {
      const k = 2.2;
      const flower = (n, rad, col, size, delay) => many(n, () => {
        const p = ball(r);
        const j = rad * (0.94 + r() * 0.1);
        return { v: [p[0] * j * k, p[1] * j * k], life: 1.9 + r() * 0.9, size: size + r(), delay, seed: r(), c: col };
      });
      return [
        group({ k, g: 0.08, J: 14, dt: 0.024, flick: 1, end: [1, 0.3, 0.12] }, flower(230, R * 1.12, c[0], 3.3, 0)),
        group({ k, g: 0.08, J: 7, dt: 0.02, flick: 0.6 }, flower(130, R * 0.56, c[1], 3.6, 0.1)),
      ];
    },

    gelassenheit(R, r, c) {
      return [group({ mode: 3, k: 0.95, g: -0.014, J: 9, dt: 0.055, flick: 0 }, many(130, () => {
        const p = ball(r);
        const j = R * (0.35 + r() * 0.95) * 0.95;
        return { v: [p[0] * j, p[1] * j], life: 3.8 + r() * 2, size: 4 + r() * 2.4, delay: r() * 0.4, seed: r(), c: pick(r, c) };
      }))];
    },
  };

  /** Goldener Ring: Zündsignal für Duett und Finale. */
  function ringGroup(R, r) {
    const k = 2.4;
    return group({ k, g: 0.03, J: 10, dt: 0.02, flick: 0.4 }, many(150, (i) => {
      const a = (i / 150) * TAU;
      return { v: [Math.cos(a) * R * 1.5 * k, Math.sin(a) * R * 1.5 * k], life: 1.3 + r() * 0.4, size: 3, seed: r(), c: GOLD };
    }));
  }

  /** Aufstieg: ein heller Kopf, der Funken verliert. dx/dy = Weg zum Ziel. */
  function rocketGroup(dx, dy, T, wobble, col, r) {
    const sparks = many(90, () => ({
      v: [(r() - 0.5) * 0.05, -r() * 0.04], life: 0.35 + r() * 0.6, size: 1.7 + r() * 1.3,
      delay: Math.sqrt(r()) * T, seed: r(), c: GOLD,
    }));
    sparks.push({ v: [0, 0], life: T, size: 6.5, delay: 0, seed: 0.5, c: col, split: -1 });
    return group({ mode: 2, k: 2, g: 0.09, J: 9, dt: 0.014, flick: 0.7, path: [dx, dy, T, wobble] }, sparks);
  }

  // ---------------------------------------------------------- Funkenschrift

  /**
   * Text → Punkte. Zeichnet die Zeilen in eine unsichtbare Leinwand und
   * verteilt die Funken gleichmäßig auf die Buchstaben. Liefert Punkte in
   * Welt-Einheiten um den Mittelpunkt.
   */
  function textPoints(lines, maxW, maxH, budget, r) {
    const S = 120;
    const c = document.createElement('canvas');
    const x = c.getContext('2d', { willReadFrequently: true });
    const font = `italic 700 ${S}px Palatino, "Palatino Linotype", "Book Antiqua", Georgia, serif`;
    x.font = font;
    const widths = lines.map((l) => Math.max(1, x.measureText(l).width));
    // Jede Zeile bekommt ihre eigene Größe, höchstens 1,6-mal so groß wie die kleinste.
    const min = Math.min(...widths.map((w) => 1 / w));
    const sizes = widths.map((w) => Math.min(1 / w, min * 1.6));
    const ref = Math.max(...sizes);
    const scale = sizes.map((s) => s / ref);
    const LH = 1.08;
    const heights = scale.map((s) => S * LH * s);
    const pad = S * 0.4;
    c.width = Math.ceil(Math.max(...widths.map((w, i) => w * scale[i])) + pad * 2);
    c.height = Math.ceil(heights.reduce((a, b) => a + b, 0) + pad);
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillStyle = '#fff';
    let top = pad / 2;
    const bands = [];
    lines.forEach((l, i) => {
      x.font = font.replace(`${S}px`, `${S * scale[i]}px`);
      x.fillText(l, c.width / 2, top + heights[i] / 2);
      bands.push([top, top + heights[i]]);
      top += heights[i];
    });

    const px = x.getImageData(0, 0, c.width, c.height).data;
    const hits = [];
    for (let py = 0; py < c.height; py += 2) {
      for (let qx = 0; qx < c.width; qx += 2) {
        if (px[(py * c.width + qx) * 4 + 3] > 120) hits.push([qx, py]);
      }
    }
    // Gleichmäßig ausdünnen: Raster mit Versatz statt blindem Zufall
    const step = Math.max(1, hits.length / budget);
    const f = Math.min(maxW / c.width, maxH / c.height);
    const out = [];
    out.em = S * f * Math.min(...scale);
    for (let i = r() * step; i < hits.length; i += step) {
      const [qx, py] = hits[Math.floor(i)];
      const line = Math.max(0, bands.findIndex(([a, b]) => py >= a && py < b));
      out.push({
        x: (qx + (r() - 0.5) * 2 - c.width / 2) * f,
        y: -(py + (r() - 0.5) * 2 - c.height / 2) * f,
        line,
      });
    }
    return out;
  }

  // --------------------------------------------------------------- Shader

  const VS_SPARK = `#version 300 es
  precision highp float;
  layout(location=0) in vec4 aV; layout(location=1) in vec4 aM; layout(location=2) in vec4 aC;
  uniform float uT; uniform vec2 uP; uniform vec4 uF; uniform vec4 uQ; uniform vec4 uEnd;
  uniform vec4 uPath; uniform vec3 uView; uniform vec2 uHold;
  out vec3 vCol;
  float hash(float n){ return fract(sin(n*91.3458)*47453.5453); }
  vec2 drift(vec2 v,float t){ return v*(1.-exp(-uF.x*t))/uF.x; }
  vec2 fall(float t){ float k=uF.x; return vec2(0.,-uF.y)*(t/k-(1.-exp(-k*t))/(k*k)); }
  vec2 weg(float e){
    float q=clamp(e/uPath.z,0.,1.); float s=1.-(1.-q)*(1.-q);
    vec2 n=normalize(vec2(-uPath.y,uPath.x)+1e-5);
    return uPath.xy*s+n*uPath.w*sin(q*15.7)*(1.-q)*.9;
  }
  vec2 ort(float t){
    if(uQ.x<.5){
      vec2 p=aC.w>0.? drift(aV.xy,min(t,aC.w))+drift(aV.zw,max(t-aC.w,0.)) : drift(aV.xy,t);
      float a=uQ.y*(1.-exp(-1.3*t)); float c=cos(a),s=sin(a);
      return mat2(c,s,-s,c)*p+fall(t);
    }
    if(uQ.x<1.5){
      float e=1.-pow(1.-min(t/uHold.y,1.),4.);
      vec2 p=aV.xy*e+vec2(sin(t*2.1+aM.w*40.),cos(t*1.7+aM.w*60.))*.0016;
      float f=max(t-uHold.x-aM.w*uHold.y,0.);
      return p+vec2((aM.w-.5)*.12*f,-.09*f*f);
    }
    if(uQ.x<2.5){
      if(aC.w<0.) return weg(t);
      return weg(aM.z)+drift(aV.xy,t)+fall(t);
    }
    vec2 w=vec2(sin(t*(.8+aM.w)+aM.w*41.),cos(t*(.7+aM.w*.8)+aM.w*77.))*.022*min(t,1.);
    return drift(aV.xy,t)+fall(t)+w;
  }
  void main(){
    float age=uT-aM.z; float j=float(gl_VertexID); float tj=age-j*uF.z;
    float q=age/aM.x;
    if(age<0.||q>1.||tj<0.){ gl_Position=vec4(3.,3.,0.,1.); gl_PointSize=1.; vCol=vec3(0.); return; }
    vec2 p=uP+ort(tj);
    float tail=j/uF.w;
    float hell=(1.-smoothstep(.5,1.,q))*pow(1.-tail,1.7);
    hell*=1.+1.5*exp(-age*9.);
    float fl=.25+1.5*step(.45,hash(floor(uT*21.+aM.w*97.)+aM.w*13.));
    hell*=mix(1.,fl,uQ.z*smoothstep(.3,.75,q));
    if(uQ.x<.5&&aC.w>0.&&tj<aC.w) hell*=.16;
    if(uQ.x>2.5) hell*=.25+1.1*pow(.5+.5*sin(uT*(2.+aM.w*2.5)+aM.w*60.),3.);
    if(uQ.x>.5&&uQ.x<1.5) hell*=(.12+.88*smoothstep(.1,.55,tj/uHold.y))*(.62+.5*sin(uT*7.+aM.w*80.)*sin(uT*3.1+aM.w*30.));
    vec3 c=mix(aC.rgb,uEnd.rgb,uEnd.a*smoothstep(.35,.95,q));
    c=mix(c,vec3(1.,.96,.9),.75*exp(-age*7.));
    c=mix(c,vec3(1.,.95,.9),.28*(1.-tail)*(1.-q));
    float px=aM.y*uView.y/900.*uView.z*(1.-.55*tail);
    float klein=min(px/1.6,1.);
    vCol=c*hell*klein*klein*1.35;
    gl_PointSize=max(px,1.6)*1.6;
    gl_Position=vec4(p.x/(uView.x*.5),p.y*2.-1.,0.,1.);
  }`;

  const FS_SPARK = `#version 300 es
  precision mediump float; in vec3 vCol; out vec4 o;
  void main(){ vec2 d=gl_PointCoord-.5; float a=max(0.,1.-dot(d,d)*4.); o=vec4(vCol*a*a,1.); }`;

  const VS_QUAD = `#version 300 es
  out vec2 uv; void main(){ vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.); uv=p*.5+.5; gl_Position=vec4(p,0.,1.); }`;

  const FS_BLUR = `#version 300 es
  precision mediump float; in vec2 uv; out vec4 o; uniform sampler2D uTex; uniform vec2 uDir;
  void main(){
    vec3 c=texture(uTex,uv).rgb*.2042;
    c+=(texture(uTex,uv+uDir*1.4).rgb+texture(uTex,uv-uDir*1.4).rgb)*.3040;
    c+=(texture(uTex,uv+uDir*3.3).rgb+texture(uTex,uv-uDir*3.3).rgb)*.0938;
    o=vec4(c,1.);
  }`;

  const FS_DOWN = `#version 300 es
  precision mediump float; in vec2 uv; out vec4 o; uniform sampler2D uTex; uniform vec2 uDir;
  void main(){ vec3 c=vec3(0.);
    for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++) c+=texture(uTex,uv+vec2(x,y)*uDir*.42).rgb*(x==0?2.:1.)*(y==0?2.:1.);
    o=vec4(c/16.,1.); }`;

  /* Auflage über der Seite: reines Licht (Alpha 0 = additiv, vormultipliziert). */
  const FS_OVER = `#version 300 es
  precision mediump float; in vec2 uv; out vec4 o; uniform sampler2D uFx,uB1,uB2;
  void main(){
    vec3 c=texture(uFx,uv).rgb+texture(uB1,uv).rgb*.75+texture(uB2,uv).rgb*.6;
    c=1.-exp(-c*1.5); o=vec4(c,max(c.r,max(c.g,c.b))*.35);
  }`;

  /* Die Szene: Himmel, Mond, Berge, Dorf am Ufer, See mit Spiegelung, Steg. */
  const FS_SCENE = `#version 300 es
  precision highp float; in vec2 uv; out vec4 o;
  uniform sampler2D uFx,uB1,uB2,uSil;
  uniform vec4 uS;        // Seitenverhältnis, Höhe in px, Zeit, Einblendung
  uniform vec4 uL[8]; uniform vec3 uLc[8];
  uniform vec4 uMond;     // x, y, Beleuchtung 0–1, zunehmend ±1
  uniform vec3 uSilR;     // Breite, Höhe, sichtbar
  uniform vec3 uTon;
  const float HZ=${HZ.toFixed(3)},UF=${UFER.toFixed(3)};
  float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
  float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
  float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*n2(p); p=p*2.03+7.1; a*=.5; } return s; }
  vec3 licht(vec2 p){ vec2 q=vec2(p.x/uS.x+.5,p.y);
    if(q.y>1.||q.x<0.||q.x>1.) return vec3(0.);
    vec3 k=texture(uB1,q).rgb*.85+texture(uB2,q).rgb*.8;
    return texture(uFx,q).rgb+k/(1.+.55*max(k.r,max(k.g,k.b))); }
  vec3 blitz(vec2 p,float s){ vec3 c=vec3(0.);
    for(int i=0;i<8;i++){ if(uL[i].z<.004) continue; vec2 d=p-uL[i].xy; c+=uLc[i]*uL[i].z/(1.+dot(d,d)*s); }
    return c/(1.+.7*max(c.r,max(c.g,c.b))); }

  vec3 himmel(vec2 p,float fein){
    float y=clamp((p.y-HZ)/(1.-HZ),0.,1.);
    vec3 c=mix(vec3(.062,.034,.135),vec3(.010,.007,.036),smoothstep(0.,.8,y));
    c+=vec3(.125,.038,.090)*exp(-y*8.5);
    float q=fbm(vec2(p.x*1.5+uS.z*.012,p.y*2.2-uS.z*.008));
    c+=uTon*.10*smoothstep(.42,.8,q)*smoothstep(.02,.35,y)*(1.-y*.55);
    if(fein>.5){
      vec2 g=p*vec2(74.); vec2 id=floor(g); float h=h21(id);
      if(h>.84){ vec2 f=(fract(g)-.5-(vec2(h21(id+3.),h21(id+9.))-.5)*.7)/74.;
        float gr=pow(h21(id+17.),5.); float r=max(.0011+.0011*gr,.9/uS.y); float s=exp(-dot(f,f)/(r*r));
        float tw=.6+.4*sin(uS.z*(.5+h21(id+1.)*2.4)+h*900.);
        c+=mix(vec3(.72,.8,1.),vec3(1.,.84,.6),h21(id+5.))*s*tw*(.22+1.1*gr)*smoothstep(0.,.16,y); }
      vec2 m=(p-uMond.xy)/.026; float d=length(m);
      c+=vec3(.95,.86,.66)*.045/(.35+d*d*.35);
      if(d<1.05){ float tb=(1.-2.*uMond.z)*sqrt(max(0.,1.-m.y*m.y)); float hell=smoothstep(-.09,.09,m.x*uMond.w-tb);
        float fleck=.78+.3*fbm(m*2.2+4.); c=mix(c,vec3(1.,.93,.78)*(.05+1.25*hell*fleck),smoothstep(1.04,.96,d)); }
    }
    float rauch=.25+1.15*fbm(p*3.4+vec2(uS.z*.03,-uS.z*.012));
    c+=blitz(p,16.)*rauch*.34;
    return c;
  }
  vec3 szene(vec2 p,float fein){
    vec3 c=himmel(p,fein);
    float x=p.x+1.7;
    float b1=HZ+.030+.085*fbm(vec2(x*2.1,1.))-.012*abs(p.x);
    float b2=HZ+.006+.040*fbm(vec2(x*4.3,7.))+.0045*n2(vec2(x*95.,3.));
    float fern=smoothstep(.0022,-.0022,p.y-b1), nah=smoothstep(.0016,-.0016,p.y-b2);
    vec3 bl=blitz(p,9.);
    c=mix(c,vec3(.026,.017,.066)+bl*.055*(.4+smoothstep(.05,0.,b1-p.y)*1.6),fern);
    c=mix(c,vec3(.009,.006,.026)+bl*.014,nah);
    vec2 g=vec2(x*52.,0.); float id=floor(g.x); float h=h21(vec2(id,2.));
    if(h>.80){ vec2 f=vec2(fract(g.x)-.5,(p.y-HZ-.004-.009*h21(vec2(id,8.)))*52.);
      c+=vec3(1.,.62,.24)*.9*exp(-dot(f,f)*46.)*(.75+.25*sin(uS.z*1.3+h*50.)); }
    return c;
  }
  void main(){
    vec2 p=vec2((uv.x-.5)*uS.x,uv.y); vec3 c;
    if(p.y>HZ){ c=szene(p,1.)+licht(p); }
    else{
      float d=HZ-p.y,z=d/HZ,pz=1./(z+.055);
      float w=(n2(vec2(p.x*5.*pz*.55,pz*3.4+uS.z*.8))-.5)+.55*(n2(vec2(p.x*13.*pz*.55,pz*9.-uS.z*1.15))-.5);
      vec2 r=vec2(p.x+w*.075*(.12+z),HZ+d*1.75+w*.12*(.06+z));
      c=szene(r,0.)*mix(vec3(.62,.66,.9),vec3(.30,.32,.52),z);
      vec3 l=vec3(0.); float st=.016+.05*z;
      for(int i=0;i<6;i++){ float f=float(i)-2.5; l+=licht(vec2(r.x+w*.02*f,r.y+f*st)); }
      c+=l/6.*mix(.95,.55,z);
      c+=blitz(vec2(p.x,HZ+d*1.4),26.)*.16*smoothstep(.12,.55,w+.25);
      c+=vec3(.95,.86,.66)*.10*exp(-pow((p.x-uMond.x)*(16.-9.*z),2.))*smoothstep(.1,.5,w+.12);
      c+=vec3(.06,.03,.08)*exp(-z*26.);
    }
    if(uSilR.z>.5){
      vec2 q=vec2(p.x/uSilR.x+.5,p.y/uSilR.y);
      if(q.x>0.&&q.x<1.&&q.y<1.){
        vec4 m=texture(uSil,vec2(q.x,1.-q.y));
        vec2 dir=vec2(0.,.35); vec3 lc=vec3(0.);
        for(int i=0;i<8;i++){ if(uL[i].z<.004) continue; vec2 v=uL[i].xy-p; float g=uL[i].z/(1.+dot(v,v)*3.); dir+=normalize(v)*g; lc+=uLc[i]*g; }
        dir=normalize(dir)*.0042; vec2 e=vec2(dir.x/uSilR.x,dir.y/uSilR.y);
        float rand=clamp(m.r-texture(uSil,vec2(q.x+e.x,1.-q.y-e.y)).r,0.,1.);
        vec2 lv=vec2(p.x-.096,(p.y-.168-UF)*1.9); float warm=1./(1.+dot(lv,lv)*420.);
        vec3 s=vec3(.0075,.005,.021)+m.g*(vec3(.026,.020,.052)+lc*.16+vec3(.30,.15,.045)*warm)+rand*(lc*2.1+vec3(.045,.04,.10)+vec3(.30,.15,.05)*warm)
          +vec3(1.,.56,.2)*m.b*(1.5+.12*sin(uS.z*7.)*sin(uS.z*3.1))+vec3(.05,.022,.006)*warm;
        c=mix(c,s,m.r);
      }
      vec2 la=p-vec2(.096,.212+UF); c+=vec3(1.,.5,.16)*(.20*exp(-dot(la,la)*1500.)+.045*exp(-dot(la,la)*140.));
    }
    c=1.-exp(-c*1.75);
    float v=length((uv-vec2(.5,.52))*vec2(.9,1.05)); c*=1.-.42*smoothstep(.35,.95,v);
    c+=(h21(gl_FragCoord.xy+fract(uS.z)*61.)-.5)/170.;
    o=vec4(c*uS.w,1.);
  }`;

  // ------------------------------------------------- Steg mit zwei Gestalten

  /**
   * Schattenriss für den Shader: R = Maske, G = Plankenkanten, B = warmes
   * Laternenlicht. lean 0–1: wie nah sich die Köpfe kommen. hats: Wintermützen.
   */
  function drawJetty(c, { lean, hats }) {
    const W = c.width;
    const H = c.height;
    const x = c.getContext('2d');
    // Zeichenraum: 520 × 415 Einheiten zu je 0,001 Welt, y nach oben; der Steg
    // liegt um UFER höher, seine Planken laufen unten aus dem Bild.
    const U = UFER * 1000;
    x.setTransform(W / 520, 0, 0, -H / 415, W / 2, H - (U * H) / 415);
    x.clearRect(-260, -U, 520, 415);
    const R = '#ff0000';

    // Pfähle und Deck
    x.fillStyle = R;
    for (const [px, w, h] of [[-96, 11, 182], [96, 11, 182], [-150, 15, 92], [150, 15, 92]]) {
      x.beginPath(); x.roundRect(px - w / 2, -20, w, h + 20, 3); x.fill();
    }
    x.beginPath(); x.moveTo(-88, 160); x.lineTo(88, 160); x.lineTo(236, -U - 5); x.lineTo(-236, -U - 5); x.closePath(); x.fill();
    // Plankenkanten (nur G zusätzlich zu R ⇒ gelb gezeichnet)
    x.lineCap = 'butt';
    for (let i = 0; i < 10; i++) {
      const q = (i / 10) ** 1.5;
      const y = 157 - q * (160 + U);
      const half = 87 + q * 146;
      x.strokeStyle = `rgb(255,${Math.round(200 - q * 90)},0)`;
      x.lineWidth = 1 + q * 2.4;
      x.beginPath(); x.moveTo(-half, y); x.lineTo(half, y); x.stroke();
    }

    // Laterne am rechten Pfahl
    x.fillStyle = R;
    x.beginPath(); x.roundRect(93, 178, 6, 26, 2); x.fill();
    x.fillStyle = 'rgb(255,120,255)';
    x.beginPath(); x.roundRect(86, 200, 20, 25, 5); x.fill();
    x.fillStyle = R;
    x.beginPath(); x.moveTo(82, 224); x.lineTo(110, 224); x.lineTo(96, 236); x.closePath(); x.fill();

    // Zwei Menschen von hinten, nebeneinander auf der Kante
    const rim = (g, w) => { x.strokeStyle = `rgb(255,${g},0)`; x.lineWidth = w; x.stroke(); };
    const body = (bx, w, h, tilt, line = 0) => {
      x.save(); x.translate(bx, 156); x.rotate(tilt);
      x.beginPath();
      x.moveTo(-w * 0.62, 0);
      x.bezierCurveTo(-w * 0.72, h * 0.35, -w * 0.62, h * 0.72, -w * 0.5, h * 0.84);
      x.bezierCurveTo(-w * 0.36, h * 0.98, -w * 0.18, h, 0, h);
      x.bezierCurveTo(w * 0.18, h, w * 0.36, h * 0.98, w * 0.5, h * 0.84);
      x.bezierCurveTo(w * 0.62, h * 0.72, w * 0.72, h * 0.35, w * 0.62, 0);
      x.closePath(); x.fill();
      if (line) rim(line, 1.6);
      x.restore();
    };
    const head = (hx, hy, r, tilt, hat) => {
      x.save(); x.translate(hx, hy); x.rotate(tilt);
      x.beginPath(); x.roundRect(-r * 0.42, -r * 1.5, r * 0.84, r * 1.2, 3); x.fill();
      x.beginPath(); x.ellipse(0, 0, r * 0.88, r * 1.04, 0, 0, TAU); x.fill(); rim(110, 1.3);
      if (hat) {
        x.beginPath(); x.ellipse(0, r * 0.3, r * 1.04, r * 0.98, 0, 0, Math.PI); x.fill();
        x.beginPath(); x.roundRect(-r * 1.1, r * 0.06, r * 2.2, r * 0.46, r * 0.2); x.fill(); rim(170, 1.4);
        for (let i = -4; i <= 4; i++) {
          x.beginPath(); x.moveTo(i * r * 0.23, r * 0.1); x.lineTo(i * r * 0.23, r * 0.48); rim(80, 1);
        }
        x.beginPath(); x.arc(0, r * 1.44, r * 0.32, 0, TAU); x.fill(); rim(150, 1.3);
      }
      x.restore();
    };
    x.fillStyle = R;
    const e = lean;
    body(-27, 47, 80, -0.03 - e * 0.04, 90);
    body(27 - e * 5, 41, 72, 0.03 + e * 0.12, 130);
    // Arm um die Schulter, sobald sie zusammenrücken
    if (e > 0.02) {
      x.lineCap = 'round';
      const arm = (w, col) => {
        x.strokeStyle = col;
        x.lineWidth = w;
        x.beginPath(); x.moveTo(-22, 214);
        x.quadraticCurveTo(6 + e * 8, 208 + e * 6, 8 + e * 32, 200 - e * 4); x.stroke();
      };
      arm(13.5, 'rgb(255,130,0)');
      arm(11, R);
    }
    head(-26 + e * 3, 256, 20, -e * 0.13, hats);
    head(26 - e * 13, 246 - e * 3, 18.5, 0.02 + e * 0.36, hats);
  }

  // -------------------------------------------------------------- Maschine

  function compile(gl, vs, fs) {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src.trim());
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) {
        throw new Error(`Shader: ${gl.getShaderInfoLog(s)}`);
      }
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) {
      throw new Error(`Programm: ${gl.getProgramInfoLog(p)}`);
    }
    const u = {};
    const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0;
    for (let i = 0; i < n; i++) {
      const name = gl.getActiveUniform(p, i).name;
      u[name.replace('[0]', '')] = gl.getUniformLocation(p, name);
    }
    return { p, u };
  }

  /**
   * Erzeugt eine Bühne auf der Leinwand. Liefert null, wenn das Gerät kein
   * WebGL 2 kann — die Aufrufer zeigen dann ihre Texte ohne Feuerwerk.
   *
   * overlay: nur Funken, durchsichtig über der Seite · maxPixels/fps: Sparmodus
   * moon: { k: 0–1, waxing } · hats: Mützen · onEvent(art, info): 'start' | 'burst'
   */
  function create(canvas, { overlay = false, maxPixels = 1.7e6, fps = 0, moon = null, hats = false, tint = [0.35, 0.2, 0.9], onEvent = null, onIdle = null } = {}) {
    const gl = canvas.getContext('webgl2', {
      alpha: overlay, premultipliedAlpha: true, antialias: false, depth: false, stencil: false,
      powerPreference: 'high-performance', preserveDrawingBuffer: false,
    });
    if (!gl) return null;

    let G = null;            // GL-Objekte (nach Kontextverlust neu gebaut)
    let shells = [];         // aktive Funken-Gruppen
    let lights = [];
    let queue = [];          // zeitgesteuerte Aufrufe { t, fn }
    let clock = 0;
    let last = null;
    let raf = null;
    let quality = 1;
    let slow = 0;
    let dead = false;
    let pose = { lean: 0, target: 0 };
    let fade = overlay ? 1 : 0;
    let lastFlash = -9;
    let A = 1;
    const sil = overlay ? null : document.createElement('canvas');
    if (sil) { sil.width = 1040; sil.height = 830; }

    function tex(w, h, fmt) {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, fmt.i, w, h, 0, gl.RGBA, fmt.t, null);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      const f = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
      return { t, f, w, h, ok };
    }

    function build() {
      const half = gl.getExtension('EXT_color_buffer_half_float') || gl.getExtension('EXT_color_buffer_float');
      G = {
        spark: compile(gl, VS_SPARK, FS_SPARK),
        blur: compile(gl, VS_QUAD, FS_BLUR),
        down: compile(gl, VS_QUAD, FS_DOWN),
        out: compile(gl, VS_QUAD, overlay ? FS_OVER : FS_SCENE),
        fmt: half ? { i: gl.RGBA16F, t: gl.HALF_FLOAT } : { i: gl.RGBA8, t: gl.UNSIGNED_BYTE },
        empty: gl.createVertexArray(),
        targets: null, w: 0, h: 0, sil: null,
      };
      shells.forEach((s) => { s.vao = null; });
      if (sil) {
        G.sil = gl.createTexture();
        paintJetty();
      }
    }

    function paintJetty() {
      drawJetty(sil, { lean: pose.lean, hats });
      gl.bindTexture(gl.TEXTURE_2D, G.sil);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sil);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    }

    function fit() {
      const cw = canvas.clientWidth || 1;
      const ch = canvas.clientHeight || 1;
      A = cw / ch;
      let s = Math.min(2, window.devicePixelRatio || 1);
      s = Math.min(s, Math.sqrt(maxPixels / (cw * ch))) * quality;
      const w = Math.max(2, Math.round(cw * s));
      const h = Math.max(2, Math.round(ch * s));
      if (G.targets && G.w === w && G.h === h) return;
      canvas.width = w;
      canvas.height = h;
      if (G.targets) Object.values(G.targets).forEach((t) => { gl.deleteTexture(t.t); gl.deleteFramebuffer(t.f); });
      const make = () => ({
        fx: tex(w, h, G.fmt),
        a: tex(Math.ceil(w / 3), Math.ceil(h / 3), G.fmt), b: tex(Math.ceil(w / 3), Math.ceil(h / 3), G.fmt),
        c: tex(Math.ceil(w / 11), Math.ceil(h / 11), G.fmt), d: tex(Math.ceil(w / 11), Math.ceil(h / 11), G.fmt),
      });
      G.targets = make();
      if (!G.targets.fx.ok && G.fmt.t !== gl.UNSIGNED_BYTE) {
        G.fmt = { i: gl.RGBA8, t: gl.UNSIGNED_BYTE };
        G.targets = make();
      }
      G.w = w; G.h = h;
    }

    function upload(s) {
      s.vao = gl.createVertexArray();
      s.buf = gl.createBuffer();
      gl.bindVertexArray(s.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, s.buf);
      gl.bufferData(gl.ARRAY_BUFFER, s.data, gl.STATIC_DRAW);
      for (let i = 0; i < 3; i++) {
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i, 4, gl.FLOAT, false, FLOATS * 4, i * 16);
        gl.vertexAttribDivisor(i, 1);
      }
    }

    function pass(prog, src, dst, dx, dy) {
      gl.useProgram(prog.p);
      gl.uniform1i(prog.u.uTex, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, dst.f);
      gl.viewport(0, 0, dst.w, dst.h);
      gl.bindTexture(gl.TEXTURE_2D, src.t);
      gl.uniform2f(prog.u.uDir, dx, dy);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    function draw() {
      if (gl.isContextLost()) return;
      fit();
      const { fx, a, b, c, d } = G.targets;

      // 1. Funken, additiv
      gl.bindFramebuffer(gl.FRAMEBUFFER, fx.f);
      gl.viewport(0, 0, fx.w, fx.h);
      gl.clearColor(0, 0, 0, 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.useProgram(G.spark.p);
      const u = G.spark.u;
      gl.uniform3f(u.uView, A, G.h, clamp(0.78 + 0.3 / Math.max(A, 0.6), 0.9, 1.25));
      for (const s of shells) {
        const t = clock - s.t0;
        if (t < 0) continue;
        if (!s.vao) upload(s);
        gl.bindVertexArray(s.vao);
        gl.uniform1f(u.uT, t);
        gl.uniform2f(u.uP, s.x, s.y);
        gl.uniform4f(u.uF, s.k, s.g, s.dt, s.J);
        gl.uniform4f(u.uQ, s.mode, s.spin, s.flick, 0);
        gl.uniform4f(u.uEnd, ...(s.end || [0, 0, 0]), s.end ? 0.85 : 0);
        gl.uniform4f(u.uPath, ...s.path);
        gl.uniform2f(u.uHold, s.hold || 0, s.sammeln || 1.15);
        gl.drawArraysInstanced(gl.POINTS, 0, s.J, s.n);
      }
      gl.disable(gl.BLEND);

      // 2. Lichthof in zwei Größen
      gl.bindVertexArray(G.empty);
      gl.activeTexture(gl.TEXTURE0);
      const soft = (p, q, r) => { pass(G.blur, p, q, r / p.w, 0); pass(G.blur, q, p, 0, r / p.h); };
      pass(G.down, fx, a, 1 / a.w, 1 / a.h);
      soft(a, b, 1);
      pass(G.down, a, c, 1 / c.w, 1 / c.h);
      soft(c, d, 1);
      soft(c, d, 1.9);

      // 3. Alles zusammen
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, G.w, G.h);
      gl.useProgram(G.out.p);
      const o = G.out.u;
      [[fx.t, o.uFx], [a.t, o.uB1], [c.t, o.uB2]].forEach(([t, loc], i) => {
        gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(loc, i);
      });
      if (!overlay) {
        gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, G.sil); gl.uniform1i(o.uSil, 3);
        gl.uniform4f(o.uS, A, G.h, clock, fade);
        const L = new Float32Array(32);
        const C = new Float32Array(24);
        lights.slice(-8).forEach((l, i) => {
          const t = clock - l.t0;
          const v = t < 0 ? 0 : l.amp * Math.min(1, t * 22) * Math.exp(-t * 2.1);
          L.set([l.x, l.y, v, 0], i * 4);
          C.set(l.c, i * 3);
        });
        gl.uniform4fv(o.uL, L);
        gl.uniform3fv(o.uLc, C);
        const m = moon || { k: 0.35, waxing: true };
        gl.uniform4f(o.uMond, -A * 0.5 + Math.min(0.17, A * 0.2), 0.885, m.k, m.waxing ? 1 : -1);
        gl.uniform3f(o.uSilR, 0.52, 0.415, 1);
        gl.uniform3f(o.uTon, ...tint);
        gl.activeTexture(gl.TEXTURE0);
      }
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    // ---- Zeit

    function advance(dt) {
      clock += dt;
      if (queue.length) {
        const due = queue.filter((q) => q.t <= clock).sort((p, q) => p.t - q.t);
        if (due.length) {
          queue = queue.filter((q) => q.t > clock);
          due.forEach((q) => q.fn());
        }
      }
      const gone = shells.filter((s) => clock - s.t0 > s.life + 0.1);
      if (gone.length) {
        gone.forEach((s) => { if (s.vao) { gl.deleteVertexArray(s.vao); gl.deleteBuffer(s.buf); } });
        shells = shells.filter((s) => clock - s.t0 <= s.life + 0.1);
      }
      lights = lights.filter((l) => clock - l.t0 < 3);
      if (!overlay) {
        fade = Math.min(1, fade + dt / 0.9);
        if (Math.abs(pose.target - pose.lean) > 0.004) {
          pose.lean += (pose.target - pose.lean) * Math.min(1, dt * 1.6);
          if (G.sil && !gl.isContextLost()) paintJetty();
        }
      }
    }

    function tick(ts) {
      raf = requestAnimationFrame(tick);
      if (last === null) { last = ts; }
      const dt = (ts - last) / 1000;
      if (fps && dt < 1 / fps - 0.004) return;
      last = ts;
      advance(Math.min(dt, 0.1));
      draw();
      // Zu langsam? Dann lieber etwas gröber als ruckelig.
      if (!fps) {
        slow = dt > 0.03 ? slow + 1 : Math.max(0, slow - 1);
        if (slow > 45 && quality > 0.5) { quality *= 0.82; slow = 0; }
      }
      if (onIdle && !shells.length && !queue.length) onIdle();
    }

    function start() {
      if (dead || raf) return;
      last = null;
      raf = requestAnimationFrame(tick);
    }

    function stop() {
      if (raf) cancelAnimationFrame(raf);
      raf = null;
    }

    const onLost = (e) => { e.preventDefault(); stop(); };
    const onBack = () => { if (!dead) { build(); start(); } };
    const onVis = () => { if (document.hidden) stop(); else if (!paused) start(); };
    let paused = true;
    canvas.addEventListener('webglcontextlost', onLost);
    canvas.addEventListener('webglcontextrestored', onBack);
    document.addEventListener('visibilitychange', onVis);

    // ---- Zünden

    const unit = () => Math.min(A * 0.95, 0.66);
    const emit = (kind, info) => { if (onEvent) onEvent(kind, info); };

    function add(groups, x, y, t0) {
      for (const g of groups) shells.push({ ...g, x, y, t0, vao: null });
    }

    function flash(x, y, c, amp) {
      // Schutz für empfindliche Augen: dicht aufeinanderfolgende Blitze werden gedimmt.
      const calm = clamp((clock - lastFlash) / 0.4, 0.3, 1);
      lastFlash = clock;
      lights.push({ x, y, c, amp: amp * calm, t0: clock });
    }

    /** Sofortige Blüte am Ort (x, y in Welt-Koordinaten). */
    function burst({ x, y, feeling, size = 1, rnd = Math.random, silent = false }) {
      const f = FEELINGS[feeling];
      add(EFFECTS[feeling](unit() * 0.4 * size, rnd, f.c), x, y, clock);
      flash(x, y, f.c[0], 0.85 * size);
      if (!silent) emit('burst', { x: x / A, y, feeling, size });
    }

    /** Rakete vom See (oder von from) zum Ziel, oben zündet das Gefühl. */
    function launch({ x, y, feeling, size = 1, from = null, T = null, wobble = 0, rnd = Math.random, then = null }) {
      const x0 = from ? from[0] : clamp(x * 0.55 + (rnd() - 0.5) * 0.16, -A / 2, A / 2);
      const y0 = from ? from[1] : (overlay ? -0.03 : HZ - 0.02);
      const dur = T || 0.75 + (y - y0) * 0.95;
      add([rocketGroup(x - x0, y - y0, dur, wobble, FEELINGS[feeling].c[0], rnd)], x0, y0, clock);
      emit('start', { x: x0 / A, dur, feeling });
      at(dur, () => { if (then) then(); else burst({ x, y, feeling, size, rnd }); });
      return dur;
    }

    /** Ruft fn in dt Sekunden Bühnenzeit auf (läuft bei Pause nicht weiter). */
    function at(dt, fn) { queue.push({ t: clock + dt, fn }); }

    /** Schrift aus Funken: sammelt sich aus einem Punkt, steht, rieselt ab. */
    function write(lines, { y = 0.66, colors = [GOLD], hold = 4.5, width = 0.9, height = 0.34, sammeln = 1.15, rnd = Math.random } = {}) {
      const budget = clamp(420 * lines.length + lines.join('').length * 60, 600, 1700);
      const pts = textPoints(lines, A * width, height, budget, rnd);
      const size = clamp(pts.em * 25, 1.7, 3.6);
      add([group({ mode: 1, J: 5, dt: 0.03, hold, sammeln }, pts.map((p) => ({
        v: [p.x, p.y], life: hold + sammeln * 2.8 + rnd() * 0.5 * sammeln, size: size * (0.75 + rnd() * 0.6), delay: rnd() * 0.24 * sammeln, seed: rnd(), c: colors[p.line % colors.length],
      })))], 0, y, clock);
      flash(0, y, colors[0], 0.8);
      emit('schrift', { lines });
    }

    /** Zwei Raketen umkreisen sich, treffen sich, werden eins. */
    function duett(fa, fb, { y = 0.68, rnd = Math.random, onMeet = null } = {}) {
      const T = 2.5;
      const w = Math.min(0.11, A * 0.14);
      const go = (feeling, side) => launch({
        x: 0, y, feeling, from: [side * A * 0.4, HZ - 0.02], T, wobble: w * side, rnd,
        then: side < 0 ? meet : () => {},
      });
      const meet = () => {
        const R = unit() * 0.4;
        add([ringGroup(R, rnd)], 0, y, clock);
        burst({ x: -A * 0.03, y, feeling: fa, size: 1.18, rnd });
        at(0.22, () => burst({ x: A * 0.03, y: y + 0.01, feeling: fb, size: 0.92, rnd }));
        if (onMeet) onMeet();
      };
      go(fa, -1);
      go(fb, 1);
      return T;
    }

    function clear() {
      queue = [];
      lights = [];
      shells.forEach((s) => { if (s.vao) { gl.deleteVertexArray(s.vao); gl.deleteBuffer(s.buf); } });
      shells = [];
    }

    build();

    return {
      launch, burst, write, duett, at, clear, draw,
      play() { paused = false; if (!document.hidden) start(); },
      pause() { paused = true; stop(); },
      lean(v, now = false) { pose.target = v; if (now) { pose.lean = v; if (G.sil) paintJetty(); } },
      /** Standbild: alles in der Warteschlange abspulen und einmal zeichnen. */
      still(seconds) {
        fade = 1;
        fit();
        for (let t = 0; t < seconds; t += 0.05) advance(0.05);
        draw();
      },
      get aspect() { return A; },
      get time() { return clock; },
      measure() { fit(); return A; },
      toWorld(px, py) { return [(px - 0.5) * A, 1 - py]; },
      destroy() {
        dead = true;
        stop();
        clear();
        canvas.removeEventListener('webglcontextlost', onLost);
        canvas.removeEventListener('webglcontextrestored', onBack);
        document.removeEventListener('visibilitychange', onVis);
        gl.getExtension('WEBGL_lose_context')?.loseContext();
      },
    };
  }

  // ------------------------------------------------- Salut über der Seite

  let over = null;

  /**
   * Ein paar Raketen über der normalen Seite: Jackpot, gelöstes Rätsel,
   * freigerubbeltes Los. at = [x, y] in Bildschirm-Anteilen (0–1, y nach unten).
   * Räumt sich selbst weg. Liefert false, wenn das Gerät nicht mitspielt.
   */
  function salut({ feelings = KEYS, count = 5, at = null, size = 1 } = {}) {
    if (reducedMotion()) return false;
    if (!over) {
      const canvas = document.createElement('canvas');
      canvas.className = 'pyro-overlay';
      canvas.setAttribute('aria-hidden', 'true');
      document.body.appendChild(canvas);
      const engine = create(canvas, {
        overlay: true,
        maxPixels: 1.1e6,
        onIdle: () => { if (over) { const o = over; over = null; o.engine.destroy(); o.canvas.remove(); } },
      });
      if (!engine) { canvas.remove(); return false; }
      over = { canvas, engine };
      engine.measure();
      engine.play();
    }
    const { engine } = over;
    const A = engine.aspect;
    for (let i = 0; i < count; i++) {
      const [x, y] = at && i === 0
        ? engine.toWorld(at[0], at[1])
        : [(Math.random() - 0.5) * A * 0.74, 0.5 + Math.random() * 0.34];
      const feeling = feelings[i % feelings.length];
      engine.at(i * 0.42, () => {
        if (at && i === 0) engine.burst({ x, y, feeling, size });
        else engine.launch({ x, y, feeling, size });
      });
    }
    return true;
  }

  const supported = (() => {
    let ok = null;
    return () => {
      if (ok === null) {
        try { ok = Boolean(document.createElement('canvas').getContext('webgl2')); } catch { ok = false; }
      }
      return ok;
    };
  })();

  /** Duett-Schlüssel wie Pyro::duettKey — egal, wer was gewählt hat. */
  const duettKey = (x, y) => (KEYS.indexOf(x) <= KEYS.indexOf(y) ? `${x}+${y}` : `${y}+${x}`);

  return { FEELINGS, KEYS, HZ, create, salut, supported, seeded, duettKey, reducedMotion };
})();
