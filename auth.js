/* ══════════════════════════════════════════════════════════════
   ELITE SPORTS SCIENCE — auth.js
   Responsabilità:
     1. Inizializzazione client Supabase
     2. Flusso di Login (codice atleta + admin/coach)
     3. Onboarding atleta (wizard multi-step)
     4. Bootstrap applicazione: initApp(), loadDB()
     5. Registrazione Service Worker
   ══════════════════════════════════════════════════════════════ */

import { DB, KEY, replaceDB, appState } from './state.js';
import { toast, escHtml, ensureBlocks } from './utils.js';
import { loadCoachPlan, checkUpgradeSuccess } from './billing.js';
import { loadBranding } from './branding.js';
import { checkAndAcceptInvite } from './team.js';

// ─────────────────────────────────────────────────────────────
// 1. SUPABASE
// ─────────────────────────────────────────────────────────────
const SUPABASE_URL      = 'https://ncvmnoaelzdmuiqrvcjl.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5jdm1ub2FlbHpkbXVpcXJ2Y2psIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzg4Njg1ODIsImV4cCI6MjA5NDQ0NDU4Mn0.hokcRP2rNZK6f_rn1-WSeXd-F46VlbGyNijj7wthdXA';

// Chiave pubblica VAPID — genera la coppia con:
//   npx web-push generate-vapid-keys
// poi incolla qui la PUBLIC KEY e carica su Supabase:
//   supabase secrets set VAPID_PUBLIC_KEY=... VAPID_PRIVATE_KEY=... VAPID_EMAIL=tua@email.com
const VAPID_PUBLIC_KEY = 'BOCUOjnvp-AMT2XtzjxHoKwUX_qXJsiLWC0cWzsCbRvhEos2Aa6BabBi8qeMlyup6bWXKMXMa-w-fL3C0hcYbB4';

let _resolveSupabaseReady;
const supabaseReady = new Promise(resolve => { _resolveSupabaseReady = resolve; });

if (typeof supabase !== 'undefined') {
    window.mySupabase = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    _resolveSupabaseReady(window.mySupabase);
    console.log('Supabase pronto.');
} else {
    // CDN ancora in caricamento: attendi load/error invece di polling
    const _sbScript = document.querySelector('script[src*="supabase"]');
    if (_sbScript) {
        _sbScript.addEventListener('load', () => {
            window.mySupabase = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
            _resolveSupabaseReady(window.mySupabase);
            console.log('Supabase pronto (caricamento ritardato).');
        });
        _sbScript.addEventListener('error', () => {
            console.warn('CDN Supabase non raggiungibile — modalità offline.');
            _resolveSupabaseReady(null);
        });
    } else {
        _resolveSupabaseReady(null);
    }
}


// ─────────────────────────────────────────────────────────────
// 2. AUTH PROMISE
// ─────────────────────────────────────────────────────────────
export let resolveAppAuth;
export const authPromise = new Promise(resolve => { resolveAppAuth = resolve; });


// ─────────────────────────────────────────────────────────────
// 3. TRADUZIONI LOGIN
// ─────────────────────────────────────────────────────────────
const loginTranslations = {
    it: {
        lblCode:         'Codice Accesso Atleta',
        placeholderCode: 'Inserisci il tuo codice',
        btnCode:         'Accedi',
        hintCode:        '',
        lblEmail:        'Email Admin',
        lblPass:         'Password',
        btnAdmin:        'Accedi come Coach',
        btnBack:         'Torna indietro',
        alertEmpty:      'Inserisci un codice valido.',
        alertErrorCode:  'Codice errato o atleta non trovato!',
        alertFields:     'Compila tutti i campi.'
    },
    en: {
        lblCode:         'Athlete Access Code',
        placeholderCode: 'Enter your code',
        btnCode:         'Login',
        hintCode:        '',
        lblEmail:        'Admin Email',
        lblPass:         'Password',
        btnAdmin:        'Login as Coach',
        btnBack:         'Go back',
        alertEmpty:      'Please enter a valid code.',
        alertErrorCode:  'Incorrect code or athlete not found!',
        alertFields:     'Please fill in all fields.'
    }
};

let currentLoginLang = 'it';
let pendingAthlete   = null;
let pendingCode      = '';
let loginAttempts    = 0;
let loginLockUntil   = 0;


// ─────────────────────────────────────────────────────────────
// 4. setLoginLanguage
// ─────────────────────────────────────────────────────────────
export function setLoginLanguage(lang) {
    currentLoginLang = lang;
    const t = loginTranslations[lang];

    document.getElementById('lbl-login-code').textContent      = t.lblCode;
    document.getElementById('input-login-code').placeholder    = t.placeholderCode;
    document.getElementById('btn-login-code').textContent      = t.btnCode;
    document.getElementById('lbl-admin-email').textContent     = t.lblEmail;
    document.getElementById('lbl-admin-pass').textContent      = t.lblPass;
    document.getElementById('btn-login-admin').textContent     = t.btnAdmin;
    document.getElementById('btn-admin-back').textContent      = t.btnBack;

    const itEl = document.getElementById('lang-it');
    const enEl = document.getElementById('lang-en');

    if (lang === 'it') {
        itEl.style.color = '#f97316'; itEl.style.fontWeight = '700';
        enEl.style.color = '#6b7280'; enEl.style.fontWeight = '500';
    } else {
        enEl.style.color = '#f97316'; enEl.style.fontWeight = '700';
        itEl.style.color = '#6b7280'; itEl.style.fontWeight = '500';
    }
}


// ─────────────────────────────────────────────────────────────
// 5. Rate limiting
// ─────────────────────────────────────────────────────────────
// ── Errori inline sotto i campi di login ──────────────────────
// Mostrano il messaggio nello slot dello step corrente (fallback a toast).
function _loginErr(slotId, msg) {
    const el = document.getElementById(slotId);
    if (!el) { toast(msg, { type: 'error' }); return; }
    el.textContent = msg;
    el.classList.add('show');
}
export function _clearLoginErr(slotId) {
    const el = document.getElementById(slotId);
    if (el) { el.textContent = ''; el.classList.remove('show'); }
}

export function _isLoginLocked(errSlot) {
    const now = Date.now();
    if (loginLockUntil > now) {
        const secsLeft = Math.ceil((loginLockUntil - now) / 1000);
        _loginErr(errSlot || 'err-code', `Troppi tentativi. Riprova tra ${secsLeft} secondi.`);
        return true;
    }
    return false;
}

export function _registerFailedAttempt() {
    loginAttempts++;
    if      (loginAttempts >= 10) loginLockUntil = Date.now() + 5 * 60 * 1000;
    else if (loginAttempts >= 5)  loginLockUntil = Date.now() + 30 * 1000;
    else if (loginAttempts >= 3)  loginLockUntil = Date.now() + 5 * 1000;
}


