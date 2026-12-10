// Ruchy Browna 2D – symulacja Monte-Carlo
// Dawid Lubański, grupa 6, nr albumu 183632
// Fizyka – zadanie 10, rok akad. 2026/2027
"use strict";
// ======================================================================
//  GENERATOR LICZB PSEUDOLOSOWYCH
//  bez ziarna: Math.random(); z ziarnem: mulberry32 (powtarzalne wyniki)
// ======================================================================
function generator(ziarno) {
  if (ziarno === "" || ziarno === null) return Math.random;
  let a = (parseInt(ziarno, 10) || 0) >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// liczba z rozkładu normalnego N(0,1) – metoda Boxa-Mullera
function gauss(los) {
  let u = 0;
  while (u === 0) u = los();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * los());
}

// ======================================================================
//  SYMULACJA – metoda Monte-Carlo
// ======================================================================
const PUNKTY = 1000000;     // najwięcej zapamiętanych punktów trajektorii
const N_JAWNIE = 1e8;       // do tylu kroków każdy krok losowany osobno
const czekaj = () => new Promise(res => setTimeout(res, 0));   // oddaje sterowanie przeglądarce

// Trajektoria: x[i], y[i] – położenie po kk[i] krokach (i = 0..P).
//  n <= 10^6        : zapisany każdy krok
//  10^6 < n <= 10^8 : każdy krok losowany, zapisany co m-ty punkt
//  n > 10^8         : odcinek m kroków losowany z rozkładu normalnego N(0, m·r²/2) (CTG)
async function trajektoria(n, r, los, postep) {
  const m = Math.max(1, Math.ceil(n / PUNKTY));
  const P = Math.ceil(n / m);
  const x = new Float64Array(P + 1), y = new Float64Array(P + 1), kk = new Float64Array(P + 1);
  let xs = 0, ys = 0, i = 0;
  if (n <= N_JAWNIE) {
    let k = 0;
    while (k < n) {
      const kon = Math.min(n, k + 2000000);           // porcja kroków
      while (k < kon) {
        const fi = los() * 2 * Math.PI;                 // losowy kierunek kroku
        xs += r * Math.cos(fi);
        ys += r * Math.sin(fi);
        k++;
        if (k % m === 0 || k === n) { i++; x[i] = xs; y[i] = ys; kk[i] = k; }
      }
      if (n > PUNKTY && postep) { postep(k / n); await czekaj(); }
    }
  } else {
    for (i = 1; i <= P; i++) {
      const dl = Math.min(m, n - (i - 1) * m);          // liczba kroków w odcinku
      const sig = r * Math.sqrt(dl / 2);
      xs += sig * gauss(los); ys += sig * gauss(los);
      x[i] = xs; y[i] = ys; kk[i] = (i - 1) * m + dl;
      if (i % 100000 === 0 && postep) { postep(i / P); await czekaj(); }
    }
  }
  const metoda = m === 1 ? "każdy krok" : n <= N_JAWNIE ? `co ${m}. krok` : `CTG, m = ${calk(m)}`;
  return { x, y, kk, P, m, metoda };
}
// położenie końcowe jednej cząsteczki bez zapamiętywania drogi
function polozenieKoncowe(n, r, los) {
  let x = 0, y = 0;
  for (let k = 0; k < n; k++) {
    const fi = los() * 2 * Math.PI;
    x += r * Math.cos(fi);
    y += r * Math.sin(fi);
  }
  return [x, y];
}

// ======================================================================
//  POMOCNICZE
// ======================================================================
const $ = id => document.getElementById(id);
// kolory wykresów (ciemny motyw)
const KOL = { tekst: "#9a98a6", siatka: "#22242f", os: "#454a5e", sym: "#38bdf8", teoria: "#f5a524", wektor: "#ff5d73",
              start: "#e4e2dc", krzyz: "#8b8a99", ctg: "rgba(245,165,36,.08)", legenda: "rgba(18,19,26,.85)" };
