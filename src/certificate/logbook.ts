/**
 * Törnlogbuch als PDF (Schritt 7e): Deckblatt mit Gesamtroute und Etappen, danach eine Seite pro Tag
 * mit Karte, Zahlen und Logbucheintrag. Die Einträge formuliert auf Wunsch der KI-Helfer, sonst steht dort der Tagestext.
 */
import { drawLogo, drawPdfFooter, ownerLine, preloadLogos } from '../brand/logo';
import { SKIES, dirLabel, weatherLine, type WxSample } from '../weather';
import { engineSeries, fmt, hasLog, LOG_T, logBoxes, logTotals, type EngineToern } from '../logbook/dayLog';
import { VIDEO } from '../config';
import { FilmText, type Lang } from '../i18n';
import type { BoatKind } from '../render/boat';
import type { DayInfo } from '../render/cards';
import { drawRouteCard, prepareRouteMap, type MapStyle } from '../render/routeCard';
import { avgKn, mergeRoutes, type RouteData } from '../route/gpx';
import type { DayFilm } from '../store/db';
import { functionName, type CrewFunction, type Yacht } from './certificate';
import { canvasesToPdf } from './pdf';

export interface LogbookData {
  lang: Lang;
  toernName: string;
  days: DayFilm[];
  yacht: Yacht | null;
  skipper: string;
  crew: { name: string; fn: CrewFunction }[];
  /** Logbucheintrag pro Datum */
  entries: Record<string, string>;
  boat: BoatKind | null;
  mapStyle?: MapStyle;
  fileBase: string;
  /** Motorstunden bei Übernahme/Rückgabe der Yacht */
  engine?: EngineToern;
  /** Katamaran mit zwei Motoren */
  twin?: boolean;
}

const T = {
  de: {
    title: 'Törnlogbuch', yacht: 'Yacht', skipper: 'Skipper', crew: 'Crew', legs: 'Etappen', day: 'Tag',
    date: 'Datum', leg: 'Etappe', nm: 'sm', dist: 'Strecke', under: 'Unterwegs', avg: 'Ø Tempo', max: 'Höchsttempo', night: 'Nachts', weather: 'Wind und Wetter',
    total: 'Gesamt', days: 'Tage', entry: 'Logbucheintrag', moments: 'Momente', bay: 'Ankerplatz', page: 'Seite', none: 'Kein Eintrag.',
    foot: 'Erstellt mit Törnclip',
    wxTitle: 'Wetter unterwegs', wxTime: 'Uhrzeit', wxWind: 'Wind', wxDir: 'aus', wxGust: 'Böen', wxHpa: 'Luftdruck', wxSky: 'Wetter', wxDep: 'Abfahrt', wxArr: 'Ankunft', wxSrc: 'Wetterdaten: Open-Meteo.com (CC BY 4.0), an der Position laut GPX',
  },
  pl: {
    title: 'Dziennik rejsu', yacht: 'Jacht', skipper: 'Skipper', crew: 'Załoga', legs: 'Etapy', day: 'Dzień',
    date: 'Data', leg: 'Etap', nm: 'Mm', dist: 'Dystans', under: 'W rejsie', avg: 'Śr. prędkość', max: 'Maks. prędkość', night: 'W nocy', weather: 'Wiatr i pogoda',
    total: 'Razem', days: 'Dni', entry: 'Wpis do dziennika', moments: 'Chwile', bay: 'Kotwicowisko', page: 'Strona', none: 'Brak wpisu.',
    foot: 'Utworzono w Törnclip',
    wxTitle: 'Pogoda w rejsie', wxTime: 'Godz.', wxWind: 'Wiatr', wxDir: 'z kier.', wxGust: 'Porywy', wxHpa: 'Ciśnienie', wxSky: 'Pogoda', wxDep: 'wyjście', wxArr: 'przybycie', wxSrc: 'Dane pogodowe: Open-Meteo.com (CC BY 4.0), w pozycji z GPX',
  },
  en: {
    title: 'Logbook', yacht: 'Yacht', skipper: 'Skipper', crew: 'Crew', legs: 'Legs', day: 'Day',
    date: 'Date', leg: 'Leg', nm: 'nm', dist: 'Distance', under: 'Under way', avg: 'Avg speed', max: 'Top speed', night: 'At night', weather: 'Wind and weather',
    total: 'Total', days: 'Days', entry: 'Log entry', moments: 'Moments', bay: 'Anchorage', page: 'Page', none: 'No entry.',
    foot: 'Made with Törnclip',
    wxTitle: 'Weather under way', wxTime: 'Time', wxWind: 'Wind', wxDir: 'from', wxGust: 'Gusts', wxHpa: 'Pressure', wxSky: 'Weather', wxDep: 'departure', wxArr: 'arrival', wxSrc: 'Weather data: Open-Meteo.com (CC BY 4.0), at the GPX position',
  },
};
const LOCALE: Record<Lang, string> = { de: 'de-DE', pl: 'pl-PL', en: 'en-GB' };