// ─────────────────────────────────────────────────────────────
// 6. handleLoginStepCode
// ─────────────────────────────────────────────────────────────
export async function handleLoginStepCode() {
    _clearLoginErr('err-code');
    if (_isLoginLocked('err-code')) return;

    // Normalize: uppercase + strip spaces (mobile autocorrect can alter case)
    const codice = document.getElementById('input-login-code').value.trim().toUpperCase().replace(/\s/g, '');
    const t      = loginTranslations[currentLoginLang];

    if (!codice) { _loginErr('err-code', t.alertEmpty); return; }
    if (!window.mySupabase) { _loginErr('err-code', 'Connessione non disponibile. Riprova tra un momento.'); return; }

    const btn = document.getElementById('btn-login-code');
    btn.disabled = true;
    btn.textContent = '...';

    try {
        let athleteInfo = null;
        let fullData    = null;

        const { data: rpcData, error: rpcErr } = await window.mySupabase
            .rpc('lookup_athlete_by_code', { p_code: codice });

        if (!rpcErr && Array.isArray(rpcData) && rpcData.length > 0) {
            athleteInfo = rpcData[0];
        } else if (rpcErr) {
            const { data: fd } = await window.mySupabase
                .from('atleti')
                .select('id, name, email, user_id, onboarding_completed, codice_accesso')
                .eq('codice_accesso', codice)
                .single();
            if (fd) {
                fullData    = fd;
                athleteInfo = { id: fd.id, name: fd.name, email: fd.email, has_auth: !!fd.user_id, onboarding_completed: !!fd.onboarding_completed };
            }
        }

        if (!athleteInfo) {
            _registerFailedAttempt();
            _loginErr('err-code', t.alertErrorCode);
            return;
        }

        loginAttempts = 0;
        pendingCode   = codice;
        pendingAthlete = {
            id:                   athleteInfo.id,
            name:                 athleteInfo.name || '',
            email:                athleteInfo.email || '',
            has_auth:             athleteInfo.has_auth,
            onboarding_completed: athleteInfo.onboarding_completed,
            ...(fullData || {})
        };

        document.getElementById('login-step-code').style.display = 'none';

        if (athleteInfo.has_auth) {
            const welcome = document.getElementById('lbl-ath-welcome');
            const firstName = (athleteInfo.name || 'Atleta').split(' ')[0];
            if (welcome) welcome.textContent = `Bentornato, ${firstName}!`;
            document.getElementById('login-step-athlete-password').style.display = 'block';
        } else {
            const emailField = document.getElementById('input-ath-setup-email');
            if (emailField && athleteInfo.email) emailField.value = athleteInfo.email;
            document.getElementById('login-step-athlete-setup').style.display = 'block';
        }
    } catch (err) {
        console.error('[login] Errore imprevisto durante il login:', err);
        _loginErr('err-code', 'Si è verificato un errore durante il login. Riprova o contatta il coach.');
    } finally {
        btn.disabled = false;
        btn.textContent = loginTranslations[currentLoginLang].btnCode;
    }
}


// ─────────────────────────────────────────────────────────────
// 7. handleAthletePasswordLogin
// ─────────────────────────────────────────────────────────────
export async function handleAthletePasswordLogin() {
    _clearLoginErr('err-ath-pass');
    if (_isLoginLocked('err-ath-pass')) return;
    if (!pendingAthlete) { backToCodeStep(); return; }

    const password = document.getElementById('input-ath-password').value;
    if (!password) { _loginErr('err-ath-pass', 'Inserisci la password.'); return; }

    const { data, error } = await window.mySupabase.auth.signInWithPassword({
        email: pendingAthlete.email,
        password
    });

    if (error) {
        _registerFailedAttempt();
        _loginErr('err-ath-pass', 'Password errata. Riprova.');
        document.getElementById('input-ath-password').value = '';
        return;
    }

    loginAttempts = 0;
    _showPushBanner(data.user.id, 'athlete', pendingAthlete.id);
    await _completeAthleteLogin();
}


// ─────────────────────────────────────────────────────────────
// 8. handleAthleteFirstTimeSetup
// ─────────────────────────────────────────────────────────────
export async function handleAthleteFirstTimeSetup() {
    if (!pendingAthlete) { backToCodeStep(); return; }

    const email   = document.getElementById('input-ath-setup-email').value.trim();
    const pass    = document.getElementById('input-ath-setup-password').value;
    const confirm = document.getElementById('input-ath-setup-confirm').value;

    _clearLoginErr('err-ath-setup');
    if (!email || !pass)      { _loginErr('err-ath-setup', 'Compila tutti i campi.');                    return; }
    if (pass.length < 8)      { _loginErr('err-ath-setup', 'La password deve avere almeno 8 caratteri.'); return; }
    if (pass !== confirm)     { _loginErr('err-ath-setup', 'Le password non coincidono.');                return; }
    if (!email.includes('@')) { _loginErr('err-ath-setup', "Inserisci un'email valida.");                 return; }

    // Consenso GDPR obbligatorio alla creazione account (art. 7 GDPR). NON pre-spuntato.
    const consentEl = document.getElementById('ath-setup-consent');
    if (consentEl && !consentEl.checked) {
        _loginErr('err-ath-setup', 'Per creare l\'account devi accettare Privacy Policy e Termini di Servizio e confermare di avere almeno 14 anni.');
        return;
    }

    const btn = document.querySelector('#login-step-athlete-setup button');
    if (btn) { btn.disabled = true; btn.textContent = 'Creazione account...'; }

    try {
        const { data: signUpData, error: signUpErr } = await window.mySupabase.auth.signUp({ email, password: pass });

        if (signUpErr) { _loginErr('err-ath-setup', 'Errore: ' + signUpErr.message); return; }

        const userId = signUpData?.user?.id;
        if (!userId) {
            toast("Controlla l'email per confermare l'account, poi accedi.", { type: 'success', duration: 7000 });
            backToCodeStep();
            return;
        }

        const { data: linked } = await window.mySupabase.rpc('link_athlete_auth', {
            p_athlete_id: pendingAthlete.id,
            p_code:       pendingCode
        });

        if (!linked) {
            _loginErr('err-ath-setup', "Errore nel collegamento account. Il codice non corrisponde o l'account è già collegato.");
            return;
        }

        const { error: signInErr } = await window.mySupabase.auth.signInWithPassword({ email, password: pass });
        if (signInErr) {
            toast('Account creato! Ora accedi con email e password.', { type: 'success', duration: 6000 });
            backToCodeStep();
            return;
        }

        pendingAthlete.email   = email;
        pendingAthlete.user_id = userId;
        loginAttempts = 0;
        _showPushBanner(userId, 'athlete', pendingAthlete.id);
        await _completeAthleteLogin();

    } finally {
        if (btn) { btn.disabled = false; btn.textContent = 'Crea account e accedi'; }
    }
}


// ─────────────────────────────────────────────────────────────
// 9. _completeAthleteLogin
// ─────────────────────────────────────────────────────────────
async function _completeAthleteLogin() {
    window.mioIdLoggato = pendingAthlete.id;
    DB.athletes         = [pendingAthlete];
    document.getElementById('login-screen').style.display = 'none';

    if (!pendingAthlete.onboarding_completed) {
        document.getElementById('onboarding-screen').style.display = 'block';
    }

    resolveAppAuth('ATLETA');
}


// ─────────────────────────────────────────────────────────────
// 10. showCoachLogin
// ─────────────────────────────────────────────────────────────
export function showCoachLogin() {
    ['err-code', 'err-admin'].forEach(_clearLoginErr);
    document.getElementById('login-step-code').style.display  = 'none';
    document.getElementById('login-step-admin').style.display = 'block';
    document.getElementById('login-card').style.borderLeft    = '4px solid #f97316';
}