const pl = (v, d = 3) => v.toFixed(d).replace(".", ",");
function liczba(v, cyfry = 4) {           // krótki zapis liczby (duże i małe w postaci a·10^b)
  const a = Math.abs(v);
  if (a !== 0 && (a >= 1e6 || a < 1e-3)) {
    const [m, e] = v.toExponential(cyfry - 1).split("e");
    return String(Number(m)).replace(".", ",") + "·" + potega(Number(e));
  }
  return Number(v.toPrecision(cyfry)).toString().replace(".", ",");
}
const calk = v => Math.round(v).toLocaleString("pl-PL");   // liczba całkowita ze spacjami
const POT = ["⁰","¹","²","³","⁴","⁵","⁶","⁷","⁸","⁹"];
const potega = e => "10" + String(e).split("").map(c => c === "-" ? "⁻" : POT[c]).join("");

function przygotujPlotno(c) {               // ostry obraz na ekranach HiDPI
  const dpr = window.devicePixelRatio || 1;
  const w = c.clientWidth, h = c.clientHeight;
  if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) {
    c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
  }
  const g = c.getContext("2d");
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, w, h);
  return { g, w, h };
}
function krokPodzialki(zakres, ile = 6) {   // "ładny" krok osi: 1, 2, 5 · 10^k
  const surowy = zakres / ile, p = Math.pow(10, Math.floor(Math.log10(surowy)));
  const m = surowy / p;
  return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p;
}
// kolor wzdłuż trajektorii: błękitny -> fioletowy -> bursztynowy
function kolor(t) {
  const A = [56, 189, 248], B = [167, 112, 255], C = [245, 165, 36];
  const [p, q, u] = t < 0.5 ? [A, B, t * 2] : [B, C, (t - 0.5) * 2];
  return `rgb(${p.map((v, i) => Math.round(v + (q[i] - v) * u)).join(",")})`;
}

// ======================================================================
//  STAN PROGRAMU
// ======================================================================
const stan = { x: null, y: null, kk: null, P: 0, n: 0, r: 1, k: 0, sMax: 0, anim: null, granica: 1, liczy: false };

function czytajParametry() {
  let n = Math.round(Number($("n").value));
  const r = Number(String($("r").value).replace(",", "."));
  if (!(n >= 1)) n = 1;
  if (n > 1e10) { n = 1e10; $("n").value = n; }
  return { n, r: r > 0 ? r : 1 };
}

async function nowaSymulacja() {
  const { n, r } = czytajParametry();
  stan.liczy = true;
  ["bAnim", "bOdRazu"].forEach(id => $(id).disabled = true);
  const t0 = performance.now();
  const t = await trajektoria(n, r, generator($("ziarno").value.trim()),
                              f => $("wMet").textContent = `liczę… ${Math.round(f * 100)}%`);
  Object.assign(stan, { x: t.x, y: t.y, kk: t.kk, P: t.P, n, r, k: 0, sMax: 0, licznikMax: 0 });
  let m = r * Math.sqrt(n);
  for (let i = 0; i <= t.P; i++) m = Math.max(m, Math.abs(t.x[i]), Math.abs(t.y[i]));
  stan.granica = m * 1.08;
  $("wMet").textContent = t.metoda;
  $("wMet").title = `czas obliczeń: ${pl((performance.now() - t0) / 1000, 2)} s`;
  ["bAnim", "bOdRazu"].forEach(id => $(id).disabled = false);
  stan.liczy = false;
}

