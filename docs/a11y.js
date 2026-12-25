/* Keyboard and screen reader support for the web app.
   Screens are rebuilt with innerHTML, so roles, names and states are added here as nodes appear.
   Loaded last; app.js calls A11y at run time. */
const A11y = (() => {
    const NATIVE = 'a[href], button, input, select, textarea, summary, label';
    const INNER = 'button, a[href], input, select, textarea, [onclick]';
    // Inside a row with its own buttons, this part stands for the row
    const MAIN_PART = '.series-card-logo, .series-card-title, .row-name';
    const TOGGLES = '.sort-chip, .compendium-pill, .fusion-subtab-btn, .rank-pill-btn';
    const TABS = '.tab-item, .fusion-tab-pill';
    const FOCUSABLE = 'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), summary, [tabindex="0"]';
    // Lighter series colors, readable as text on the dark surfaces. Same values as tools/build-pages.mjs.
    const INK = { '#1A6FCC': '#7DB9F7', '#CC1A1A': '#FF8F8F' };
    const APP_NAME = 'Persona Companion';

    const byId = id => document.getElementById(id);
    const shown = el => !!el && el.getClientRects().length > 0;
    const all = (root, selector) => [...(root.matches?.(selector) ? [root] : []), ...root.querySelectorAll(selector)];
    const setAttr = (el, name, value) => { if (el.getAttribute(name) !== String(value)) el.setAttribute(name, value); };
    const rgb = hex => `rgb(${[1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)).join(', ')})`;

    /* ── Pure rules, also used by the tests ────────────────────────────────── */
    // Chips that keep a setting on or off. Chips that only open something are not toggles.
    function isToggleAction(onclick) {
        return /^(set(?!SkillRoutePreload|timeout)|toggle(Fav|Aigis|Hide|Fusion))/i.test((onclick || '').trim());
    }

    function screenTitle(parts) {
        const seen = [];
        parts.forEach(p => { const t = (p || '').trim(); if (t && !seen.includes(t)) seen.push(t); });
        return [...seen, APP_NAME].join(' - ');
    }

    function fieldName(placeholder) {
        return (placeholder || '').replace(/(\.{3}|…)\s*$/, '').trim();
    }

    /* ── Roles and names for new nodes ─────────────────────────────────────── */
    function makeButton(el) {
        el.setAttribute('role', 'button');
        el.tabIndex = 0;
    }

    function enhanceClickable(el) {
        if (el.matches(NATIVE) || el.hasAttribute('role') || /event\.target===this/.test(el.getAttribute('onclick'))) return;
        if (!el.querySelector(INNER)) { makeButton(el); return; }
        const main = [...el.querySelectorAll(MAIN_PART)].find(part => !part.closest('button, a'));
        if (main && !main.hasAttribute('role')) {
            makeButton(main);
            main.dataset.rowMain = '';
        }
    }

    function addHeadings(root) {
        all(root, '.section-title, .arcana-label, .arcana-header:not([onclick]) > span, .boss-card .boss-name, .quest-name').forEach(el => {
            if (el.hasAttribute('role') || el.closest('[role="button"]')) return;
            el.setAttribute('role', 'heading');
            el.setAttribute('aria-level', el.closest('.pane-detail') ? '3' : '2');
        });
    }

    function enhance(root) {
        all(root, '[onclick]').forEach(enhanceClickable);
        // A logo that failed to load is replaced by its title inside the same card
        const card = root.closest?.('.series-card[onclick]');
        if (card && card !== root) enhanceClickable(card);
        all(root, 'svg:not([aria-hidden]):not([role])').forEach(el => el.setAttribute('aria-hidden', 'true'));
        all(root, '.search-input:not([aria-label]):not([id="vhServerUrl"])').forEach(el => el.setAttribute('aria-label', fieldName(el.placeholder)));
        all(root, '.search-clear:not([aria-label])').forEach(el => el.setAttribute('aria-label', 'Clear search'));
        all(root, '.back-btn:not([aria-label])').forEach(el => el.setAttribute('aria-label', 'Back'));
        all(root, '.skill-row-wrap').forEach(syncExpanded);
        all(root, '.toggle').forEach(syncSwitch);
        addHeadings(root);
        Object.entries(INK).forEach(([from, to]) => {
            all(root, `[style*="${from}"]`).forEach(el => {
                if (el.style.color === rgb(from) && el.textContent.trim()) el.style.color = to;
            });
        });
    }

    function syncExpanded(wrap) {
        const row = wrap.querySelector('[onclick]');
        if (row) setAttr(row, 'aria-expanded', wrap.classList.contains('expanded'));
    }

    function syncSwitch(toggle) {
        const row = toggle.closest('.setting-row');
        if (row) setAttr(row, row.getAttribute('role') === 'switch' ? 'aria-checked' : 'aria-pressed', toggle.classList.contains('on'));
    }

    /* ── States that follow the app ────────────────────────────────────────── */
    const activeScreen = () => document.querySelector('.screen.active');
    const screenHeading = () => activeScreen()?.querySelector('.top-bar [aria-level="1"]');
    const openPane = screen => [...(screen?.querySelectorAll('.pane-detail') || [])].find(shown);

    function paneHeading(screen) {
        const heading = openPane(screen)?.querySelector('.top-bar [aria-level="2"]');
        return shown(heading) && heading.textContent.trim() ? heading : null;
    }

    function syncState() {
        const screen = activeScreen();
        if (!screen) return;
        document.querySelectorAll('.rail-item, .bottom-bar-item').forEach(el => {
            if (el.classList.contains('active')) setAttr(el, 'aria-current', 'page');
            else el.removeAttribute('aria-current');
        });
        document.querySelectorAll(TABS).forEach(el => {
            if (el.classList.contains('active')) setAttr(el, 'aria-current', 'true');
            else el.removeAttribute('aria-current');
        });
        screen.querySelectorAll(TOGGLES).forEach(el => {
            if (el.tagName === 'BUTTON' && isToggleAction(el.getAttribute('onclick'))) setAttr(el, 'aria-pressed', el.classList.contains('active'));
        });
        const fav = !!S.detail && isFavorite(S.detail.type, S.detail.name);
        ['favBtn', 'favBtnPhone'].forEach(id => {
            const btn = byId(id);
            setAttr(btn, 'aria-pressed', fav);
            const ink = Object.entries(INK).find(([from]) => btn.style.color === rgb(from));
            if (ink) btn.style.color = ink[1];
        });
        setAttr(byId('requestCompleteBtn'), 'aria-pressed', !!S.currentRequest && S.completedRequests.has(requestKey(S.game, S.currentRequest)));
        // A phone detail pane covers its list
        document.querySelectorAll('.pane-list').forEach(list => {
            const pane = list.parentElement.querySelector('.pane-detail');
            list.inert = !isTablet() && !!pane && pane.classList.contains('mobile-open');
        });
        syncTitle(screen);
        announceResults(screen);
    }

    const homeTitle = document.title;
    function syncTitle(screen) {
        let title = homeTitle;
        if (screen.id !== 'screen-home') {
            const inGame = !['screen-game', 'screen-search', 'screen-saved', 'screen-settings'].includes(screen.id);
            const game = inGame && SERIES.find(s => s.id === S.series)?.games.find(g => g.id === S.game);
            title = screenTitle([paneHeading(screen)?.textContent, screenHeading()?.textContent, game && game.title]);
        }
        if (document.title !== title) document.title = title;
    }

    /* ── Live region ───────────────────────────────────────────────────────── */
    let announceTimer = null;
    function announce(message) {
        const live = byId('a11yLive');
        if (!live || !message) return;
        live.textContent = '';
        clearTimeout(announceTimer);
        announceTimer = setTimeout(() => { live.textContent = message; }, 80);
    }

    let searched = false, lastResult = '';
    function announceResults(screen) {
        if (!searched || !document.activeElement?.matches('.search-input')) return;
        const scope = currentDialog ? currentDialog.el : screen;
        if (scope.id === 'screen-search') return; // has its own status line
        const list = scope.querySelector('.pane-list') || scope;
        const text = [...list.querySelectorAll('.result-count, .empty-state')].find(shown)?.textContent.trim()
            || `${list.querySelectorAll('.row-card, .boss-card, .quest-card, .floor-persona-card').length} results`;
        if (text !== lastResult) announce(lastResult = text);
    }

    /* ── Keeping focus when the focused control is rebuilt ─────────────────── */
    let last = null; // { el, sig, screen }

    const focusTarget = el => el.matches(FOCUSABLE) ? el : el.querySelector('[data-row-main]');

    function signature(el) {
        const scopeEl = el.parentElement?.closest('[id]');
        const source = el.hasAttribute('data-row-main') ? el.closest('[onclick]') : el;
        const attr = ['onclick', 'oninput', 'onchange'].find(a => source.hasAttribute(a));
        const value = attr && source.getAttribute(attr);
        const scope = scopeEl || document.body;
        const same = attr ? [...scope.querySelectorAll(`[${attr}]`)].filter(x => x.getAttribute(attr) === value) : [];
        const row = el.closest('.row-card');
        return {
            scope: scopeEl?.id, id: el.id, attr, value, index: same.indexOf(source),
            row: row ? [...scope.querySelectorAll('.row-card')].indexOf(row) : -1
        };
    }

    function findAgain(sig) {
        const own = sig.id && byId(sig.id);
        if (shown(own)) return own;
        const scope = (sig.scope && byId(sig.scope)) || (sig.scope ? null : document.body);
        if (!scope) return null;
        const same = sig.attr ? [...scope.querySelectorAll(`[${sig.attr}]`)].filter(x => x.getAttribute(sig.attr) === sig.value) : [];
        const source = same[sig.index] || same[0] || (sig.row >= 0 && scope.querySelectorAll('.row-card')[sig.row]);
        const target = source && focusTarget(source);
        return shown(target) ? target : null;
    }

    function keepFocus() {
        const active = document.activeElement;
        if (!last || last.el.isConnected || last.screen !== S.screen || (active && active !== document.body)) return;
        const target = findAgain(last.sig) || (last.pane && shown(last.pane) ? paneHeading(activeScreen()) : null);
        if (!target) return;
        const { start, end } = last;
        target.focus({ preventScroll: true });
        if (start != null && target.setSelectionRange) target.setSelectionRange(start, end);
    }

    function rememberFocus(el) {
        if (!el || el === document.body || !el.closest) return;
        last = { el, sig: signature(el), screen: S.screen, pane: el.closest('.pane-detail') };
    }

    /* ── Screen changes ────────────────────────────────────────────────────── */
    let current = null; // the screen before this change
    const returnTo = {}; // list screen -> the row that opened its detail screen

    function focusHeading(el) {
        if (el) el.focus({ preventScroll: true });
    }

    function screenChanged(to) {
        const from = current;
        current = to;
        const row = last && last.screen === from && last.sig;
        syncState();
        if (from === null) return; // first screen: keep the browser's own focus
        if ((to === 'detail' || to === 'sldetail') && row) returnTo[from] = row;
        if (to === 'search') return; // the search field takes focus
        focusHeading(screenHeading());
        const back = (from === 'detail' || from === 'sldetail') && returnTo[to];
        if (back) setTimeout(() => {
            const target = S.screen === to && document.activeElement === screenHeading() && findAgain(back);
            if (!target) return;
            target.focus({ preventScroll: true });
            target.scrollIntoView({ block: 'nearest' });
        }, 0);
    }

    let paneOpener = null;
    function paneOpened(titleId) {
        const heading = byId(titleId), active = document.activeElement;
        const pane = heading?.closest('.pane-detail');
        // A redraw of the open pane keeps its focus
        if (!pane || pane.contains(active) || (last && !last.el.isConnected && last.pane === pane)) return;
        if (active?.closest('.pane-list')) paneOpener = { sig: signature(active), screen: S.screen };
        syncState();
        focusHeading(heading);
    }

    function leavePane() {
        const pane = document.activeElement?.closest('.pane-detail');
        if (!pane) return false;
        const mobile = pane.classList.contains('mobile-open');
        if (mobile) closeMobilePane(pane.id);
        else if (!paneOpener || paneOpener.screen !== S.screen) return false;
        return paneClosed() || mobile;
    }

    function paneClosed() {
        syncState();
        const target = paneOpener && paneOpener.screen === S.screen && findAgain(paneOpener.sig);
        if (target) target.focus({ preventScroll: true });
        else focusHeading(screenHeading());
        return !!target;
    }

    /* ── Dialogs ───────────────────────────────────────────────────────────── */
    let currentDialog = null;

    function setBackground(inert) {
        ['app-shell', 'backToTop'].forEach(id => { byId(id).inert = inert; });
    }

    function openDialog(el, close, firstFocus) {
        const opener = currentDialog ? currentDialog.opener : document.activeElement;
        const sig = opener && opener !== document.body ? signature(opener) : null;
        currentDialog = { el, close: close || (() => el.close()), opener, sig };
        setBackground(true);
        (firstFocus || el.querySelector(FOCUSABLE))?.focus({ preventScroll: true });
    }

    function closeDialog(el) {
        if (!currentDialog || currentDialog.el !== el) return;
        const { opener, sig } = currentDialog;
        currentDialog = null;
        setBackground(false);
        const target = opener?.isConnected && shown(opener) ? opener : sig && findAgain(sig);
        if (target && target.focus) target.focus({ preventScroll: true });
    }

    function trapTab(event) {
        const items = [...currentDialog.el.querySelectorAll(FOCUSABLE)].filter(shown);
        if (!items.length) return;
        const first = items[0], end = items[items.length - 1], active = document.activeElement;
        const outside = !currentDialog.el.contains(active);
        if (event.shiftKey && (outside || active === first)) { event.preventDefault(); end.focus(); }
        else if (!event.shiftKey && (outside || active === end)) { event.preventDefault(); first.focus(); }
    }

    function skip() { focusHeading(screenHeading()); }

    /* ── Motion ────────────────────────────────────────────────────────────── */
    const motion = () => matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';

    /* ── Events ────────────────────────────────────────────────────────────── */
    function onKeyCapture(event) {
        if (event.key === 'Escape' && currentDialog) {
            event.preventDefault();
            event.stopPropagation();
            currentDialog.close();
        } else if (event.key === 'Tab' && currentDialog) {
            trapTab(event);
        } else if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
            currentDialog?.close();
            document.querySelector('dialog[open]')?.close();
        }
    }

    function onKey(event) {
        const el = event.target;
        if ((event.key === 'Enter' || event.key === ' ') && !event.defaultPrevented && !event.ctrlKey && !event.metaKey && !event.altKey
            && !el.matches(NATIVE) && el.matches('[onclick], [data-row-main]')) {
            event.preventDefault();
            if (!event.repeat) el.click();
        } else if (event.key === 'Escape' && !event.defaultPrevented && !document.querySelector('dialog[open]') && leavePane()) {
            event.preventDefault();
        }
    }

    let queued = false;
    function queueSync() {
        if (queued) return;
        queued = true;
        setTimeout(() => { queued = false; syncState(); }, 0);
    }

    function onChanges(changes) {
        let rebuilt = false;
        changes.forEach(c => {
            if (c.type === 'attributes') {
                const el = c.target;
                if (el.matches('.toggle')) syncSwitch(el);
                else if (el.matches('.skill-row-wrap')) syncExpanded(el);
                else if (el.matches('button, .screen, .pane-detail')) queueSync();
                return;
            }
            rebuilt = true;
            c.addedNodes.forEach(n => { if (n.nodeType === 1) enhance(n); });
        });
        if (!rebuilt) return;
        keepFocus();
        queueSync();
    }

    function start() {
        enhance(document.body);
        syncState();
        if (current === null) current = S.screen;
        new MutationObserver(onChanges).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
        document.addEventListener('keydown', onKeyCapture, true);
        document.addEventListener('keydown', onKey);
        document.addEventListener('focusin', e => rememberFocus(e.target));
        document.addEventListener('focusout', e => {
            const el = e.target;
            // Focus left on purpose, not because the control was rebuilt
            setTimeout(() => { if (last && last.el === el && el.isConnected && document.activeElement !== el) last = null; }, 0);
        });
        document.addEventListener('input', e => {
            if (!e.target.matches('.search-input')) return;
            searched = true;
            if (last && last.el === e.target) { last.start = e.target.selectionStart; last.end = e.target.selectionEnd; }
        });
        window.addEventListener('resize', queueSync);
    }

    return { start, skip, announce, screenChanged, paneOpened, paneClosed, openDialog, closeDialog, motion, isToggleAction, screenTitle, fieldName, INK };
})();

document.addEventListener('DOMContentLoaded', A11y.start);