// ─────────────────────────────────────────────────────────────
// 11. handleLoginAdmin
// ─────────────────────────────────────────────────────────────
export async function handleLoginAdmin() {
    const email    = document.getElementById('input-admin-email').value.trim();
    const password = document.getElementById('input-admin-password').value.trim();
    const t        = loginTranslations[currentLoginLang];

    _clearLoginErr('err-admin');
    if (!email || !password) { _loginErr('err-admin', t.alertFields); return; }

    const { data, error } = await window.mySupabase.auth.signInWithPassword({ email, password });

    if (error) { _loginErr('err-admin', 'Accesso negato: ' + error.message); return; }

    document.getElementById('login-screen').style.display = 'none';
    _showPushBanner(data.user.id, 'coach');
    await loadCoachPlan(email);
    loadBranding();
    resolveAppAuth('ADMIN');
}


// ─────────────────────────────────────────────────────────────
// 12. backToCodeStep
// ─────────────────────────────────────────────────────────────
export function backToCodeStep() {
    pendingAthlete = null;
    pendingCode    = '';

    ['err-code', 'err-admin', 'err-ath-pass', 'err-ath-setup'].forEach(_clearLoginErr);

    ['login-step-admin', 'login-step-athlete-password', 'login-step-athlete-setup']
        .forEach(id => {
            const el = document.getElementById(id);
            if (el) el.style.display = 'none';
        });

    const pwField = document.getElementById('input-ath-password');
    if (pwField) pwField.value = '';

    document.getElementById('login-step-code').style.display = 'block';
    document.getElementById('login-card').style.borderLeft   = '1px solid rgba(255,255,255,0.08)';
}


// ─────────────────────────────────────────────────────────────
// 13. ONBOARDING
// ─────────────────────────────────────────────────────────────
let currentOnbStep = 1;
const totalOnbSteps = 5;

export function toggleOtherSport(value) {
    const otherInput = document.getElementById('onb-sport-other');
    if (value === 'Altro') {
        otherInput.style.display = 'block';
        otherInput.focus();
    } else {
        otherInput.style.display = 'none';
        otherInput.value = '';
    }
}

export function nextOnbStep(nextStep) {
    if (currentOnbStep === 1 && nextStep === 2) {
        const sportVal = document.getElementById('onb-sport').value;
        const otherVal = document.getElementById('onb-sport-other').value.trim();
        if (!sportVal) { toast('❌ Seleziona uno sport prima di procedere.'); return; }
        if (sportVal === 'Altro' && !otherVal) { toast('❌ Specifica lo sport nel campo di testo.'); return; }
    }
    if (currentOnbStep === 2 && nextStep === 3) {
        const age = document.getElementById('onb-age').value;
        const gender = document.getElementById('onb-gender').value;
        const h = document.getElementById('onb-height').value;
        const w = document.getElementById('onb-weight').value;
        if (!age || !gender || !h || !w) { toast('❌ Compila tutti i dati richiesti (Età, Sesso, Altezza, Peso).'); return; }
    }
    if (currentOnbStep === 3 && nextStep === 4) {
        const lifestyle = document.getElementById('onb-lifestyle').value;
        const freq = document.getElementById('onb-freq').value;
        if (!lifestyle || !freq) { toast('❌ Seleziona il tuo stile di vita e la frequenza di allenamento.'); return; }
    }
    if (currentOnbStep === 4 && nextStep === 5) {
        const health = document.getElementById('onb-health').value;
        if (!health) { toast('❌ Seleziona il tuo stato di salute attuale.'); return; }
    }

    document.getElementById(`onb-step-${currentOnbStep}`).style.display = 'none';
    document.getElementById(`onb-step-${nextStep}`).style.display       = 'block';
    currentOnbStep = nextStep;

    const progressPct = (currentOnbStep / totalOnbSteps) * 100;
    document.getElementById('onb-progress').style.width = `${progressPct}%`;
}

export async function submitOnboarding() {
    // Consenso esplicito al trattamento dei dati sulla salute (art. 9(2)(a) GDPR). NON pre-spuntato.
    const healthConsent = document.getElementById('onb-health-consent');
    if (healthConsent && !healthConsent.checked) {
        toast('Per completare il profilo devi acconsentire al trattamento dei dati sulla salute (farmaci, infortuni, recupero).', { type: 'error', duration: 6000 });
        return;
    }

    let selectedSport = document.getElementById('onb-sport').value;
    if (selectedSport === 'Altro') selectedSport = document.getElementById('onb-sport-other').value.trim();

    const eta        = document.getElementById('onb-age').value;
    const sesso      = document.getElementById('onb-gender').value;
    const stileVita  = document.getElementById('onb-lifestyle').value;
    const salute     = document.getElementById('onb-health').value;
    const farmaci    = document.getElementById('onb-meds').value.trim()     || 'Nessuno';
    const infortuniText = document.getElementById('onb-injuries').value.trim() || 'Nessuno';

    const noteFinali = `[ANAGRAFICA] Età: ${eta} | Sesso: ${sesso}
[SPORT] ${selectedSport} | Stile di vita: ${stileVita}
[SALUTE] Stato: ${salute} | Farmaci: ${farmaci}
[INFORTUNI] ${infortuniText}`;

    const onboardingData = {
        height:               parseInt(document.getElementById('onb-height').value) || 0,
        weight:               parseFloat(document.getElementById('onb-weight').value) || 0,
        freq:                 parseInt(document.getElementById('onb-freq').value) || 3,
        goal:                 document.getElementById('onb-goal').value,
        notes:                noteFinali,
        onboarding_completed: true
    };

    try {
        const athId = window.mioIdLoggato;
        const { error } = await window.mySupabase.from('atleti').update(onboardingData).eq('id', athId);
        if (error) throw error;

        const mioProfilo = DB.athletes.find(a => a.id === athId);
        if (mioProfilo) {
            Object.assign(mioProfilo, onboardingData);
            // saveDB è definita in app.js — disponibile via window bridge
            if (typeof window.saveDB === 'function') await window.saveDB();
        }

        toast('🚀 Profilo configurato con successo!');
        document.getElementById('onboarding-screen').style.display = 'none';

    } catch (err) {
        console.error(err);
        toast('❌ Errore di salvataggio. Riprova.');
    }
}


// ─────────────────────────────────────────────────────────────
// 14. _autoRestoreSession
// ─────────────────────────────────────────────────────────────
async function _autoRestoreSession(user) {
    if (user.app_metadata?.role === 'coach') {
        const el = document.getElementById('login-screen');
        if (el) el.style.display = 'none';
        _showPushBanner(user.id, 'coach');
        await loadCoachPlan(user.email);
        loadBranding();
        checkUpgradeSuccess();
        checkAndAcceptInvite();
        resolveAppAuth('ADMIN');
        return;
    }

    try {
        const { data: atleta } = await window.mySupabase
            .from('atleti')
            .select('id, name, email, onboarding_completed')
            .eq('user_id', user.id)
            .single();

        if (atleta) {
            window.mioIdLoggato = atleta.id;
            pendingAthlete      = { ...atleta, has_auth: true };
            DB.athletes         = [atleta];
            const el = document.getElementById('login-screen');
            if (el) el.style.display = 'none';
            _showPushBanner(user.id, 'athlete', atleta.id);
            resolveAppAuth('ATLETA');
        }
    } catch (e) {
        console.warn('Sessione trovata ma profilo non recuperato:', e);
        toast('Connessione al profilo fallita — riprova.');
    }
}