// ======================================================================
//  WYKRES TRAJEKTORII
// ======================================================================
function rysujTrajektorie() {
  const { g, w, h } = przygotujPlotno($("cTraj"));
  const M = { l: 60, r: 14, t: 14, b: 34 };
  const bok = Math.min(w - M.l - M.r, h - M.t - M.b);
  const ox = M.l + (w - M.l - M.r - bok) / 2, oy = M.t;
  const G = stan.granica || 10;
  const X = v => ox + (v + G) / (2 * G) * bok, Y = v => oy + (G - v) / (2 * G) * bok;

  // siatka i osie
  const d = krokPodzialki(2 * G);
  g.font = "11px Consolas, monospace"; g.fillStyle = KOL.tekst; g.lineWidth = 1;
  for (let v = Math.ceil(-G / d) * d; v <= G; v += d) {
    g.strokeStyle = Math.abs(v) < d / 2 ? KOL.os : KOL.siatka;
    g.beginPath(); g.moveTo(X(v), oy); g.lineTo(X(v), oy + bok); g.stroke();
    g.beginPath(); g.moveTo(ox, Y(v)); g.lineTo(ox + bok, Y(v)); g.stroke();
    const txt = liczba(Math.abs(v) < d / 2 ? 0 : v, 3);
    g.textAlign = "center"; g.fillText(txt, X(v), oy + bok + 14);
    g.textAlign = "right"; g.fillText(txt, ox - 5, Y(v) + 4);
  }
  g.strokeStyle = KOL.os; g.strokeRect(ox, oy, bok, bok);
  g.textAlign = "center"; g.fillText("x", ox + bok / 2, oy + bok + 28);
  g.save(); g.translate(12, oy + bok / 2); g.rotate(-Math.PI / 2); g.fillText("y", 0, 0); g.restore();
  if (!stan.x) return;

  // okrąg r√n
  g.setLineDash([6, 5]); g.strokeStyle = KOL.teoria; g.lineWidth = 1.3;
  g.beginPath(); g.arc(X(0), Y(0), stan.r * Math.sqrt(stan.n) / (2 * G) * bok, 0, 2 * Math.PI); g.stroke();
  g.setLineDash([]);

  // trajektoria do kroku k (najwyżej ~40 000 punktów, rysowana w 60 odcinkach kolorów)
  const k = stan.k, co = Math.max(1, Math.ceil(k / 40000));
  const czesci = 60, naCzesc = Math.max(1, Math.ceil(k / czesci));
  g.lineWidth = stan.P > 50000 ? 0.6 : 1; g.lineJoin = "round";
  for (let p = 0; p < k; p += naCzesc) {
    const kon = Math.min(k, p + naCzesc);
    g.strokeStyle = kolor(stan.P > 0 ? p / stan.P : 0);
    g.beginPath(); g.moveTo(X(stan.x[p]), Y(stan.y[p]));
    for (let i = p + co; i < kon; i += co) g.lineTo(X(stan.x[i]), Y(stan.y[i]));
    g.lineTo(X(stan.x[kon]), Y(stan.y[kon])); g.stroke();
  }
  // wektor przesunięcia
  const xe = X(stan.x[k]), ye = Y(stan.y[k]);
  g.strokeStyle = KOL.wektor; g.fillStyle = KOL.wektor; g.lineWidth = 1.8;
  g.beginPath(); g.moveTo(X(0), Y(0)); g.lineTo(xe, ye); g.stroke();
  const kat = Math.atan2(ye - Y(0), xe - X(0));
  if (Math.hypot(xe - X(0), ye - Y(0)) > 12) {
    g.beginPath(); g.moveTo(xe, ye);
    g.lineTo(xe - 10 * Math.cos(kat - 0.4), ye - 10 * Math.sin(kat - 0.4));
    g.lineTo(xe - 10 * Math.cos(kat + 0.4), ye - 10 * Math.sin(kat + 0.4)); g.fill();
  }
  g.fillStyle = KOL.start; g.beginPath(); g.arc(X(0), Y(0), 4.5, 0, 2 * Math.PI); g.fill();
  g.fillStyle = KOL.teoria; g.fillRect(xe - 4, ye - 4, 8, 8);
  // legenda
  g.font = "12px Segoe UI, sans-serif"; g.textAlign = "left";
  g.fillStyle = KOL.legenda; g.fillRect(ox + 6, oy + 6, 200, 50);
  g.fillStyle = KOL.start;
  g.fillText(`n = ${liczba(stan.n, 6)},  r = ${liczba(stan.r, 3)}`, ox + 12, oy + 22);
  g.fillStyle = KOL.teoria; g.fillText(`- - okrąg r√n = ${liczba(stan.r * Math.sqrt(stan.n), 6)}`, ox + 12, oy + 38);
  g.fillStyle = KOL.wektor; g.fillText(`→ s = ${liczba(Math.hypot(stan.x[k], stan.y[k]), 6)}`, ox + 12, oy + 52);
}