export const PW = 1654;
export const PH = 2339;
export const M = 130;
export const NAVY = '#0b2545';
export const GOLD = '#c8962e';
export const GREY = '#5b6b7b';
export const LINE = '#c9d2db';
const FONT = 'system-ui, Roboto, "Segoe UI", sans-serif';
export const f = (w: number, s: number, italic = false) => `${italic ? 'italic ' : ''}${w} ${s}px ${FONT}`;

export function wrap(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const out: string[] = [];
  for (const para of text.split(/\n+/)) {
    let line = '';
    for (const w of para.split(/\s+/).filter(Boolean)) {
      const t = line ? `${line} ${w}` : w;
      if (ctx.measureText(t).width > maxW && line) {
        out.push(line);
        line = w;
      } else line = t;
    }
    if (line) out.push(line);
  }
  return out;
}

function hm(sec: number | null | undefined): string {
  if (sec == null) return '–';
  const m = Math.round(sec / 60);
  return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')} h`;
}

export function page(): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = Object.assign(document.createElement('canvas'), { width: PW, height: PH });
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, PW, PH);
  ctx.textBaseline = 'top';
  return [c, ctx];
}

/** Kartenausschnitt wie im Film, ohne Überschrift und Zahlen. */
async function mapCrop(route: RouteData, from: string, to: string, dayEnds: number[] | undefined, boat: BoatKind | null, lang: Lang, w: number, h: number, mapStyle: MapStyle = 'seekarte') {
  await prepareRouteMap(route, mapStyle).catch(() => false);
  const c = Object.assign(document.createElement('canvas'), { width: VIDEO.width, height: VIDEO.height });
  const info: DayInfo = { date: '', start: '', dest: '', bay: '', dayText: '' };
  drawRouteCard(
    c.getContext('2d')!,
    route,
    info,
    99,
    { headline: '', startLabel: from, endLabel: to, statsSub: [], dayEnds, drawSec: 1, boat: boat ? { kind: boat, view: 'top' } : null, mapStyle },
    new FilmText({ primary: lang, second: null }),
  );
  // Bereich der Karte im Film (ohne Kopf und Zahlen), auf das Zielformat beschnitten
  const sx = 40, sy = 280, sw = 1000, sh = 1180;
  const k = Math.max(w / sw, h / sh);
  const cw = w / k, ch = h / k;
  const out = Object.assign(document.createElement('canvas'), { width: w, height: h });
  out.getContext('2d')!.drawImage(c, sx + (sw - cw) / 2, sy + (sh - ch) / 2, cw, ch, 0, 0, w, h);
  return out;
}

function footer(ctx: CanvasRenderingContext2D, t: (typeof T)['de'], n: number, total: number, skipper: string): void {
  drawPdfFooter(ctx, {
    left: M,
    right: PW - M,
    lineY: PH - 125,
    text: ownerLine(t.foot, skipper),
    rightText: `${t.page} ${n}/${total}`,
    font: f(400, 26),
    color: GREY,
    line: LINE,
  });
}