// ─────────────────────────────────────────────────────────────
// 15. initApp
// ─────────────────────────────────────────────────────────────
export async function initApp() {
    console.log("Avvio dell'app con sistema di protezione Fallback...");

    try {
        const oldData = localStorage.getItem(KEY);
        if (oldData) {
            let parsed;
            try { parsed = JSON.parse(decodeURIComponent(atob(oldData))); }
            catch (_) { parsed = JSON.parse(oldData); }
            await localforage.setItem(KEY, parsed);
            localStorage.removeItem(KEY);
            console.log('Migrazione localStorage → IndexedDB completata.');
        }
    } catch (migErr) {
        console.error('Errore durante la migrazione:', migErr);
    }

    try {
        const localData = await localforage.getItem(KEY);
        if (localData) {
            replaceDB(localData);
            console.log('Dati locali caricati con successo.');
        }
    } catch (e) {
        console.error('Errore nel caricamento dei dati locali:', e);
    }

    supabaseReady.then(async client => {
        if (client) {
            console.log('Supabase agganciato — verifica sessione...');
            try {
                const { data: { session } } = await client.auth.getSession();
                if (session?.user) await _autoRestoreSession(session.user);
            } catch (e) {
                console.warn('Errore verifica sessione:', e);
            }
        } else {
            console.warn('Supabase non disponibile. Modalità offline locale attiva.');
        }
    });

    return authPromise;
}


// ─────────────────────────────────────────────────────────────
// 16. loadDB
// ─────────────────────────────────────────────────────────────

// Ricostruisce la flat-array DB.injuries dalle righe atleta (colonna jsonb
// `injuries`). Idempotente: riparte sempre da DB.athletes, non appende — così
// un update realtime della riga atleta non duplica né perde infortuni.
// Senza questo gli infortuni sopravvivono solo via localStorage e si perdono
// su nuovo device (indebolendo in silenzio la readiness che penalizza per VAS).
export function rebuildInjuriesFromAthletes() {
    DB.injuries = (DB.athletes || []).flatMap(a =>
        (a.injuries || []).map(i => ({ ...i, athlete: a.id }))
    );
}

export async function loadDB() {
    try {
        if (!window.mySupabase) throw new Error('Supabase non connesso');

        const { data: atletiData, error: errA } = await window.mySupabase.from('atleti').select('*');
        if (!errA && atletiData) {
            DB.athletes = atletiData;
            DB.macroPlans = {};
            atletiData.forEach(a => {
                if (a.macro_plan) DB.macroPlans[a.id] = a.macro_plan;
                // Normalizza snake_case → camelCase (le righe cloud arrivano grezze):
                // senza questo lo storico composizione/foto sopravvive solo via cache
                // localforage sullo stesso device e si perde cross-device.
                if (a.anthropo_history && !a.anthropoHistory) a.anthropoHistory = a.anthropo_history;
                if (a.progress_photos  && !a.progressPhotos)  a.progressPhotos  = a.progress_photos;
            });
            rebuildInjuriesFromAthletes();
        }

        const { data: schedData, error: errSch } = await window.mySupabase.from('schedules').select('*');
        if (!errSch && schedData) {
            const mesoLocali = {};
            Object.entries(DB.schedules).forEach(([aId, sch]) => {
                if (sch.meso) mesoLocali[aId] = sch.meso;
            });

            const perAtleta = {};
            schedData.forEach(row => {
                const aId  = row.athlete_id;
                const meso = row.meso || '';
                if (!perAtleta[aId]) perAtleta[aId] = {};
                if (!perAtleta[aId][meso]) perAtleta[aId][meso] = { meta: row, sessions: [] };
                perAtleta[aId][meso].sessions.push({
                    id:        row.id,
                    name:      row.session_name,
                    sessType:  row.session_type || 'Palestra',
                    blockId:   row.block_id || null,
                    exercises: row.exercises || [],
                    // metadati blocco trasportati sulla riga (denormalizzati come meso/duration)
                    _blk: {
                        id:            row.block_id || null,
                        name:          row.block_name || null,
                        weekStart:     row.block_week_start || null,
                        weekEnd:       row.block_week_end || null,
                        scheduledDays: row.scheduled_days || []
                    }
                });
            });

            DB.schedules = {};
            Object.entries(perAtleta).forEach(([aId, gruppi]) => {
                const voci = Object.values(gruppi);
                let scelto = voci[0];
                if (voci.length > 1) {
                    const mesoLocale  = mesoLocali[aId];
                    const corrisponde = mesoLocale ? voci.find(v => v.meta.meso === mesoLocale) : null;
                    scelto = corrisponde || voci.sort((a, b) => b.sessions.length - a.sessions.length)[0];
                }

                // Ricostruisce i blocchi (fasi) sotto-raggruppando le sedute per block_id.
                const blocksMap = new Map();
                scelto.sessions.forEach(s => {
                    const bid = s._blk.id;
                    if (bid && !blocksMap.has(bid)) {
                        blocksMap.set(bid, {
                            id:            bid,
                            name:          s._blk.name || 'Blocco',
                            weekStart:     s._blk.weekStart || 1,
                            weekEnd:       s._blk.weekEnd || (scelto.meta.duration || 4),
                            scheduledDays: s._blk.scheduledDays || []
                        });
                    }
                });
                const blocks = [...blocksMap.values()].sort((a, b) => a.weekStart - b.weekStart);
                // pulisce i campi di trasporto e normalizza le sedute
                scelto.sessions.forEach(s => { delete s._blk; });

                DB.schedules[aId] = {
                    meso:          scelto.meta.meso,
                    duration:      scelto.meta.duration || 4,
                    phase:         scelto.meta.phase,
                    coachNote:     scelto.meta.coach_note,
                    objective:     scelto.meta.objective,
                    scheduledDays: scelto.meta.scheduled_days || [],
                    mesoStartDate: scelto.meta.meso_start_date || null,
                    blocks:        blocks,
                    sessions:      scelto.sessions
                };
                // Garantisce un blocco unico implicito per le schede legacy (nessun block_id).
                ensureBlocks(DB.schedules[aId]);
            });
        }

        const { data: sessData, error: errS } = await window.mySupabase.from('sessions').select('*');
        if (!errS && sessData) {
            DB.sessions = sessData.map(s => ({
                id:          s.id,
                athlete:     s.athlete_id,
                date:        s.date,
                session:     s.session_name,
                sessionType: s.session_type,
                week:        s.week,
                phase:       s.phase,
                readiness:   s.readiness,
                vol:         s.vol,
                sRPE:        s.sRPE || s.srpe,
                rpe:         s.rpe,
                qual:        s.qual,
                hrv:         s.hrv,
                maxE1rm:     s.max_e1rm,
                e1rmDom:     s.e1rm_dom,
                e1rmNDom:    s.e1rm_ndom,
                doms:        s.doms,
                flag:        s.flag,
                notes:       s.notes,
                variations:  s.variations || '',
                reply:       s.reply,
                donePerExercise: s.done_per_exercise || {},
                setsPerExercise: s.sets_per_exercise || {},
                e1rmPerExercise: s.e1rm_per_exercise || {}
            }));
        }

        const { data: mesoData, error: errM } = await window.mySupabase
            .from('mesocycles').select('*').order('archived_at', { ascending: false });
        if (!errM && mesoData) {
            DB.mesocycles = mesoData.map(m => ({
                id:         m.id,
                athlete:    m.athlete_id,
                meso:       m.meso,
                phase:      m.phase,
                duration:   m.duration,
                coachNote:  m.coach_note,
                objective:  m.objective,
                archivedAt: m.archived_at,
                sessions:   m.sessions || []
            }));
        }

        const { data: wellnessRows, error: errW } = await window.mySupabase
            .from('wellness')
            .select('athlete_id, date, sleep, sore, readiness_score, cns_score')
            .order('date', { ascending: false });
        if (!errW && wellnessRows) {
            DB.wellnessByAthlete = {};
            DB.wellnessHistByAthlete = {};
            wellnessRows.forEach(w => {
                // Primo record per athlete_id = più recente (già ordinati per date DESC)
                if (!DB.wellnessByAthlete[w.athlete_id]) {
                    DB.wellnessByAthlete[w.athlete_id] = {
                        date:           w.date,
                        sleep:          w.sleep,
                        sore:           w.sore,
                        readinessScore: w.readiness_score,
                        cnsScore:       w.cns_score
                    };
                }
                // Storico readiness per il trend coach: righe DESC → unshift per ordine
                // crescente, cap a 30 per atleta. Solo record con readiness valida.
                if (w.readiness_score != null) {
                    const h = (DB.wellnessHistByAthlete[w.athlete_id] ||= []);
                    if (h.length < 30) h.unshift({ date: w.date, r: w.readiness_score });
                }
            });
        }

        const { data: msgRows, error: errMsg } = await window.mySupabase
            .from('messages')
            .select('*')
            .order('created_at', { ascending: true });
        if (!errMsg && msgRows) {
            DB.messages = {};
            msgRows.forEach(m => {
                if (!DB.messages[m.athlete_id]) DB.messages[m.athlete_id] = [];
                DB.messages[m.athlete_id].push(m);
            });
        }

        console.log('Dati atomici caricati con successo dal Cloud! ☁️');
        await localforage.setItem(KEY, DB);

    } catch (e) {
        console.warn('Fallito caricamento Cloud, uso backup locale:', e);
        try {
            const d = await localforage.getItem(KEY);
            if (d) {
                DB.athletes   = d.athletes   || [];
                DB.sessions   = d.sessions   || [];
                DB.schedules  = d.schedules  || {};
                DB.mesocycles = d.mesocycles || [];
            }
        } catch (err) {
            // silenzioso: l'app parte comunque con DB vuoto
        }
    }

    if (!DB.athletes.length && !localStorage.getItem('coachOS_noDemo')) {
        // seed è in app.js — disponibile via window bridge.
        // Salta se il coach ha già rimosso i dati demo (flag coachOS_noDemo).
        if (typeof window.seed === 'function') window.seed();
    }
}


