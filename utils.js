/* ══════════════════════════════════════════════════════════════
   ELITE SPORTS SCIENCE — utils.js
   Utility condivise: pure helpers + DOM micro-functions.
   Unica dipendenza: state.js (per athName/athById che leggono DB).
   ══════════════════════════════════════════════════════════════ */

import { DB } from './state.js';

// ─────────────────────────────────────────────────────────────
// PURE HELPERS
// ─────────────────────────────────────────────────────────────
export function uid() {
    return Math.random().toString(36).slice(2, 9);
}

export function escHtml(s) {
    return String(s ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
}

export function athName(id) {
    const a = DB.athletes.find(x => x.id === id);
    return a ? a.name : id;
}

export function athById(id) {
    return DB.athletes.find(x => x.id === id) || null;
}

// Upsert non-distruttivo di una voce anthropoHistory per data: fonde con la voce
// esistente dello stesso giorno (preserva notes/skinfolds/bf già presenti) invece di
// sostituirla. `next` deve contenere SOLO le chiavi da impostare (es. {date, weight}
// senza bf se il BF non è stato inserito → il bf esistente resta). Usato dai percorsi
// wellness-derived (confermaWellnessLive, submitFB); saveBodyComp resta a sostituzione
// piena di proposito (editor coach che può svuotare note/pliche).
export function upsertAnthropo(history, next) {
    if (!Array.isArray(history) || !next || !next.date) return;
    const i = history.findIndex(h => h.date === next.date);
    if (i >= 0) history[i] = { ...history[i], ...next };
    else history.push({ ...next });
}

// ─────────────────────────────────────────────────────────────
// DOM HELPERS
// ─────────────────────────────────────────────────────────────
// Toast non bloccante. Retrocompatibile: toast('msg') resta valido.
// opts.type: 'error' | 'success' (colore) · opts.duration: ms (default 2500).
export function toast(msg, opts = {}) {
    const t = document.getElementById('toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.remove('toast-error', 'toast-success');
    if (opts.type === 'error') t.classList.add('toast-error');
    else if (opts.type === 'success') t.classList.add('toast-success');
    t.classList.add('show');
    clearTimeout(t._hideTimer);   // evita che un timer precedente nasconda un toast più recente
    t._hideTimer = setTimeout(() => t.classList.remove('show'), opts.duration || 2500);
}

// ─────────────────────────────────────────────────────────────
// MODALI — accessibilità (dialog + focus-trap). Tutti i .mo passano
// da qui: centralizziamo role/aria-modal/nome, lo spostamento del focus
// all'apertura e il ripristino alla chiusura. Esc + trap del Tab vivono
// in un unico listener globale (initModalA11y). Impatto visivo zero.
// ─────────────────────────────────────────────────────────────
const _FOCUSABLE_SEL = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';
const _moOpener = new Map();   // id modale → elemento che lo ha aperto (per ripristino focus)

// Elementi focusabili e visibili dentro un contenitore.
function _focusables(container) {
    if (!container) return [];
    return Array.from(container.querySelectorAll(_FOCUSABLE_SEL))
        .filter(el => el.offsetParent !== null || el === document.activeElement);
}

// Idempotente: dota il .mo di semantica dialog + nome accessibile (dal .mo-t,
// escludendo il bottone ✕). role preesistente (es. alertdialog) rispettato.
function _ensureModalA11y(el) {
    if (!el) return;
    if (!el.hasAttribute('role'))        el.setAttribute('role', 'dialog');
    if (!el.hasAttribute('aria-modal'))  el.setAttribute('aria-modal', 'true');
    if (!el.hasAttribute('aria-label') && !el.hasAttribute('aria-labelledby')) {
        const t = el.querySelector('.mo-t');
        if (t) {
            // testo del titolo senza il ✕: concateno solo i text node diretti.
            let name = '';
            t.childNodes.forEach(n => { if (n.nodeType === 3) name += n.textContent; });
            name = name.trim();
            if (name) el.setAttribute('aria-label', name);
        }
    }
}

export function openMo(id)  {
    const el = document.getElementById(id);
    if (!el) return;
    _moOpener.set(id, document.activeElement);
    _ensureModalA11y(el);
    el.classList.add('show');
    // porta il focus dentro: primo focusabile della box escluso il ✕, poi la box.
    const box = el.querySelector('.mo-box') || el;
    const first = _focusables(box).find(f => !f.classList.contains('mo-x'));
    if (first) { try { first.focus(); } catch (_) {} }
    else { box.setAttribute('tabindex', '-1'); try { box.focus(); } catch (_) {} }
}
export function closeMo(id) {
    const el = document.getElementById(id);
    if (el) el.classList.remove('show');
    const opener = _moOpener.get(id);
    _moOpener.delete(id);
    // ripristina il focus all'elemento che aveva aperto il modale (se ancora nel DOM).
    if (opener && document.contains(opener)) { try { opener.focus(); } catch (_) {} }
}

// Modale .mo attualmente in cima (ultimo visibile nel DOM order).
function _topMo() {
    const open = Array.from(document.querySelectorAll('.mo.show'));
    return open.length ? open[open.length - 1] : null;
}

// Un solo listener globale: Esc chiude il modale in cima; Tab confina il
// focus al suo interno. Idempotente (schema di initA11yControls).
export function initModalA11y() {
    if (window._modalA11yInit) return;
    window._modalA11yInit = true;

    document.addEventListener('keydown', e => {
        const mo = _topMo();
        if (!mo) return;

        if (e.key === 'Escape') {
            e.preventDefault();
            // Clicca il ✕ del modale: porta già il closer specifico (es.
            // closeVideoModal azzera l'iframe, closeAnnotator pulisce i listener).
            // Fallback a closeMo per i modali senza bottone di chiusura.
            const x = mo.querySelector('.mo-x');
            if (x) x.click(); else closeMo(mo.id);
            return;
        }
        if (e.key !== 'Tab') return;

        const box = mo.querySelector('.mo-box') || mo;
        const items = _focusables(box);
        if (!items.length) { e.preventDefault(); return; }
        const firstEl = items[0];
        const lastEl  = items[items.length - 1];
        const active  = document.activeElement;

        if (!box.contains(active)) {           // focus sfuggito fuori → riportalo dentro
            e.preventDefault();
            firstEl.focus();
        } else if (e.shiftKey && active === firstEl) {
            e.preventDefault();
            lastEl.focus();
        } else if (!e.shiftKey && active === lastEl) {
            e.preventDefault();
            firstEl.focus();
        }
    });
}

// ─────────────────────────────────────────────────────────────
// CHART.JS — lazy loader.
// Chart.js (~65KB gzip) serve SOLO ai pannelli con grafici (analytics,
// progressi, nutrizione, test). Non è più caricato render-blocking nel
// <head>: lo si inietta la prima volta che un grafico serve davvero.
// Idempotente: una sola <script>, promise condivisa.
// ─────────────────────────────────────────────────────────────
let _chartJsPromise = null;
export function ensureChartJs() {
  if (typeof window.Chart !== 'undefined') return Promise.resolve(window.Chart);
  if (_chartJsPromise) return _chartJsPromise;
  _chartJsPromise = new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://cdn.jsdelivr.net/npm/chart.js';
    s.async = true;
    s.onload  = () => resolve(window.Chart);
    s.onerror = () => { _chartJsPromise = null; reject(new Error('Chart.js load failed')); };
    document.head.appendChild(s);
  });
  return _chartJsPromise;
}