// ======================================================================
//  WYKRES s(k)
// ======================================================================
function rysujS() {
  const { g, w, h } = przygotujPlotno($("cS"));
  const M = { l: 64, r: 22, t: 14, b: 38 };
  const W = w - M.l - M.r, H = h - M.t - M.b;
  const n = stan.n || 100, r = stan.r;
  let sMax = r * Math.sqrt(n) * 1.25;
  if (stan.x) for (let i = 0; i <= stan.P; i += Math.max(1, Math.floor(stan.P / 5000))) sMax = Math.max(sMax, Math.hypot(stan.x[i], stan.y[i]) * 1.08);
  const X = k => M.l + k / n * W, Y = s => M.t + H - s / sMax * H;

  g.font = "11px Consolas, monospace"; g.fillStyle = KOL.tekst; g.lineWidth = 1;
  const dx = krokPodzialki(n, 5), dy = krokPodzialki(sMax, 5);
  for (let v = 0; v <= n + 1e-9; v += dx) {
    g.strokeStyle = KOL.siatka; g.beginPath(); g.moveTo(X(v), M.t); g.lineTo(X(v), M.t + H); g.stroke();
    g.textAlign = "center"; g.fillText(liczba(v, 3), X(v), M.t + H + 14);
  }
  for (let v = 0; v <= sMax; v += dy) {
    g.strokeStyle = KOL.siatka; g.beginPath(); g.moveTo(M.l, Y(v)); g.lineTo(M.l + W, Y(v)); g.stroke();
    g.textAlign = "right"; g.fillText(liczba(v, 3), M.l - 5, Y(v) + 4);
  }
  g.strokeStyle = KOL.os; g.strokeRect(M.l, M.t, W, H);
  g.textAlign = "center"; g.fillText("numer kroku k (∝ czas)", M.l + W / 2, M.t + H + 30);
  g.save(); g.translate(13, M.t + H / 2); g.rotate(-Math.PI / 2); g.fillText("odległość s", 0, 0); g.restore();

  // teoria r√k
  g.setLineDash([6, 5]); g.strokeStyle = KOL.teoria; g.lineWidth = 1.6; g.beginPath();
  for (let i = 0; i <= 300; i++) { const k = n * i / 300; i ? g.lineTo(X(k), Y(r * Math.sqrt(k))) : g.moveTo(X(k), Y(r * Math.sqrt(k))); }
  g.stroke(); g.setLineDash([]);
  // symulacja
  if (stan.x) {
    const co = Math.max(1, Math.ceil(stan.k / 20000));
    g.strokeStyle = KOL.sym; g.lineWidth = 1; g.beginPath(); g.moveTo(X(0), Y(0));
    for (let i = co; i <= stan.k; i += co) g.lineTo(X(stan.kk[i]), Y(Math.hypot(stan.x[i], stan.y[i])));
    g.stroke();
  }
  g.font = "12px Segoe UI, sans-serif"; g.textAlign = "left";
  g.fillStyle = KOL.sym; g.fillText("— s(k) symulacja", M.l + 10, M.t + 18);
  g.fillStyle = KOL.teoria; g.fillText("- - r√k teoria", M.l + 10, M.t + 34);
}

// ======================================================================
//  WYNIKI, ANIMACJA
// ======================================================================
function pokazWyniki() {
  const f = v => Math.abs(v) < 1e3 ? pl(v, 4) : Math.abs(v) < 1e6 ? pl(v, 2) : liczba(v, 5);
  const k = stan.k, x = stan.x[k], y = stan.y[k];
  for (let i = stan.licznikMax || 0; i <= k; i++) stan.sMax = Math.max(stan.sMax, Math.hypot(stan.x[i], stan.y[i]));
  stan.licznikMax = k;
  const kr = stan.kk[k];
  $("wK").textContent = calk(kr);
  $("wX").textContent = f(x);
  $("wY").textContent = f(y);
  $("wS").textContent = f(Math.hypot(x, y));
  $("wT").textContent = f(stan.r * Math.sqrt(kr));
  $("wMax").textContent = f(stan.sMax);
  $("wL").textContent = liczba(kr * stan.r, 4);
}
function odswiez() { rysujTrajektorie(); rysujS(); if (stan.x) pokazWyniki(); }