// ─────────────────────────────────────────────────────────────
// 18. startRealtime(role)
//     Attiva le Postgres Changes subscription per mantenere
//     coach e atleta sincronizzati senza ricaricamento manuale.
//     Richiede: ALTER PUBLICATION supabase_realtime ADD TABLE ...
//     (vedi realtime_migration.sql)
// ─────────────────────────────────────────────────────────────
export function startRealtime(role) {
    if (!window.mySupabase) {
        console.warn('[RT] mySupabase non disponibile — realtime saltato');
        return;
    }

    const _sub = (name, table, handler, onReconnect) => {
        let wasDown = false;
        window.mySupabase
            .channel(`rt-${name}`)
            .on('postgres_changes', { event: '*', schema: 'public', table }, handler)
            .subscribe((status, err) => {
                console.log(`[RT] ${name}: ${status}`, err ?? '');
                if (status === 'SUBSCRIBED') {
                    _updateRtIndicator(true);
                    // Riconnessione dopo un drop: il realtime NON ri-consegna gli
                    // eventi persi → risincronizza per recuperare il gap.
                    if (wasDown && typeof onReconnect === 'function') { wasDown = false; onReconnect(); }
                }
                if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
                    _updateRtIndicator(false);
                    wasDown = true;
                }
            });
    };

    // ── Broadcast channel (schedule notifications coach → atleta) ──
    const broadcast = window.mySupabase
        .channel('coach-broadcast')
        .on('broadcast', { event: 'schedule_updated' }, ({ payload }) => {
            console.log('[RT] broadcast schedule_updated ricevuto:', payload);
            if (role === 'ATLETA') _reloadAthleteSchedule(window.mioIdLoggato);
        })
        .on('broadcast', { event: 'session_reply' }, ({ payload }) => {
            if (role === 'ATLETA' && payload?.athlete_id === window.mioIdLoggato)
                toast('💬 Nuovo reply del coach!');
        })
        .subscribe((status, err) => {
            console.log(`[RT] broadcast: ${status}`, err ?? '');
            if (status === 'SUBSCRIBED') _updateRtIndicator(true);
        });
    window._rtBroadcast = broadcast;

    // ── Postgres Changes con filter (meccanismo primario per atleta) ──
    // Il filter server-side bypassa i problemi di RLS generico:
    // il server invia eventi SOLO per le righe dove athlete_id corrisponde.
    if (role === 'ATLETA' && window.mioIdLoggato) {
        window.mySupabase
            .channel('athlete-schedule-watch')
            .on('postgres_changes', {
                event: '*', schema: 'public', table: 'schedules',
                filter: `athlete_id=eq.${window.mioIdLoggato}`
            }, () => {
                console.log('[RT] postgres_changes schedules → reload');
                _reloadAthleteSchedule(window.mioIdLoggato);
            })
            .subscribe((status, err) => {
                console.log(`[RT] athlete-schedule-watch: ${status}`, err ?? '');
                if (status === 'SUBSCRIBED') _updateRtIndicator(true);
                if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') _updateRtIndicator(false);
            });
    }

    // ── Postgres Changes: sessions (coach riceve sessioni atleta) ──
    _sub('sessions',  'sessions',  payload => _onSessionChange(payload, role),
         () => _reloadSessions(role, 'reconnect'));
    if (role === 'ADMIN') _sub('atleti', 'atleti', _onAtletiChange);

    // ── Postgres Changes: messages (messaggistica diretta) ──
    _sub('messages', 'messages', payload => _onMessageChange(payload, role));

    // ── Re-sync su ritorno focus / rete online ──────────────────────
    // Quando la tab del coach è in background (o il telefono è bloccato)
    // Supabase chiude la connessione realtime e NON ri-consegna gli eventi
    // persi. Al ritorno del focus / online risincronizziamo le sessioni,
    // così Storico / Calendario / "Attività atleti" recuperano il gap.
    if (!window._rtResyncBound) {
        window._rtResyncBound = true;
        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'visible') { _reloadSessions(window.userRole, 'focus'); _reloadWellness('focus'); }
        });
        window.addEventListener('online', () => { _reloadSessions(window.userRole, 'online'); _reloadWellness('online'); });
    }
}