// ─────────────────────────────────────────────────────────────
// FORM-CHECK VIDEO (Supabase Storage)
// Bucket privato 'form-checks', path = {athId}/{ts}-{rand}.{ext}.
// I messaggi con media_type='video' portano in media_url il PATH
// (non l'URL pubblico): l'URL firmato è generato on-render e scade.
// ─────────────────────────────────────────────────────────────
export const FORM_CHECK_BUCKET = 'form-checks';
const FORM_CHECK_MAX_BYTES = 50 * 1024 * 1024; // 50MB, allineato al cap del bucket

// Carica un file video nel bucket. Ritorna il path salvato, o lancia con messaggio pulito.
export async function uploadFormCheckVideo(file, athId) {
    if (!window.mySupabase) throw new Error('Connessione assente.');
    if (!file) throw new Error('Nessun file.');
    if (!/^video\//.test(file.type || '')) throw new Error('Serve un file video.');
    if (file.size > FORM_CHECK_MAX_BYTES) {
        throw new Error(`Video troppo grande (max 50MB, il tuo è ${(file.size / 1048576).toFixed(0)}MB).`);
    }
    const ext = (file.name.split('.').pop() || 'mp4').toLowerCase().replace(/[^a-z0-9]/g, '') || 'mp4';
    const path = `${athId}/${Date.now()}-${uid()}.${ext}`;
    const { error } = await window.mySupabase.storage
        .from(FORM_CHECK_BUCKET)
        .upload(path, file, { contentType: file.type, upsert: false });
    if (error) throw new Error(error.message || 'Upload fallito.');
    return path;
}

// Genera un URL firmato (default 2h) per un path del bucket. Null se fallisce.
export async function signFormCheckUrl(path, expiresSec = 7200) {
    if (!window.mySupabase || !path) return null;
    try {
        const { data, error } = await window.mySupabase.storage
            .from(FORM_CHECK_BUCKET)
            .createSignedUrl(path, expiresSec);
        if (error) return null;
        return data ? data.signedUrl : null;
    } catch { return null; }
}

// Post-processa un container di chat: per ogni <video data-mpath> firma il path e imposta la src.
export async function hydrateMediaBubbles(container) {
    if (!container) return;
    const vids = container.querySelectorAll('video[data-mpath]:not([data-hydrated])');
    for (const v of vids) {
        v.setAttribute('data-hydrated', '1');
        const url = await signFormCheckUrl(v.getAttribute('data-mpath'));
        if (url) v.src = url;
        else {
            const err = document.createElement('div');
            err.style.cssText = 'font-size:11px;color:var(--muted);padding:6px 0';
            err.textContent = 'Video non disponibile';
            v.replaceWith(err);
        }
    }
}

// HTML di una bolla-video (placeholder: la src è iniettata da hydrateMediaBubbles).
export function mediaBubbleHtml(path, caption, isMine) {
    const cap = caption && caption.trim()
        ? `<div style="font-size:11.5px;color:${isMine ? '#000' : 'var(--text)'};opacity:.85;margin-top:5px;word-break:break-word">${escHtml(caption)}</div>`
        : '';
    return `<video data-mpath="${escHtml(path)}" controls preload="metadata" playsinline
        style="max-width:100%;width:220px;border-radius:10px;background:#000;display:block"></video>${cap}`;
}

// ─────────────────────────────────────────────────────────────
// FOTO-PROGRESSI (Supabase Storage, bucket privato 'progress-photos')
// Stesso pattern del form-check: il metadato salva il PATH (non l'URL
// pubblico), l'URL firmato è generato on-render e scade. I metadati
// (data/posa/path) vivono in atleti.progress_photos (JSONB).
// ─────────────────────────────────────────────────────────────
export const PROGRESS_PHOTO_BUCKET = 'progress-photos';
const PROGRESS_PHOTO_MAX_BYTES = 10 * 1024 * 1024; // 10MB, allineato al cap del bucket

// Carica un'immagine nel bucket. Ritorna il path salvato, o lancia con messaggio pulito.
export async function uploadProgressPhoto(file, athId) {
    if (!window.mySupabase) throw new Error('Connessione assente.');
    if (!file) throw new Error('Nessun file.');
    if (!/^image\//.test(file.type || '')) throw new Error('Serve un\'immagine.');
    if (file.size > PROGRESS_PHOTO_MAX_BYTES) {
        throw new Error(`Immagine troppo grande (max 10MB, la tua è ${(file.size / 1048576).toFixed(0)}MB).`);
    }
    const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
    const path = `${athId}/${Date.now()}-${uid()}.${ext}`;
    const { error } = await window.mySupabase.storage
        .from(PROGRESS_PHOTO_BUCKET)
        .upload(path, file, { contentType: file.type, upsert: false });
    if (error) throw new Error(error.message || 'Upload fallito.');
    return path;
}

// Genera un URL firmato (default 2h) per un path del bucket foto. Null se fallisce.
export async function signProgressPhotoUrl(path, expiresSec = 7200) {
    if (!window.mySupabase || !path) return null;
    try {
        const { data, error } = await window.mySupabase.storage
            .from(PROGRESS_PHOTO_BUCKET)
            .createSignedUrl(path, expiresSec);
        if (error) return null;
        return data ? data.signedUrl : null;
    } catch { return null; }
}

// Post-processa un container: per ogni <img data-ppath> firma il path e imposta la src.
export async function hydratePhotoThumbs(container) {
    if (!container) return;
    const imgs = container.querySelectorAll('img[data-ppath]:not([data-hydrated])');
    for (const im of imgs) {
        im.setAttribute('data-hydrated', '1');
        const url = await signProgressPhotoUrl(im.getAttribute('data-ppath'));
        if (url) im.src = url;
        else im.setAttribute('alt', 'Foto non disponibile');
    }
}

// ─────────────────────────────────────────────────────────────
// FORM-CHECK ANNOTAZIONI (overlay vettoriale sincronizzato ai timestamp)
// Un'annotazione = { v:1, shapes:[ {id,t,type,color,...} ] } salvata in
// messages.annotations. shape.t = secondi nel video; coord normalizzate 0..1
// sul content-rect del frame (così l'allineamento regge su schermi diversi).
// type 'pen' → { pts:[[x,y],...], w }; type 'text' → { x, y, text }.
// ─────────────────────────────────────────────────────────────

export function hasAnnotations(msg) {
    return !!(msg && msg.annotations && Array.isArray(msg.annotations.shapes) && msg.annotations.shapes.length);
}

// Rettangolo reale del frame dentro l'elemento <video> (letterbox object-fit:contain),
// in px relativi all'elemento. Senza dimensioni intrinseche → usa l'intero box.
export function videoContentRect(videoEl) {
    if (!videoEl) return { x: 0, y: 0, w: 0, h: 0 };
    const bw = videoEl.clientWidth, bh = videoEl.clientHeight;
    const vw = videoEl.videoWidth, vh = videoEl.videoHeight;
    if (!vw || !vh || !bw || !bh) return { x: 0, y: 0, w: bw, h: bh };
    const scale = Math.min(bw / vw, bh / vh);
    const w = vw * scale, h = vh * scale;
    return { x: (bw - w) / 2, y: (bh - h) / 2, w, h };
}

const _snapT = (t) => Math.round((t || 0) * 1000) / 1000;

// Shapes del momento attivo a t: il momento "vive" dal suo timestamp fino a quello
// del momento successivo. Prima del primo momento → [].
export function activeMomentShapes(shapes, t) {
    if (!Array.isArray(shapes) || !shapes.length) return [];
    const moments = [...new Set(shapes.map(s => _snapT(s.t)))].sort((a, b) => a - b);
    let active = null;
    for (const m of moments) { if (m <= t + 1e-3) active = m; else break; }
    if (active === null) return [];
    return shapes.filter(s => _snapT(s.t) === active);
}

// Momenti distinti ordinati con conteggio shapes (per lista + markers scrubber).
export function annotationMoments(shapes) {
    if (!Array.isArray(shapes) || !shapes.length) return [];
    const map = new Map();
    for (const s of shapes) { const t = _snapT(s.t); map.set(t, (map.get(t) || 0) + 1); }
    return [...map.entries()].map(([t, count]) => ({ t, count })).sort((a, b) => a.t - b.t);
}

// Disegna gli shapes sul contesto 2D. rect = content-rect (px); coord shape 0..1.
export function drawAnnotationShapes(ctx, shapes, rect) {
    if (!ctx || !Array.isArray(shapes) || !rect || !rect.w || !rect.h) return;
    const { x, y, w, h } = rect;
    const px = (nx) => x + nx * w, py = (ny) => y + ny * h;
    for (const s of shapes) {
        ctx.save();
        ctx.strokeStyle = s.color || '#ff3b30';
        ctx.fillStyle = s.color || '#ff3b30';
        ctx.lineJoin = 'round'; ctx.lineCap = 'round';
        if (s.type === 'pen' && Array.isArray(s.pts) && s.pts.length) {
            ctx.lineWidth = Math.max(2, (s.w || 0.006) * w);
            if (s.pts.length === 1) {
                ctx.beginPath();
                ctx.arc(px(s.pts[0][0]), py(s.pts[0][1]), ctx.lineWidth / 2, 0, Math.PI * 2);
                ctx.fill();
            } else {
                ctx.beginPath();
                ctx.moveTo(px(s.pts[0][0]), py(s.pts[0][1]));
                for (let i = 1; i < s.pts.length; i++) ctx.lineTo(px(s.pts[i][0]), py(s.pts[i][1]));
                ctx.stroke();
            }
        } else if (s.type === 'text' && s.text) {
            const fs = Math.max(13, 0.04 * h);
            ctx.font = `700 ${fs}px Inter, system-ui, sans-serif`;
            ctx.textBaseline = 'top';
            const tx = px(s.x || 0), ty = py(s.y || 0);
            const mw = ctx.measureText(s.text).width;
            const padX = fs * 0.4, padY = fs * 0.25;
            ctx.fillStyle = 'rgba(0,0,0,0.55)';
            ctx.fillRect(tx - padX, ty - padY, mw + padX * 2, fs + padY * 2);
            ctx.fillStyle = s.color || '#ffd60a';
            ctx.fillText(s.text, tx, ty);
        }
        ctx.restore();
    }
}

export function updateCloudStatus(statusKey) {
    const dot = document.getElementById('save-dot');
    const txt = document.getElementById('save-txt');
    if (!dot || !txt) return;

    dot.style.animation = 'none';
    const timeStr = new Date().getHours() + ':' + String(new Date().getMinutes()).padStart(2, '0');

    switch (statusKey) {
        case 'saving':
            dot.style.background = '#ff7a55'; txt.style.color = '#ff7a55';
            txt.textContent = 'Sincronizzazione...';
            dot.style.animation = 'pulse 0.8s infinite alternate';
            break;
        case 'cloud':
            dot.style.background = 'var(--teal)'; txt.style.color = 'var(--text)';
            txt.textContent = 'Cloud Sincronizzato ' + timeStr;
            break;
        case 'local':
            dot.style.background = 'var(--blue)'; txt.style.color = 'var(--blue)';
            txt.textContent = 'Salvato in Locale ' + timeStr;
            break;
        case 'error':
            dot.style.background = '#ef4444'; txt.style.color = '#ef4444';
            txt.textContent = 'Errore Cloud';
            break;
    }
}

// ─────────────────────────────────────────────────────────────
// APP ATLETA v4 — micro-interazioni + tema grafici
// ─────────────────────────────────────────────────────────────

// Colori sRGB equivalenti ai token oklch (il canvas di Chart.js non risolve var(--x)).
export const AX = {
    accent:   '#FF9044',   // oklch(0.76 0.16 52)
    accentHi: '#FFB160',   // oklch(0.83 0.14 62)
    accentLo: '#EB6F32',   // oklch(0.68 0.17 44)
    neutral:  '#9AA3AE',   // --mono-dim (serie secondaria)
    tick:     '#6B7480',
    grid:     'rgba(255,255,255,0.05)',
    bg:       '#0A0C0F',
    mono:     "'IBM Plex Mono', monospace",
};

// Riempimento verticale accento → trasparente, calcolato sull'area reale del grafico.
export function axAreaFill(alphaTop = 0.32) {
    return (c) => {
        const { ctx, chartArea } = c.chart;
        if (!chartArea) return `rgba(255,144,68,${alphaTop / 3})`;
        const g = ctx.createLinearGradient(0, chartArea.top, 0, chartArea.bottom);
        g.addColorStop(0, `rgba(255,144,68,${alphaTop})`);
        g.addColorStop(0.65, `rgba(255,144,68,${alphaTop / 5})`);
        g.addColorStop(1, 'rgba(255,144,68,0)');
        return g;
    };
}

// Opzioni condivise: tooltip scuro, assi mono, griglia tratteggiata, animazione morbida.
export function axChartOptions(extra = {}) {
    const font = { family: AX.mono, size: 9.5, weight: '500' };
    return {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        animation: { duration: 900, easing: 'easeOutQuart' },
        layout: { padding: { top: 8, right: 6 } },
        plugins: {
            legend: { display: false },
            tooltip: {
                backgroundColor: 'rgba(17,20,25,.96)',
                borderColor: 'rgba(255,144,68,.35)', borderWidth: 1,
                titleColor: '#9AA3AE', bodyColor: '#E6E9ED',
                titleFont: { family: AX.mono, size: 10, weight: '500' },
                bodyFont:  { family: AX.mono, size: 12, weight: '600' },
                padding: 10, cornerRadius: 10, displayColors: false, caretSize: 5,
            },
        },
        scales: {
            x: { grid: { display: false }, border: { display: false },
                 ticks: { color: AX.tick, font, maxRotation: 0, autoSkip: true, maxTicksLimit: 6 } },
            y: { grid: { color: AX.grid }, border: { display: false, dash: [3, 4] },
                 ticks: { color: AX.tick, font, maxTicksLimit: 5, padding: 6 } },
        },
        ...extra,
    };
}

// Range Y onesto: almeno ±4% del valore, così 147→150 kg non sembra un salto verticale.
export function axHonestRange(values, minPadPct = 0.04) {
    const v = values.filter(x => isFinite(x) && x > 0);
    if (!v.length) return {};
    const lo = Math.min(...v), hi = Math.max(...v);
    const pad = Math.max((hi - lo) * 0.25, hi * minPadPct);
    return { suggestedMin: Math.floor(lo - pad), suggestedMax: Math.ceil(hi + pad) };
}

// Evidenzia solo l'ultimo punto (il "tu, adesso"): gli altri restano linea pulita.
export function axLastPointOnly(n, r = 5) {
    return Array.from({ length: n }, (_, i) => (i === n - 1 ? r : 0));
}

// Ingresso pannello atleta: count-up dei numeri KPI + sweep del ring readiness.
// Solo animazione visiva: il testo finale resta identico a quello renderizzato.
export function playEntrance(panel) {
    if (!panel || !document.body.classList.contains('is-athlete')) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

    // Esclusi i KPI live della sessione: endWorkout() li rilegge dal DOM.
    panel.querySelectorAll('.kpi-v, .ring-n, .ax-stat-v, .ax-rec-v').forEach(el => {
        if (el.closest('#p-sessione')) return;
        const node = [...el.childNodes].find(n => n.nodeType === 3 && n.textContent.trim());
        if (!node) return;
        const m = node.textContent.match(/^(\s*)(\d+(?:\.\d+)?)(.*)$/s);
        if (!m) return;
        const target = parseFloat(m[2]);
        if (!isFinite(target) || target === 0) return;
        const dec = (m[2].split('.')[1] || '').length;
        const t0 = performance.now(), dur = 750;
        const step = now => {
            if (!node.isConnected) return;            // ri-render nel frattempo: stop
            const p = Math.min(1, (now - t0) / dur);
            const e = 1 - Math.pow(1 - p, 3);
            node.textContent = m[1] + (target * e).toFixed(dec) + m[3];
            if (p < 1) requestAnimationFrame(step);
        };
        node.textContent = m[1] + (0).toFixed(dec) + m[3];
        requestAnimationFrame(step);
    });

    const ring = panel.querySelector('#ring-f');
    if (ring) {
        const final = ring.style.strokeDashoffset;
        ring.style.transition = 'none';
        ring.style.strokeDashoffset = '289';
        ring.getBoundingClientRect();                 // forza il reflow
        ring.style.transition = '';
        requestAnimationFrame(() => { ring.style.strokeDashoffset = final; });
    }
}

// ─────────────────────────────────────────────────────────────
// MESOCICLO A BLOCCHI (fasi) — helper puri, condivisi coach/atleta
//
// Un mesociclo = sequenza di blocchi. Ogni blocco copre un intervallo
// di settimane [weekStart..weekEnd] e ha il PROPRIO split (sedute) +
// esercizi. La progressione per-settimana esistente gestisce il carico
// DENTRO il blocco. Il blocco attivo è determinato dalla data d'inizio
// mesociclo (mesoStartDate): settimana = giorni_trascorsi / 7.
//
// Retro-compatibilità: una scheda senza `blocks`/`blockId` = un blocco
// unico implicito che copre 1..duration → comportamento identico al
// vecchio (tutte le sedute sempre visibili).
// ─────────────────────────────────────────────────────────────

/** Normalizza la scheda: garantisce almeno un blocco e blockId su ogni seduta. Muta e ritorna sch. */
export function ensureBlocks(sch) {
    if (!sch) return sch;
    if (!Array.isArray(sch.sessions)) sch.sessions = [];
    const dur = sch.duration || 4;
    if (!Array.isArray(sch.blocks) || sch.blocks.length === 0) {
        const blockId = 'blk_default';
        sch.blocks = [{
            id: blockId, name: 'Blocco 1', weekStart: 1, weekEnd: dur,
            phase: sch.phase || '',
            scheduledDays: [...(sch.scheduledDays || [])]
        }];
        sch.sessions.forEach(s => { if (!s.blockId) s.blockId = blockId; });
    }
    // Ogni seduta deve puntare a un blocco esistente (riassegna gli orfani al primo).
    const validIds = new Set(sch.blocks.map(b => b.id));
    sch.sessions.forEach(s => { if (!validIds.has(s.blockId)) s.blockId = sch.blocks[0].id; });
    return sch;
}

/** Settimana corrente del mesociclo dalla data d'inizio, o null se non impostata. Clampata a [1, duration]. */
export function mesoWeekFromDate(sch) {
    if (!sch || !sch.mesoStartDate) return null;
    const start = new Date(sch.mesoStartDate + 'T00:00:00');
    if (isNaN(start.getTime())) return null;
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const diffDays = Math.floor((today - start) / 86400000);
    const dur = sch.duration || 4;
    if (diffDays < 0) return 1;
    return Math.min(dur, Math.floor(diffDays / 7) + 1);
}

/** Blocco attivo per una data settimana. null quando 0/1 blocco (→ tutte le sedute visibili, legacy). */
export function activeBlock(sch, week) {
    if (!sch || !Array.isArray(sch.blocks) || sch.blocks.length <= 1) return null;
    const w = week || 1;
    return sch.blocks.find(b => w >= (b.weekStart || 1) && w <= (b.weekEnd || 9999))
        || sch.blocks[sch.blocks.length - 1];   // oltre l'ultimo blocco → resta sull'ultimo
}

/** Sedute visibili nella settimana indicata (filtrate sul blocco attivo). */
export function sessionsForWeek(sch, week) {
    if (!sch || !Array.isArray(sch.sessions)) return [];
    const blk = activeBlock(sch, week);
    if (!blk) return sch.sessions;
    const f = sch.sessions.filter(s => s.blockId === blk.id);
    return f.length ? f : sch.sessions;   // safety: blocco senza sedute → non nascondere tutto
}

/** Giorni programmati effettivi per la settimana (del blocco attivo, con fallback a livello scheda). */
export function activeScheduledDays(sch, week) {
    const blk = activeBlock(sch, week);
    if (blk && Array.isArray(blk.scheduledDays) && blk.scheduledDays.length) return blk.scheduledDays;
    return (sch && sch.scheduledDays && sch.scheduledDays.length) ? sch.scheduledDays : null;
}

/* ─── Suggerimento carico data-driven ────────────────────────────────────
 *  Trasforma i dati reali già raccolti (oggi inerti) in un suggerimento di carico
 *  DIFENDIBILE per la prossima settimana, con metodologia S&C citabile:
 *    • e1RM (Epley) come giudice oggettivo del trend di forza
 *    • Regola 2-for-2 (NSCA, Baechle & Earle) come trigger dell'incremento
 *    • Doppia progressione (NSCA Essentials) come framework reps→carico
 *    • RIR↔%1RM (Zourdos et al. 2016) per dimensionare il salto
 *  Funzione PURA (nessuna dipendenza DOM): legge solo DB.sessions, già durevole.
 *  Honest limit: il RPE/RIR per-serie NON è storicizzato → il salto usa il RIR
 *  *programmato* + reps reali vs range + trend e1RM (proxy ragionevole), ed è
 *  advisory (mai un automatismo cieco). Ritorna { kg, reason, stall, noData, ... }.
 */
function _parseNums(spec) {
    // Estrae i numeri interi da uno schema reps ("8", "6-8", "6,8,10", "8 + 4 Parziali").
    const m = String(spec == null ? '' : spec).match(/\d+/g);
    return m ? m.map(Number).filter(n => n > 0) : [];
}
function _relAge(iso) {
    // Etichetta relativa breve (copia autocontenuta: utils non può importare da workout per via ciclica).
    const d = new Date(iso + 'T00:00:00');
    const now = new Date(new Date().toISOString().slice(0, 10) + 'T00:00:00');
    const days = Math.round((now - d) / 86400000);
    if (days <= 0) return 'oggi';
    if (days === 1) return 'ieri';
    if (days < 14) return `${days} gg fa`;
    const wk = Math.round(days / 7);
    if (wk < 9) return `${wk} sett. fa`;
    return `${Math.round(days / 30)} mesi fa`;
}
function _roundPlate(x, light) {
    const step = light ? 1.25 : 2.5;
    return Math.round(x / step) * step;
}
function _incFor(kg, rir) {
    // Incremento evidence-informed, modulato dalla taglia del carico (euristica: carico
    // alto ≈ fondamentale multi-articolare, tollera salti maggiori) e dal RIR target.
    let pct = kg >= 60 ? 0.05 : (kg >= 30 ? 0.035 : 0.025);
    if (rir != null) { if (rir <= 1) pct *= 0.6; }   // vicino al cedimento → prudente
    const light = kg < 20;
    const inc = _roundPlate(kg * pct, light);
    return Math.max(light ? 1.25 : 2.5, inc);         // mai sotto il disco minimo reale
}
export function suggestNextLoad(exName, athId, opts = {}) {
    const { repTarget, rirTarget, programmedKg } = opts;
    const today = new Date().toISOString().slice(0, 10);
    const mine = (DB.sessions || []).filter(s => s.athlete === athId && s.date && s.date < today);

    // 1. Top set reale dell'ultima sessione passata su questo esercizio
    let last = null, nLogged = 0;
    mine.forEach(s => {
        const d = s.donePerExercise && s.donePerExercise[exName];
        if (!d || !(d.kg > 0)) return;
        nLogged++;                                   // sedute reali su questo esercizio (qualità del dato)
        if (!last || s.date > last.date) last = { kg: d.kg, reps: d.reps || 0, date: s.date };
    });
    if (!last) return { kg: null, reason: 'Nessun dato reale ancora su questo esercizio.', stall: false, noData: true, programmedKg };

    // Confidenza = quanto è robusto il suggerimento, in funzione delle sedute reali disponibili.
    const confidence = nLogged >= 4 ? 'alta' : (nLogged >= 2 ? 'media' : 'bassa');
    const ageLbl = _relAge(last.date);

    // 2. Range reps target dallo schema programmato
    const nums = _parseNums(repTarget);
    if (!nums.length) {
        // Schema non numerico (es. "al RIR", "max") → logica reps non applicabile: resto onesto
        return { kg: null, reason: `Ultima volta ${last.kg}kg × ${last.reps} (${ageLbl}). Schema reps non numerico → suggerimento non applicabile.`, stall: false, noData: false, programmedKg, lastKg: last.kg, lastReps: last.reps, ageLabel: ageLbl, confidence, nSessions: nLogged };
    }
    const rMin = Math.min(...nums), rMax = Math.max(...nums);
    const single = rMin === rMax;                    // target singolo → 2-for-2 vero (+2 reps)
    const readyAt = single ? rMin + 2 : rMax;        // soglia "pronto ad aumentare il carico"
    const rir = rirTarget != null && String(rirTarget).trim() !== '' && !isNaN(parseInt(rirTarget)) ? parseInt(rirTarget) : null;
    const repLabel = single ? `${rMin}` : `${rMin}-${rMax}`;

    // 3. Trend e1RM (Epley) cronologico per questa alzata
    const series = mine
        .filter(s => s.e1rmPerExercise && s.e1rmPerExercise[exName] > 0)
        .sort((a, b) => (a.date < b.date ? -1 : 1))
        .map(s => s.e1rmPerExercise[exName]);
    const n = series.length;
    // Stallo: e1RM non più alto di 2 sedute fa (piatto/in calo) → NON spingere carico nel plateau
    const stall = n >= 3 && series[n - 1] <= series[n - 3];

    // 4. Decisione (doppia progressione + 2-for-2, con guardia e1RM)
    if (stall) {
        const deload = _roundPlate(last.kg * 0.9, last.kg < 20);
        return {
            kg: last.kg, stall: true, noData: false, programmedKg, lastKg: last.kg, lastReps: last.reps, ageLabel: ageLbl, confidence, nSessions: nLogged,
            reason: `e1RM fermo nelle ultime sedute (plateau) → non aumentare il carico: mantieni ${last.kg}kg o valuta un deload a ~${deload}kg / cambio esercizio.`
        };
    }
    if (last.reps >= readyAt) {
        const inc = _incFor(last.kg, rir);
        const newKg = _roundPlate(last.kg + inc, last.kg < 20);
        const rule = single ? `2-for-2 (NSCA): ${last.reps} reps vs target ${repLabel}` : `range ${repLabel} saturato (${last.reps} reps)`;
        return {
            kg: newKg, stall: false, noData: false, programmedKg, lastKg: last.kg, lastReps: last.reps, ageLabel: ageLbl, confidence, nSessions: nLogged,
            reason: `${rule} (${ageLbl}) → +${+(newKg - last.kg).toFixed(2)}kg = ${newKg}kg, riparti da ${rMin} reps.`
        };
    }
    if (last.reps >= rMin) {
        return {
            kg: last.kg, stall: false, noData: false, programmedKg, lastKg: last.kg, lastReps: last.reps, ageLabel: ageLbl, confidence, nSessions: nLogged,
            reason: `${last.reps}/${rMax} reps (${ageLbl}) → resta a ${last.kg}kg e punta al top del range (doppia progressione), poi aumenta.`
        };
    }
    return {
        kg: last.kg, stall: false, noData: false, programmedKg, lastKg: last.kg, lastReps: last.reps, ageLabel: ageLbl, confidence, nSessions: nLogged,
        reason: `${last.reps} reps sotto il target ${repLabel} (${ageLbl}) → consolida ${last.kg}kg prima di salire.`
    };
}

/**
 * Converte un oggetto sessione locale (camelCase) in una riga cloud che contiene
 * SOLO le colonne realmente esistenti nella tabella `sessions`.
 * Evita il bug PGRST204: uno spread {...sessObj} portava chiavi non-colonna
 * (athlete, session, sRPE, maxE1rm, e1rmDom, e1rmNDom) → upsert 400 e sessione
 * mai salvata (storico/calendario non aggiornati) mentre il messaggio in chat sì.
 */
export function sessionCloudRow(s) {
    return {
        id:           s.id,
        athlete_id:   s.athlete,
        date:         s.date,
        session_name: s.session,
        session_type: s.sessionType || 'Palestra',
        week:         s.week,
        phase:        s.phase,
        readiness:    s.readiness,
        vol:          s.vol,
        srpe:         s.sRPE,
        rpe:          s.rpe,
        qual:         s.qual,
        hrv:          s.hrv || 0,
        max_e1rm:     s.maxE1rm  || 0,
        e1rm_dom:     s.e1rmDom  || 0,
        e1rm_ndom:    s.e1rmNDom || 0,
        doms:         s.doms  || '',
        flag:         s.flag  || '',
        notes:        s.notes || '',
        reply:        s.reply || '',
        variations:   s.variations || '',
        done_per_exercise: s.donePerExercise || {},
        sets_per_exercise: s.setsPerExercise || {},
        e1rm_per_exercise: s.e1rmPerExercise || {}
    };
}

/**
 * Converte un messaggio locale in una riga cloud `messages`, con SOLO le colonne
 * realmente esistenti. Esclude il campo locale `_synced` (come sessionCloudRow).
 * L'id è un UUID generato lato client → upsert idempotente (la colonna è
 * UUID PRIMARY KEY, il realtime rimatcha per id → nessun duplicato).
 */
export function messageCloudRow(m) {
    const row = {
        id:         m.id,
        athlete_id: m.athlete_id,
        from_type:  m.from_type,
        content:    m.content,
        created_at: m.created_at
    };
    if (m.read_at)    row.read_at    = m.read_at;
    if (m.media_url)  row.media_url  = m.media_url;
    if (m.media_type) row.media_type = m.media_type;
    return row;
}

/**
 * Invio ottimistico di un messaggio in chat (coach↔atleta). Fratello single-item di
 * reconcilePending per la tabella `messages`: costruisce il msg con id UUID client +
 * `_synced:false`, lo appende SUBITO a `DB.messages[athId]` (ottimistico), persiste e
 * prova l'upsert cloud in background; su errore/offline resta `_synced:false` →
 * reconcileUnsyncedMessages() lo recupera. id UUID → upsert idempotente, il realtime
 * rimatcha per id (nessun duplicato). `messageCloudRow` esclude `_synced` dal cloud.
 *
 * Ritorno SINCRONO del `msg` creato: la parte ottimistica (build+push+saveDB) è sincrona
 * → il caller può fare render/push notification/toast di successo subito. I side-effect
 * specifici del contesto (render coach vs atleta, push, toast, updateMsgBadge, input)
 * restano nel call-site (come reconcilePending lascia collect/after ai moduli).
 *
 *  - from_type  : 'coach' | 'athlete'.
 *  - content    : testo del messaggio.
 *  - read_at    : ISO se il mittente lo considera già letto (il coach legge i propri); altrimenti omesso.
 *  - media_url / media_type : per i form-check video.
 *  - persist    : se true (default) saveDB prima e dopo l'upsert; false per il nudge
 *                 (comportamento storico: non persiste localmente).
 *  - onError(e) : callback opzionale su errore/eccezione cloud (toast caller-specifico).
 *                 Assente = silenzioso (come il nudge / il riepilogo _saveAndSend).
 */
export function sendChatMessage(athId, { from_type, content, read_at, media_url, media_type, persist = true, onError } = {}) {
    const msg = { id: crypto.randomUUID(), athlete_id: athId, from_type, content,
                  created_at: new Date().toISOString(), _synced: false };
    if (read_at)    msg.read_at    = read_at;
    if (media_url)  msg.media_url  = media_url;
    if (media_type) msg.media_type = media_type;
    if (!DB.messages) DB.messages = {};
    if (!DB.messages[athId]) DB.messages[athId] = [];
    DB.messages[athId].push(msg);
    if (persist) window.saveDB?.();
    if (window.mySupabase) {
        window.mySupabase.from('messages').upsert([messageCloudRow(msg)])
            .then(({ error }) => {
                if (error) { console.error('[sendChatMessage]', error); onError?.(error); return; }
                msg._synced = true;
                if (persist) window.saveDB?.();
            })
            .catch((e) => { console.error('[sendChatMessage]', e); onError?.(e); });
    }
    return msg;
}

/**
 * Scheletro condiviso delle riconciliazioni offline (sessions/messages/wellness).
 * Centralizza il contratto comune: guard online/supabase → raccogli il pending →
 * (opz.) status 'saving' → upsert batch → on-error console+status → on-success
 * side-effect per-item + callback finale + (opz.) status 'cloud'. Nessun polling.
 *
 *  - table      : nome tabella Supabase.
 *  - collect()  : ritorna l'array del pending (closure sul modulo chiamante → mantiene
 *                 accesso ai privati, es. _readPendingWellness). Array vuoto = no-op.
 *  - toRow(item): mappa item→riga cloud (default identità, per righe già cloud-shaped).
 *  - onEach(item, row) : side-effect per elemento sincronizzato (es. _synced=true).
 *  - after()    : callback finale (es. saveDB + updateMsgBadge).
 *  - showStatus : se true, gestisce updateCloudStatus 'saving'/'cloud'/'error'
 *                 (messages NON mostra lo status → false).
 */
export function reconcilePending({ table, collect, toRow = (x) => x, onEach, after, showStatus = false }) {
    if (!window.mySupabase || !navigator.onLine) return;
    const items = collect();
    if (!items || !items.length) return;
    if (showStatus) updateCloudStatus('saving');
    const rows = items.map(toRow);
    window.mySupabase.from(table).upsert(rows)
        .then(({ error }) => {
            if (error) {
                console.error('[reconcile ' + table + ']', error);
                if (showStatus) updateCloudStatus('error');
                return;
            }
            if (onEach) items.forEach((it, i) => onEach(it, rows[i]));
            if (after) after();
            if (showStatus) updateCloudStatus('cloud');
        });
}

// ─────────────────────────────────────────────────────────────
// ACCESSIBILITÀ — navigazione da tastiera per i controlli non-semantici
// I controlli cliccabili dell'app sono spesso <div>/<span> con onclick inline
// (wellness pills, bottom-bar, switch lingua…): non raggiungibili da Tab né
// attivabili da Enter/Space. Qui NON cambiamo i tag (resterebbe identica la
// grafica): aggiungiamo solo role/tabindex + un unico listener keydown delegato.
// Idempotente e a impatto visivo zero (il focus ring compare solo via :focus-visible).
// ─────────────────────────────────────────────────────────────
const A11Y_NATIVE = new Set(['BUTTON', 'A', 'INPUT', 'SELECT', 'TEXTAREA', 'LABEL', 'OPTION']);

export function initA11yControls() {
    if (window._a11yInit) return;
    window._a11yInit = true;

    // 1) Rendi focusabili e annunciabili i controlli onclick non-semantici.
    document.querySelectorAll('[onclick]').forEach(el => {
        if (A11Y_NATIVE.has(el.tagName)) return;
        if (!el.hasAttribute('role'))     el.setAttribute('role', 'button');
        if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '0');
    });

    // 2) Un solo listener delegato: Enter/Space attivano i [role=button] non nativi,
    //    inoltrando al loro onclick via .click(). Space va prevenuto (evita lo scroll).
    //    Per un keydown il target è già l'elemento focalizzato (solo lui ha tabindex):
    //    si controlla e.target direttamente, senza risalire agli antenati — così un
    //    controllo nativo annidato mantiene il suo comportamento e non c'è doppio-fire.
    document.addEventListener('keydown', e => {
        if (e.key !== 'Enter' && e.key !== ' ' && e.key !== 'Spacebar') return;
        const el = e.target;
        if (!el || A11Y_NATIVE.has(el.tagName)) return;
        if (el.getAttribute && el.getAttribute('role') === 'button') {
            e.preventDefault();
            el.click();
        }
    });
}