function stop() { if (stan.anim) cancelAnimationFrame(stan.anim); stan.anim = null; }
async function animuj() {
  if (stan.liczy) return;
  stop(); await nowaSymulacja();
  const czasy = [30, 20, 14, 10, 7, 5, 3.5, 2.5, 1.5, 0.8];       // sekundy trwania animacji
  const naKlatke = () => Math.max(1, Math.round(stan.P / (60 * czasy[$("tempo").value - 1])));
  const klatka = () => {
    stan.k = Math.min(stan.P, stan.k + naKlatke());
    odswiez();
    stan.anim = stan.k < stan.P ? requestAnimationFrame(klatka) : null;
  };
  klatka();
}
async function odRazu() {
  if (stan.liczy) return;
  stop(); await nowaSymulacja(); stan.k = stan.P; odswiez();
}

// ======================================================================
//  SERIA n = 10^2 ... 10^10
// ======================================================================
let seria = [];
function dopasujPotege(dane) {            // s = C·n^a, ważona MNK w skali log-log
  const X = dane.map(d => Math.log10(d.n)), Y = dane.map(d => Math.log10(d.rms));
  const w = dane.map(d => Math.pow(d.rms * Math.LN10 / d.uRms, 2));
  const S = w.reduce((a, b) => a + b, 0);
  const xm = X.reduce((a, v, i) => a + w[i] * v, 0) / S, ym = Y.reduce((a, v, i) => a + w[i] * v, 0) / S;
  let sxx = 0, sxy = 0;
  X.forEach((v, i) => { sxx += w[i] * (v - xm) ** 2; sxy += w[i] * (v - xm) * (Y[i] - ym); });
  const a = sxy / sxx, b = ym - a * xm;
  let s2 = 0; X.forEach((v, i) => { s2 += w[i] * (Y[i] - a * v - b) ** 2; });
  s2 /= (X.length - 2);
  return { a, ua: Math.sqrt(s2 / sxx), C: Math.pow(10, b), uC: Math.pow(10, b) * Math.LN10 * Math.sqrt(s2 * (1 / S + xm * xm / sxx)) };
}

async function liczSerie() {
  const r = czytajParametry().r;
  const M = Math.max(10, Math.min(1000, Math.round(Number($("M").value)) || 100));
  const los = generator($("ziarno").value.trim());
  const tb = document.querySelector("#tSeria tbody");
  tb.innerHTML = ""; seria = [];
  $("bSeria").disabled = true;
  const t0 = performance.now();
  const MAXE = 10;
  for (let e = 2; e <= MAXE; e++) {
    const n = Math.pow(10, e), jawna = e <= 6;
    const s = new Float64Array(M);
    let x1 = 0, y1 = 0;
    for (let i = 0; i < M; i++) {
      let x, y;
      if (jawna) [x, y] = polozenieKoncowe(n, r, los);
      else { const sig = r * Math.sqrt(n / 2); x = sig * gauss(los); y = sig * gauss(los); }
      if (i === 0) { x1 = x; y1 = y; }
      s[i] = Math.hypot(x, y);
      if (jawna && n * (i + 1) % 2e6 === 0) {
        $("pasek").firstChild.style.width = ((e - 2 + (i + 1) / M) / (MAXE - 1) * 100) + "%";
        await czekaj();
      }
    }
    // statystyka: średnia, RMS i niepewności (typ A)
    let sr = 0, s2 = 0;
    for (const v of s) { sr += v; s2 += v * v; }
    sr /= M; s2 /= M;
    let vs = 0, vs2 = 0;
    for (const v of s) { vs += (v - sr) ** 2; vs2 += (v * v - s2) ** 2; }
    const uSr = Math.sqrt(vs / (M - 1) / M);
    const rms = Math.sqrt(s2), uRms = Math.sqrt(vs2 / (M - 1) / M) / (2 * rms);
    const d = { e, n, metoda: jawna ? "jawna" : "CTG", x1, y1, s1: Math.hypot(x1, y1), sr, uSr, rms, uRms, teor: r * Math.sqrt(n) };
    seria.push(d);
    tb.insertAdjacentHTML("beforeend", `<tr><td>${potega(e)}</td><td>${d.metoda}</td><td>${liczba(x1)}</td><td>${liczba(y1)}</td>
      <td>${liczba(d.s1)}</td><td>${liczba(sr)} ± ${liczba(uSr, 2)}</td><td>${liczba(rms)} ± ${liczba(uRms, 2)}</td>
      <td>${liczba(d.teor)}</td><td>${pl(rms / d.teor, 3)}</td></tr>`);
    $("pasek").firstChild.style.width = ((e - 1) / (MAXE - 1) * 100) + "%";
    $("seriaInfo").textContent = `n = ${potega(e)} gotowe`;
    await czekaj();
  }
  const f = dopasujPotege(seria);
  seria.fit = f;
  $("dopasowanie").innerHTML = `Dopasowanie s<sub>RMS</sub> = C·n<sup>a</sup>: &nbsp;<b>a = ${pl(f.a, 4)} ± ${pl(f.ua, 4)}</b>, ` +
    `C = ${pl(f.C, 3)} ± ${pl(f.uC, 3)} &nbsp;(teoria: a = 0,5; C = r = ${liczba(r, 3)})`;
  $("seriaInfo").textContent = `gotowe w ${pl((performance.now() - t0) / 1000, 1)} s (M = ${M})`;
  $("bSeria").disabled = false;
  rysujSerie();
}