function _onMessageChange(payload, role) {
    const msg = payload.eventType === 'DELETE' ? payload.old : payload.new;
    if (!msg || !msg.athlete_id) return;
    if (role === 'ATLETA' && msg.athlete_id !== window.mioIdLoggato) return;

    if (!DB.messages) DB.messages = {};
    if (!DB.messages[msg.athlete_id]) DB.messages[msg.athlete_id] = [];

    if (payload.eventType === 'DELETE') {
        DB.messages[msg.athlete_id] = DB.messages[msg.athlete_id].filter(m => m.id !== msg.id);
    } else {
        const idx = DB.messages[msg.athlete_id].findIndex(m => m.id === msg.id);
        if (idx >= 0) DB.messages[msg.athlete_id][idx] = msg;
        else DB.messages[msg.athlete_id].push(msg);
        DB.messages[msg.athlete_id].sort((a, b) => (a.created_at || '').localeCompare(b.created_at || ''));
    }

    if (role === 'ADMIN') {
        if (typeof window.updateMsgBadge === 'function') window.updateMsgBadge();
        if (appState.curPanel === 'messaggi' && typeof window.renderMessaggi === 'function') window.renderMessaggi();
    } else if (role === 'ATLETA' && msg.from_type === 'coach') {
        toast('💬 Nuovo messaggio dal coach!');
        if (typeof window.updateMsgBadge === 'function') window.updateMsgBadge();
        if (typeof window.renderAthleteChat === 'function') window.renderAthleteChat();
    }
}

async function _reloadAthleteSchedule(athId) {
    if (!window.mySupabase || !athId) return;
    try {
        const { data, error } = await window.mySupabase
            .from('schedules')
            .select('*')
            .eq('athlete_id', athId);
        if (error || !data) return;

        const sessions = data.map(row => ({
            id:        row.id,
            name:      row.session_name,
            exercises: row.exercises || []
        }));
        const meta = data[0] || {};
        DB.schedules[athId] = {
            meso:      meta.meso      || 'Meso 1',
            duration:  meta.duration  || 4,
            phase:     meta.phase     || 'Accumulo',
            coachNote: meta.coach_note || '',
            objective: meta.objective  || '',
            sessions
        };
        if (typeof window.loadLive === 'function') window.loadLive();
        toast('📋 Scheda aggiornata dal coach');
    } catch (e) {
        console.error('[RT] _reloadAthleteSchedule error:', e);
    }
}

function _updateRtIndicator(connected) {
    let dot = document.getElementById('rt-dot');
    if (!dot) {
        dot = document.createElement('span');
        dot.id = 'rt-dot';
        dot.title = 'Realtime';
        dot.style.cssText = 'width:7px;height:7px;border-radius:50%;display:inline-block;margin-left:6px;vertical-align:middle;transition:background .4s';
        const topbar = document.querySelector('.topbar');
        if (topbar) topbar.appendChild(dot);
    }
    dot.style.background = connected ? '#10B981' : '#EF4444';
}

function _onScheduleChange(payload, role) {
    console.log('[RT] schedule event →', payload.eventType, payload.new, payload.old);
    const row = payload.eventType === 'DELETE' ? payload.old : payload.new;
    if (!row || !row.id) return;

    const athId = row.athlete_id;
    if (role === 'ATLETA' && athId !== window.mioIdLoggato) return;

    if (payload.eventType === 'DELETE') {
        if (DB.schedules[athId]) {
            DB.schedules[athId].sessions = DB.schedules[athId].sessions.filter(s => s.id !== row.id);
        }
    } else {
        if (!DB.schedules[athId]) {
            DB.schedules[athId] = {
                meso:      row.meso       || 'Meso 1',
                duration:  row.duration   || 4,
                phase:     row.phase      || 'Accumulo',
                coachNote: row.coach_note || '',
                objective: row.objective  || '',
                sessions:  []
            };
        } else {
            DB.schedules[athId].meso      = row.meso       || DB.schedules[athId].meso;
            DB.schedules[athId].duration  = row.duration   || DB.schedules[athId].duration;
            DB.schedules[athId].phase     = row.phase      || DB.schedules[athId].phase;
            DB.schedules[athId].coachNote = row.coach_note || DB.schedules[athId].coachNote;
            DB.schedules[athId].objective = row.objective  || DB.schedules[athId].objective;
        }
        const sess = { id: row.id, name: row.session_name, exercises: row.exercises || [] };
        const idx  = DB.schedules[athId].sessions.findIndex(s => s.id === row.id);
        if (idx >= 0) DB.schedules[athId].sessions[idx] = sess;
        else          DB.schedules[athId].sessions.push(sess);
    }

    if (role === 'ATLETA') {
        if (typeof window.loadLive === 'function') window.loadLive();
        toast('📋 Scheda aggiornata dal coach');
    } else if (appState.curPanel === 'editor') {
        if (typeof window.renderEditor === 'function') window.renderEditor();
    }
}

// Mappa una riga Supabase `sessions` nel formato interno DB.sessions.
function _mapSessionRow(row) {
    return {
        id:          row.id,
        athlete:     row.athlete_id,
        date:        row.date,
        session:     row.session_name,
        sessionType: row.session_type,
        week:        row.week,
        phase:       row.phase,
        readiness:   row.readiness,
        vol:         row.vol,
        sRPE:        row.sRPE || row.srpe,
        rpe:         row.rpe,
        qual:        row.qual,
        hrv:         row.hrv,
        maxE1rm:     row.max_e1rm,
        e1rmDom:     row.e1rm_dom,
        e1rmNDom:    row.e1rm_ndom,
        doms:        row.doms,
        flag:        row.flag,
        notes:       row.notes,
        reply:       row.reply,
        donePerExercise: row.done_per_exercise || {},
        setsPerExercise: row.sets_per_exercise || {},
        e1rmPerExercise: row.e1rm_per_exercise || {}
    };
}

// Ri-renderizza il pannello sessione-dipendente attualmente visibile.
function _renderSessionPanels() {
    if (appState.curPanel === 'dashboard' && typeof window.renderDashboard === 'function')
        window.renderDashboard();
    if (appState.curPanel === 'storico' && typeof window.renderStorico === 'function')
        window.renderStorico();
    if (appState.curPanel === 'ath-storico' && typeof window.renderAthStorico === 'function')
        window.renderAthStorico();
    if (appState.curPanel === 'calendario' && typeof window.renderCalendario === 'function')
        window.renderCalendario();
}

// Re-sync completo delle sessioni da Supabase: recupera gli eventi realtime
// persi mentre la tab era in background. Debounce 3s contro ricariche a raffica.
let _lastSessionResync = 0;
async function _reloadSessions(role, reason) {
    if (!window.mySupabase) return;
    const now = Date.now();
    if (now - _lastSessionResync < 3000) return;
    _lastSessionResync = now;
    try {
        let q = window.mySupabase.from('sessions').select('*');
        if (role === 'ATLETA' && window.mioIdLoggato) q = q.eq('athlete_id', window.mioIdLoggato);
        const { data, error } = await q;
        if (error || !data) return;
        DB.sessions = data.map(_mapSessionRow);
        console.log(`[RT] re-sync sessions (${reason}) → ${DB.sessions.length} righe`);
        _renderSessionPanels();
    } catch (e) {
        console.warn('[RT] re-sync sessions fallito:', e);
    }
}