function factBoxes(ctx: CanvasRenderingContext2D, y: number, items: [string, string][]): number {
  const gap = 24;
  const n = items.length;
  const w = (PW - 2 * M - gap * (n - 1)) / n;
  items.forEach(([label, value], i) => {
    const x = M + i * (w + gap);
    ctx.fillStyle = '#f2f5f8';
    ctx.beginPath();
    ctx.roundRect(x, y, w, 150, 18);
    ctx.fill();
    ctx.fillStyle = GREY;
    ctx.font = f(500, 28);
    ctx.fillText(label, x + 24, y + 24, w - 48);
    ctx.fillStyle = NAVY;
    ctx.font = f(800, 52);
    ctx.fillText(value, x + 24, y + 66, w - 48);
  });
  return y + 150;
}

/** Kästen mit Überschrift, Wert und kleiner Zeile (Logbuch-Technik). */
function techBoxes(ctx: CanvasRenderingContext2D, y: number, items: [string, string, string][]): number {
  const gap = 24;
  const n = items.length;
  const w = (PW - 2 * M - gap * (n - 1)) / n;
  items.forEach(([label, value, sub], i) => {
    const x = M + i * (w + gap);
    ctx.fillStyle = '#eef3f7';
    ctx.beginPath();
    ctx.roundRect(x, y, w, 150, 18);
    ctx.fill();
    ctx.fillStyle = GOLD;
    ctx.fillRect(x, y + 18, 6, 114);
    ctx.fillStyle = GREY;
    ctx.font = f(500, 26);
    ctx.fillText(label, x + 24, y + 20, w - 40);
    ctx.fillStyle = NAVY;
    ctx.font = f(800, 44);
    ctx.fillText(value, x + 24, y + 56, w - 40);
    if (sub) {
      ctx.fillStyle = GREY;
      ctx.font = f(400, 22);
      ctx.fillText(sub, x + 24, y + 110, w - 40);
    }
  });
  return y + 150;
}

/** Höhe der Wettertabelle (0 ohne Messpunkte). */
function wxTableHeight(samples: WxSample[] | undefined): number {
  return samples?.length ? 56 + 44 + samples.length * 46 + 48 : 0;
}

/** Wettertabelle mit den Messpunkten unterwegs (Abfahrt, alle paar Stunden, Ankunft). */
function wxTable(ctx: CanvasRenderingContext2D, y: number, samples: WxSample[], t: (typeof T)['de'], lang: Lang): number {
  ctx.fillStyle = NAVY;
  ctx.font = f(700, 34);
  ctx.fillText(t.wxTitle, M, y);
  y += 56;
  const W = PW - 2 * M;
  // Spalten: Uhrzeit, Wind, Richtung, Böen, Luftdruck, Wetter
  const cols = [0, 290, 590, 740, 920, 1140].map((x) => M + x);
  const head = [t.wxTime, t.wxWind, t.wxDir, t.wxGust, t.wxHpa, t.wxSky];
  ctx.fillStyle = '#f2f5f8';
  ctx.fillRect(M, y - 6, W, 44);
  ctx.fillStyle = GREY;
  ctx.font = f(600, 24);
  head.forEach((h, i) => ctx.fillText(h, cols[i] + 12, y + 4, (cols[i + 1] ?? M + W) - cols[i] - 20));
  y += 44;
  for (const x of samples) {
    const sky = SKIES.find((k) => k.id === x.sky);
    const bft = lang === 'pl' ? `${x.bft}°B` : lang === 'en' ? `F${x.bft}` : `${x.bft} Bft`;
    const cells = [
      x.hm,
      `${bft} · ${x.kn} kn`,
      x.dir ? dirLabel(x.dir, lang) : '–',
      x.gust != null ? `${x.gust} kn` : '–',
      x.hPa != null ? `${x.hPa} hPa` : '–',
      sky ? `${sky.emoji} ${sky[lang]}` : '–',
    ];
    ctx.font = f(500, 29);
    ctx.fillStyle = NAVY;
    cells.forEach((c, i) => ctx.fillText(c, cols[i] + 12, y + 8, (cols[i + 1] ?? M + W) - cols[i] - 20));
    if (x.kind) {
      ctx.font = f(400, 22);
      ctx.fillStyle = GOLD;
      ctx.fillText(x.kind === 'dep' ? t.wxDep : t.wxArr, cols[0] + 100, y + 14, cols[1] - cols[0] - 110);
    }
    y += 46;
    ctx.strokeStyle = LINE;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(M, y - 2);
    ctx.lineTo(M + W, y - 2);
    ctx.stroke();
  }
  ctx.font = f(400, 22);
  ctx.fillStyle = GREY;
  ctx.fillText(t.wxSrc, M, y + 10, W);
  return y + 48;
}