function rysujSerie() {
  const { g, w, h } = przygotujPlotno($("cSeria"));
  const M = { l: 58, r: 16, t: 14, b: 38 };
  const W = w - M.l - M.r, H = h - M.t - M.b;
  const r = seria.length ? seria[0].teor / 10 : 1;
  const ex0 = 1.5, ex1 = 10.5;
  const ey0 = Math.floor(Math.log10(r * 10 ** 0.6)), ey1 = Math.ceil(Math.log10(r * 10 ** 5.4));
  const X = n => M.l + (Math.log10(n) - ex0) / (ex1 - ex0) * W;
  const Y = s => M.t + H - (Math.log10(s) - ey0) / (ey1 - ey0) * H;
  g.font = "11px Consolas, monospace"; g.fillStyle = KOL.tekst; g.lineWidth = 1;
  // strefa CTG
  g.fillStyle = KOL.ctg; g.fillRect(X(10 ** 6.5), M.t, X(10 ** ex1) - X(10 ** 6.5), H);
  g.fillStyle = KOL.tekst;
  for (let e = 2; e <= 10; e++) {
    g.strokeStyle = KOL.siatka; g.beginPath(); g.moveTo(X(10 ** e), M.t); g.lineTo(X(10 ** e), M.t + H); g.stroke();
    g.textAlign = "center"; g.fillText(potega(e), X(10 ** e), M.t + H + 15);
  }
  for (let e = ey0; e <= ey1; e++) {
    g.strokeStyle = KOL.siatka; g.beginPath(); g.moveTo(M.l, Y(10 ** e)); g.lineTo(M.l + W, Y(10 ** e)); g.stroke();
    g.textAlign = "right"; g.fillText(potega(e), M.l - 6, Y(10 ** e) + 4);
  }
  g.strokeStyle = KOL.os; g.strokeRect(M.l, M.t, W, H);
  g.textAlign = "center"; g.fillText("liczba kroków n", M.l + W / 2, M.t + H + 31);
  g.save(); g.translate(13, M.t + H / 2); g.rotate(-Math.PI / 2); g.fillText("odległość s", 0, 0); g.restore();
  g.textAlign = "right"; g.fillText("n ≥ 10⁷: rozkład graniczny (CTG)", M.l + W - 6, M.t + H - 8);
  // teoria
  g.setLineDash([6, 5]); g.strokeStyle = KOL.teoria; g.lineWidth = 1.5; g.beginPath();
  g.moveTo(X(10 ** ex0), Y(r * Math.sqrt(10 ** ex0))); g.lineTo(X(10 ** ex1), Y(r * Math.sqrt(10 ** ex1))); g.stroke();
  g.setLineDash([]);
  if (!seria.length) return;
  for (const d of seria) {
    const px = X(d.n);
    g.strokeStyle = KOL.sym; g.lineWidth = 1.2;     // słupki niepewności
    g.beginPath(); g.moveTo(px, Y(d.rms - d.uRms)); g.lineTo(px, Y(d.rms + d.uRms)); g.stroke();
    g.fillStyle = KOL.sym; g.beginPath(); g.arc(px, Y(d.rms), 4, 0, 2 * Math.PI); g.fill();
    g.strokeStyle = KOL.krzyz; g.beginPath();          // pojedyncza cząsteczka
    g.moveTo(px - 4, Y(d.s1) - 4); g.lineTo(px + 4, Y(d.s1) + 4); g.moveTo(px + 4, Y(d.s1) - 4); g.lineTo(px - 4, Y(d.s1) + 4); g.stroke();
  }
  g.font = "12px Segoe UI, sans-serif"; g.textAlign = "left";
  g.fillStyle = KOL.sym; g.fillText("● s_RMS (M cząsteczek) ± u", M.l + 10, M.t + 18);
  g.fillStyle = KOL.krzyz; g.fillText("× s pojedynczej cząsteczki", M.l + 10, M.t + 34);
  g.fillStyle = KOL.teoria; g.fillText("- - teoria r√n", M.l + 10, M.t + 50);
}