let _lastWellnessResync = 0;
// Re-sync del wellness per il coach: DB.wellnessByAthlete si popola solo in
// loadDB (login) e la tabella `wellness` NON ha un canale realtime → senza
// questo la readiness nel cruscotto resterebbe ferma al login. Richiamato a
// focus/online, come _reloadSessions. Throttle 3s, solo lato coach.
async function _reloadWellness(reason) {
    if (!window.mySupabase || window.userRole !== 'ADMIN') return;
    const now = Date.now();
    if (now - _lastWellnessResync < 3000) return;
    _lastWellnessResync = now;
    try {
        const { data, error } = await window.mySupabase.from('wellness')
            .select('athlete_id, date, sleep, sore, readiness_score, cns_score')
            .order('date', { ascending: false });
        if (error || !data) return;
        const map = {};
        const hist = {};
        data.forEach(w => {
            if (!map[w.athlete_id]) map[w.athlete_id] = {
                date:           w.date,
                sleep:          w.sleep,
                sore:           w.sore,
                readinessScore: w.readiness_score,
                cnsScore:       w.cns_score
            };
            if (w.readiness_score != null) {
                const h = (hist[w.athlete_id] ||= []);
                if (h.length < 30) h.unshift({ date: w.date, r: w.readiness_score });
            }
        });
        DB.wellnessByAthlete = map;
        DB.wellnessHistByAthlete = hist;
        console.log(`[RT] re-sync wellness (${reason}) → ${Object.keys(map).length} atleti`);
        if (appState.curPanel === 'dashboard' && typeof window.renderDashboard === 'function') window.renderDashboard();
    } catch (e) {
        console.warn('[RT] re-sync wellness fallito:', e);
    }
}

function _onSessionChange(payload, role) {
    console.log('[RT] session event →', payload.eventType, payload.new, payload.old);
    const row = payload.eventType === 'DELETE' ? payload.old : payload.new;
    if (!row || !row.id) return;
    if (role === 'ATLETA' && row.athlete_id !== window.mioIdLoggato) return;

    if (payload.eventType === 'DELETE') {
        DB.sessions = DB.sessions.filter(s => s.id !== row.id);
    } else {
        const mapped = _mapSessionRow(row);
        const idx = DB.sessions.findIndex(s => s.id === row.id);
        if (idx >= 0) DB.sessions[idx] = mapped;
        else          DB.sessions.push(mapped);
    }

    _renderSessionPanels();

    if (role === 'ADMIN' && payload.eventType === 'INSERT') {
        const ath  = DB.athletes.find(a => a.id === row.athlete_id);
        const nome = ath ? ath.name.split(' ')[0] : 'Atleta';
        toast(`⚡ Nuova sessione da ${nome}`);
    }
}

function _onAtletiChange(payload) {
    const row = payload.eventType === 'DELETE' ? payload.old : payload.new;
    if (!row || !row.id) return;

    if (payload.eventType === 'DELETE') {
        DB.athletes = DB.athletes.filter(a => a.id !== row.id);
    } else {
        const idx = DB.athletes.findIndex(a => a.id === row.id);
        if (idx >= 0) Object.assign(DB.athletes[idx], row);
        else          DB.athletes.push(row);
    }
    rebuildInjuriesFromAthletes();

    if (typeof window.renderAthletes === 'function') window.renderAthletes();
    if (appState.curPanel === 'dashboard' && typeof window.renderDashboard === 'function')
        window.renderDashboard();
}


// ─────────────────────────────────────────────────────────────
// PUSH NOTIFICATIONS
// subscribePush(userId, userType, athleteId?)
//   userId     → Supabase Auth user.id (UUID)
//   userType   → 'coach' | 'athlete'
//   athleteId  → id del profilo atleta (solo per gli atleti)
//
// _showPushBanner(...)
//   Mostra un banner dopo il login. subscribePush viene chiamata
//   solo al tap del pulsante "Abilita" — questo è il gesto utente
//   richiesto da iOS/Android per aprire il dialog delle notifiche.
// ─────────────────────────────────────────────────────────────

export function _showPushBanner(userId, userType, athleteId = null) {
    if (!('serviceWorker' in navigator)) return;
    if (VAPID_PUBLIC_KEY.startsWith('SOSTITUISCI')) return;
    if (document.getElementById('push-banner')) return;

    const isIOS        = /iphone|ipad|ipod/i.test(navigator.userAgent);
    const isStandalone = window.navigator.standalone === true;

    // iOS senza PWA installata: PushManager non disponibile — mostra banner "Aggiungi alla schermata Home"
    if (!('PushManager' in window)) {
        if (!isIOS) return; // altri browser non supportati → silenzioso
        document.body.insertAdjacentHTML('beforeend', `
            <div id="push-banner" style="
                position:fixed; bottom:90px; left:50%; transform:translateX(-50%);
                background:#1e293b; border:1px solid var(--amber,#f59e0b); border-radius:14px;
                padding:14px 18px; z-index:99998; display:flex; align-items:center; gap:12px;
                max-width:340px; width:90%; box-shadow:0 8px 24px rgba(0,0,0,0.5);
                font-family:-apple-system,BlinkMacSystemFont,sans-serif;">
                <span style="font-size:22px;flex-shrink:0;">📲</span>
                <div style="flex:1;font-size:12px;color:#e2e8f0;line-height:1.4;">
                    Per ricevere notifiche su iOS, tocca <strong>Condividi</strong> poi <strong>Aggiungi alla schermata Home</strong>
                </div>
                <button id="push-banner-no" style="
                    background:none;border:none;color:#64748b;font-size:20px;
                    cursor:pointer;padding:2px 6px;flex-shrink:0;touch-action:manipulation;">
                    ✕
                </button>
            </div>`);
        document.getElementById('push-banner-no').addEventListener('click', () => {
            document.getElementById('push-banner')?.remove();
        });
        return;
    }

    // Browser senza supporto Notification API
    if (!('Notification' in window)) return;

    // Permesso già concesso → ri-sottoscrivi silenziosamente (solo successo muto, errori visibili)
    if (Notification.permission === 'granted') {
        subscribePush(userId, userType, athleteId, false);
        return;
    }
    // Permesso negato → guida l'utente alle impostazioni (una volta sola per sessione)
    if (Notification.permission === 'denied') {
        if (document.getElementById('push-banner')) return;
        if (sessionStorage.getItem('push-banner-dismissed')) return;
        document.body.insertAdjacentHTML('beforeend', `
            <div id="push-banner" style="
                position:fixed; bottom:90px; left:50%; transform:translateX(-50%);
                background:#1e293b; border:1px solid #ef4444; border-radius:14px;
                padding:14px 18px; z-index:99998; display:flex; align-items:center; gap:12px;
                max-width:340px; width:90%; box-shadow:0 8px 24px rgba(0,0,0,0.5);
                font-family:-apple-system,BlinkMacSystemFont,sans-serif;">
                <span style="font-size:22px;flex-shrink:0;">🔕</span>
                <div style="flex:1;font-size:12px;color:#e2e8f0;line-height:1.4;">
                    Notifiche bloccate. Abilitale nelle <strong>Impostazioni</strong> del browser per questo sito.
                </div>
                <button id="push-banner-no" style="
                    background:none;border:none;color:#64748b;font-size:20px;
                    cursor:pointer;padding:2px 6px;flex-shrink:0;touch-action:manipulation;">✕</button>
            </div>`);
        document.getElementById('push-banner-no').addEventListener('click', () => {
            document.getElementById('push-banner')?.remove();
            sessionStorage.setItem('push-banner-dismissed', '1');
        });
        return;
    }

    if (document.getElementById('push-banner')) return;
    if (sessionStorage.getItem('push-banner-dismissed')) return;

    document.body.insertAdjacentHTML('beforeend', `
        <div id="push-banner" style="
            position:fixed; bottom:90px; left:50%; transform:translateX(-50%);
            background:#1e293b; border:1px solid var(--teal,#f97316); border-radius:14px;
            padding:14px 18px; z-index:99998; display:flex; align-items:center; gap:12px;
            max-width:340px; width:90%; box-shadow:0 8px 24px rgba(0,0,0,0.5);
            font-family:-apple-system,BlinkMacSystemFont,sans-serif;">
            <span style="font-size:22px;flex-shrink:0;">🔔</span>
            <div style="flex:1;font-size:12px;color:#e2e8f0;line-height:1.4;">
                Abilita le notifiche per ricevere aggiornamenti in tempo reale
            </div>
            <button id="push-banner-yes" style="
                background:#f97316;color:#000;border:none;border-radius:8px;
                padding:9px 14px;font-size:12px;font-weight:800;cursor:pointer;
                white-space:nowrap;flex-shrink:0;touch-action:manipulation;">
                Abilita
            </button>
            <button id="push-banner-no" style="
                background:none;border:none;color:#64748b;font-size:20px;
                cursor:pointer;padding:2px 6px;flex-shrink:0;touch-action:manipulation;">
                ✕
            </button>
        </div>`);

    document.getElementById('push-banner-yes').addEventListener('click', () => {
        document.getElementById('push-banner')?.remove();
        sessionStorage.setItem('push-banner-dismissed', '1');
        subscribePush(userId, userType, athleteId);
    });
    document.getElementById('push-banner-no').addEventListener('click', () => {
        document.getElementById('push-banner')?.remove();
        sessionStorage.setItem('push-banner-dismissed', '1');
    });
}