export async function makeLogbook(d: LogbookData): Promise<File> {
  await preloadLogos();
  const t = T[d.lang];
  const loc = LOCALE[d.lang];
  const num = (n: number) => n.toLocaleString(loc, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const longDate = (iso: string) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
    return m ? new Intl.DateTimeFormat(loc, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(+m[1], +m[2] - 1, +m[3])) : iso;
  };
  const shortDate = (iso: string) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
    return m ? new Intl.DateTimeFormat(loc, { day: '2-digit', month: '2-digit' }).format(new Date(+m[1], +m[2] - 1, +m[3])) : iso;
  };
  const days = [...d.days].sort((a, b) => a.date.localeCompare(b.date));
  const series = engineSeries(days.map((x) => x.log), d.engine?.handover ?? null);
  const series2 = d.twin ? engineSeries(days.map((x) => x.log), d.engine?.handover2 ?? null, true) : null;
  const pages: HTMLCanvasElement[] = [];
  const total = days.length + 1;

  // Deckblatt
  {
    const [c, ctx] = page();
    let y = M;
    const logoH = drawLogo(ctx, false, PW - M - 270, M - 30, 270);
    ctx.fillStyle = GOLD;
    ctx.font = f(700, 40);
    ctx.fillText(`⚓ ${t.title}`, M, y);
    y += 70;
    ctx.fillStyle = NAVY;
    ctx.font = f(800, 84);
    for (const line of wrap(ctx, d.toernName, PW - 2 * M - (logoH ? 300 : 0)).slice(0, 2)) {
      ctx.fillText(line, M, y);
      y += 100;
    }
    if (days.length) {
      ctx.font = f(500, 36);
      ctx.fillStyle = GREY;
      const a = longDate(days[0].date);
      const b = longDate(days[days.length - 1].date);
      ctx.fillText(days.length > 1 ? `${a} – ${b}` : a, M, y, PW - 2 * M);
      y += 70;
    }
    ctx.font = f(400, 34);
    ctx.fillStyle = NAVY;
    const yacht = [d.yacht?.name, d.yacht?.type, d.yacht?.length].filter(Boolean).join(' · ');
    if (yacht) {
      ctx.fillText(`${t.yacht}: ${yacht}`, M, y, PW - 2 * M);
      y += 52;
    }
    ctx.fillText(`${t.skipper}: ${d.skipper}`, M, y, PW - 2 * M);
    y += 52;
    if (d.crew.length) {
      const crewText = `${t.crew}: ` + d.crew.map((m) => `${m.name} (${functionName(d.lang, m.fn)})`).join(', ');
      for (const line of wrap(ctx, crewText, PW - 2 * M).slice(0, 3)) {
        ctx.fillText(line, M, y);
        y += 48;
      }
    }
    y += 24;

    const routes = days.map((x) => x.route).filter((r): r is RouteData => !!r && r.points.length >= 2);
    let nm = 0, sec = 0, night = 0;
    for (const r of routes) {
      nm += r.distanceNm;
      sec += r.durationSec ?? 0;
      night += r.nightSec ?? 0;
    }
    y = factBoxes(ctx, y, [
      [t.days, String(days.length)],
      [t.dist, `${num(nm)} ${t.nm}`],
      [t.under, hm(sec)],
      [t.night, night ? hm(night) : '–'],
    ]) + 36;
    const tot = logTotals(days.map((x) => x.log), d.engine);
    if (tot.any) {
      const lt = LOG_T[d.lang];
      const nights = Object.entries(tot.berths)
        .map(([k, n]) => `${n}× ${lt.berthsShort[k]}`)
        .join(' · ');
      y = techBoxes(ctx, y - 12, [
        d.twin
          ? [lt.engineTotal, tot.engine || tot.engine2 ? `${fmt(tot.engine, d.lang)} / ${fmt(tot.engine2, d.lang)} h` : '–', lt.portStb]
          : [lt.engineTotal, tot.engine ? `${fmt(tot.engine, d.lang)} h` : '–', tot.engFrom != null && tot.engTo != null ? `${fmt(tot.engFrom, d.lang)} → ${fmt(tot.engTo, d.lang)}` : ''],
        [lt.fuelTotal, tot.fuel ? `${fmt(tot.fuel, d.lang, 0)} l` : '–', ''],
        [lt.waterTotal, tot.water ? `${fmt(tot.water, d.lang, 0)} l` : '–', ''],
        [lt.nights, nights ? String(Object.values(tot.berths).reduce((a, b) => a + b, 0)) : '–', nights],
      ]) + 36;
    }

    // Karte links, Etappen rechts
    const mapW = 700;
    const mapH = Math.round((mapW * 1180) / 1000);
    if (routes.length) {
      const merged = mergeRoutes(routes);
      const map = await mapCrop(merged.route, days[0].start, days[days.length - 1].dest, merged.dayEnds, d.boat, d.lang, mapW, mapH, d.mapStyle);
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(M, y, mapW, mapH, 20);
      ctx.clip();
      ctx.drawImage(map, M, y);
      ctx.restore();
    }
    const tx = routes.length ? M + mapW + 50 : M;
    const tw = PW - M - tx;
    ctx.fillStyle = NAVY;
    ctx.font = f(700, 36);
    ctx.fillText(t.legs, tx, y);
    let ty = y + 60;
    const rowH = Math.min(60, Math.max(40, (mapH - 60) / Math.max(1, days.length)));
    const fs = rowH >= 56 ? 30 : 24;
    days.forEach((x, i) => {
      if (ty + rowH > y + mapH + 300) return;
      ctx.strokeStyle = LINE;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(tx, ty + rowH);
      ctx.lineTo(tx + tw, ty + rowH);
      ctx.stroke();
      ctx.font = f(600, fs);
      ctx.fillStyle = GREY;
      ctx.fillText(`${i + 1}. ${shortDate(x.date)}`, tx, ty + (rowH - fs) / 2, 150);
      ctx.fillStyle = NAVY;
      ctx.font = f(500, fs);
      ctx.fillText(`${x.start || '?'} → ${x.dest || '?'}`, tx + 160, ty + (rowH - fs) / 2, tw - 160 - 130);
      ctx.textAlign = 'right';
      ctx.fillText(x.route ? `${num(x.route.distanceNm)} ${t.nm}` : '–', tx + tw, ty + (rowH - fs) / 2, 130);
      ctx.textAlign = 'left';
      ty += rowH;
    });
    footer(ctx, t, 1, total, d.skipper);
    pages.push(c);
  }

  // Eine Seite pro Tag
  for (let i = 0; i < days.length; i++) {
    const x = days[i];
    const [c, ctx] = page();
    let y = M;
    const dayLogo = drawLogo(ctx, false, PW - M - 180, M - 24, 180) ? 210 : 0;
    ctx.fillStyle = GOLD;
    ctx.font = f(700, 34);
    ctx.fillText(`${t.day} ${i + 1} · ${longDate(x.date)}`, M, y, PW - 2 * M - dayLogo);
    y += 60;
    ctx.fillStyle = NAVY;
    ctx.font = f(800, 68);
    ctx.fillText(`${x.start || '?'} → ${x.dest || '?'}`, M, y, PW - 2 * M - dayLogo);
    y += 90;
    if (x.bay) {
      ctx.font = f(500, 34);
      ctx.fillStyle = GREY;
      ctx.fillText(`${t.bay}: ${x.bay}`, M, y, PW - 2 * M);
      y += 56;
    }
    const wx = weatherLine(x.weather, d.lang, true);
    if (wx) {
      ctx.font = f(500, 34);
      ctx.fillStyle = GREY;
      ctx.fillText(`${t.weather}: ${wx}`, M, y, PW - 2 * M);
      y += 56;
    }
    y += 10;
    const r = x.route;
    const a = r ? avgKn(r) : null;
    y = factBoxes(ctx, y, [
      [t.dist, r ? `${num(r.distanceNm)} ${t.nm}` : '–'],
      [t.under, hm(r?.durationSec)],
      [t.avg, a != null ? `${num(a)} kn` : '–'],
      [t.max, r?.maxKn ? `${num(r.maxKn)} kn` : '–'],
      [t.night, r?.nightSec ? hm(r.nightSec) : '–'],
    ]) + 36;

    // Wetter unterwegs (von Open-Meteo); die Karte wird dafür niedriger
    const samples = x.weather?.samples;
    const wxH = wxTableHeight(samples);
    if (samples?.length) y = wxTable(ctx, y, samples, t, d.lang) + 20;

    // Logbuch-Pflichtangaben (Motor, Tanks, Batterie, Liegeplatz, Bemerkungen)
    const log = hasLog(x.log) ? x.log : null;
    let techH = 0;
    if (log) {
      const y0 = y;
      y = techBoxes(ctx, y, logBoxes(log, d.lang, series[i], series2?.[i])) + 24;
      const notes = log.notes.trim();
      if (notes) {
        ctx.font = f(400, 30);
        ctx.fillStyle = '#1d2b3a';
        const lines = wrap(ctx, `${LOG_T[d.lang].notes}: ${notes}`, PW - 2 * M).slice(0, 3);
        for (const line of lines) {
          ctx.fillText(line, M, y);
          y += 42;
        }
        y += 14;
      }
      techH = y - y0;
    }

    // Karte links im Seitenverhältnis des Films, daneben die Momente (Bildunterschriften)
    const mapW = 1000;
    const mapH = Math.max(640, 1180 - (wxH ? wxH + 20 : 0) - techH);
    const caps = (x.captions ?? []).filter(Boolean);
    const colX = M + mapW + 44;
    const colW = PW - M - colX;
    if (r && r.points.length >= 2) {
      const map = await mapCrop(r, x.start, x.dest, undefined, d.boat, d.lang, mapW, mapH, d.mapStyle);
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(M, y, mapW, mapH, 20);
      ctx.clip();
      ctx.drawImage(map, M, y);
      ctx.restore();
      if (caps.length) {
        let cy = y;
        ctx.fillStyle = NAVY;
        ctx.font = f(700, 32);
        ctx.fillText(t.moments, colX, cy);
        cy += 56;
        ctx.font = f(400, 28);
        ctx.fillStyle = GREY;
        for (const cap of caps) {
          for (const [k, line] of wrap(ctx, cap, colW - 30).entries()) {
            if (cy + 40 > y + mapH) break;
            ctx.fillText(k ? line : `• ${line}`, colX + (k ? 26 : 0), cy);
            cy += 40;
          }
          cy += 12;
        }
      }
      y += mapH + 44;
    }
    ctx.fillStyle = NAVY;
    ctx.font = f(700, 38);
    ctx.fillText(t.entry, M, y);
    y += 62;
    const entry = (d.entries[x.date] ?? x.dayText ?? '').trim();
    ctx.font = entry ? f(400, 34) : f(400, 34, true);
    ctx.fillStyle = entry ? '#1d2b3a' : GREY;
    const maxY = PH - 150;
    for (const line of wrap(ctx, entry || t.none, PW - 2 * M)) {
      if (y + 48 > maxY) break;
      ctx.fillText(line, M, y);
      y += 50;
    }
    if (caps.length && !(r && r.points.length >= 2) && y + 120 < maxY) {
      y += 24;
      ctx.fillStyle = NAVY;
      ctx.font = f(700, 30);
      ctx.fillText(t.moments, M, y);
      y += 50;
      ctx.font = f(400, 28);
      ctx.fillStyle = GREY;
      for (const cap of caps) {
        if (y + 40 > maxY) break;
        ctx.fillText(`• ${cap}`, M, y, PW - 2 * M);
        y += 44;
      }
    }
    footer(ctx, t, i + 2, total, d.skipper);
    pages.push(c);
  }

  const blob = await canvasesToPdf(pages, `${t.title} – ${d.toernName}`, 0.88);
  return new File([blob], `${d.fileBase}.pdf`, { type: 'application/pdf' });
}