// ======================================================================
//  ZAPIS PLIKÓW
// ======================================================================
function pobierz(nazwa, tekst, typ) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob(["﻿" + tekst], { type: typ }));
  a.download = nazwa; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
function tekstTrajektorii(sep) {
  if (!stan.x) { alert("Najpierw wykonaj symulację."); return null; }
  const w = ["k" + sep + "x" + sep + "y" + sep + "s"];
  for (let k = 0; k <= stan.k; k++)
    w.push([stan.kk[k], pl(stan.x[k], 6), pl(stan.y[k], 6), pl(Math.hypot(stan.x[k], stan.y[k]), 6)].join(sep));
  return w.join("\r\n");
}

// ======================================================================
//  OBSŁUGA PRZYCISKÓW
// ======================================================================
document.querySelectorAll(".presety button").forEach(b => b.onclick = () => { $("n").value = b.dataset.n; odRazu(); });
$("bAnim").onclick = animuj;
$("bOdRazu").onclick = odRazu;
$("bStop").onclick = stop;
$("bSeria").onclick = liczSerie;
$("bXls").onclick = () => { const t = tekstTrajektorii("\t"); if (t) pobierz("brown.xls", t, "application/vnd.ms-excel"); };
$("bCsv").onclick = () => { const t = tekstTrajektorii(";"); if (t) pobierz("brown.csv", t, "text/csv"); };
$("bPng").onclick = () => { const a = document.createElement("a"); a.href = $("cTraj").toDataURL("image/png"); a.download = "trajektoria.png"; a.click(); };
$("bSeriaXls").onclick = () => {
  if (!seria.length) { alert("Najpierw policz serię."); return; }
  const w = ["n\tmetoda\tx_n\ty_n\ts (1 czasteczka)\t<s>\tu(<s>)\ts_RMS\tu(s_RMS)\tr*sqrt(n)\ts_RMS/(r*sqrt(n))"];
  for (const d of seria) w.push([d.n, d.metoda, d.x1, d.y1, d.s1, d.sr, d.uSr, d.rms, d.uRms, d.teor, d.rms / d.teor]
    .map(v => typeof v === "number" ? String(v).replace(".", ",") : v).join("\t"));
  pobierz("seria.xls", w.join("\r\n"), "application/vnd.ms-excel");
};
window.addEventListener("resize", () => { odswiez(); rysujSerie(); });

rysujTrajektorie(); rysujS();
odRazu();
rysujSerie();