function _urlBase64ToUint8Array(base64String) {
    const padding = '='.repeat((4 - base64String.length % 4) % 4);
    const base64  = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
    const rawData = window.atob(base64);
    return Uint8Array.from([...rawData].map(c => c.charCodeAt(0)));
}

export async function subscribePush(userId, userType, athleteId = null, showToast = true) {
    if (!('serviceWorker' in navigator)) {
        if (showToast) toast('⚠️ Service Worker non disponibile — usa Chrome, Firefox o Safari 16.4+');
        console.log('[Push] serviceWorker non disponibile');
        return;
    }
    if (!('PushManager' in window)) {
        if (showToast) toast('⚠️ Notifiche push non supportate — aggiorna il browser o usa Chrome/Firefox');
        console.log('[Push] PushManager non disponibile');
        return;
    }
    if (!('Notification' in window)) {
        if (showToast) toast('⚠️ API Notification non disponibile in questo browser');
        return;
    }
    if (Notification.permission === 'denied') {
        if (showToast) toast('🔕 Notifiche bloccate — abilitale nelle Impostazioni del browser (o delle Preferenze di Sistema su Mac)');
        console.log('[Push] Permesso notifiche negato');
        return;
    }
    if (VAPID_PUBLIC_KEY.startsWith('SOSTITUISCI')) return;

    try {
        console.log('[Push] Richiesta permesso, stato attuale:', Notification.permission);
        const permission = await Notification.requestPermission();
        console.log('[Push] Permesso ottenuto:', permission);
        if (permission !== 'granted') {
            toast('Notifiche non autorizzate. Abilitale dalle impostazioni del browser.');
            return;
        }

        const reg = await navigator.serviceWorker.ready;
        console.log('[Push] SW pronto, scope:', reg.scope);

        if (!reg.pushManager) {
            toast('Push non supportate su questo browser.');
            return;
        }

        // Android: l'endpoint FCM può diventare stantio senza che il browser se ne accorga.
        // Forziamo unsubscribe + re-subscribe ad ogni login per garantire un endpoint fresco.
        const isAndroid = /android/i.test(navigator.userAgent);
        const existing  = await reg.pushManager.getSubscription();
        console.log('[Push] Subscription esistente:', existing ? existing.endpoint.slice(0, 50) : 'nessuna');

        if (existing && isAndroid) {
            console.log('[Push] Android: forzo re-subscribe per endpoint fresco');
            await existing.unsubscribe();
        }

        const sub = (existing && !isAndroid)
            ? existing
            : await reg.pushManager.subscribe({
                userVisibleOnly:      true,
                applicationServerKey: _urlBase64ToUint8Array(VAPID_PUBLIC_KEY)
            });
        console.log('[Push] Subscription endpoint:', sub.endpoint.slice(0, 60));

        if (window.mySupabase) {
            // Elimina eventuali righe stantie per questo utente (endpoint diversi da login precedenti)
            // poi inserisce quella nuova — garantisce una sola riga attiva per utente.
            await window.mySupabase.from('push_subscriptions').delete().eq('user_id', userId);
            const { error } = await window.mySupabase.from('push_subscriptions').insert([{
                user_id:      userId,
                user_type:    userType,
                athlete_id:   athleteId,
                endpoint:     sub.endpoint,
                subscription: sub.toJSON()
            }]);

            if (error) {
                console.error('[Push] Errore salvataggio subscription:', error);
                toast('Notifiche: errore di sincronizzazione (' + error.message + ')');
            } else {
                console.log('[Push] Subscription salvata nel DB');
                if (showToast) toast('Notifiche abilitate!');
            }
        } else {
            console.warn('[Push] mySupabase non disponibile, subscription non salvata');
            if (showToast) toast('Notifiche abilitate (offline — sincronizza al prossimo accesso).');
        }
    } catch (e) {
        console.error('[Push] Sottoscrizione fallita:', e);
        toast('Notifiche: errore — ' + e.message);
    }
}


// ─────────────────────────────────────────────────────────────
// 17. Service Worker
// ─────────────────────────────────────────────────────────────
if ('serviceWorker' in navigator) {
    let _swReg = null;

    navigator.serviceWorker.register('./sw.js').then(reg => {
        _swReg = reg;

        // Controlla subito se c'è un aggiornamento disponibile
        reg.update().catch(() => {});

        if (reg.waiting) _showUpdateBanner(reg.waiting);
        reg.addEventListener('updatefound', () => {
            const newWorker = reg.installing;
            newWorker.addEventListener('statechange', () => {
                if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                    _showUpdateBanner(newWorker);
                }
            });
        });
    }).catch(err => console.log('SW Error:', err));

    // Ogni volta che l'app torna in foreground (es. atleta riapre dal dock)
    // forza il check per un nuovo SW — bypassa il limite di 24h del browser
    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible' && _swReg) {
            _swReg.update().catch(() => {});
        }
    });

    // Deep linking: tap su notifica → naviga al pannello corretto
    navigator.serviceWorker.addEventListener('message', event => {
        if (event.data?.type === 'NAVIGATE' && event.data.panel && typeof window.go === 'function') {
            const btn = document.querySelector(`.nav-btn[onclick*="'${event.data.panel}'"]`);
            window.go(event.data.panel, btn || null);
        }
    });

    let _swRefreshing = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (!_swRefreshing) { _swRefreshing = true; location.reload(); }
    });
}

export function _showUpdateBanner(worker) {
    const banner = document.getElementById('sw-update-banner');
    if (!banner || banner.classList.contains('show')) return;
    banner.classList.add('show');
    banner.querySelector('.sw-update-reload').addEventListener('click', () => {
        worker.postMessage({ type: 'SKIP_WAITING' });
    });
    banner.querySelector('.sw-update-dismiss').addEventListener('click', () => {
        banner.classList.remove('show');
    });
}
