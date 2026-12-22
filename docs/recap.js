/* ══════════════════════════════════════════════════════════════════════════════
   RECAP CARD. One playthrough as a picture to share. Kept in step with PlaythroughRecap.kt.
══════════════════════════════════════════════════════════════════════════════ */
const Recap = (() => {
    /* personas: [{ name, level, arcana, dlc }], requests: the keys of the game's own requests. */
    function stats(progress, personas, requests) {
        const owned = new Set(progress.ownedPersonas.map(k => k.replace(/^(?:p\d_)?[a-z0-9]+_/, '')).filter(n => !n.startsWith('aigis:')));
        const have = personas.filter(p => owned.has(p.name));
        const byArcana = {};
        have.forEach(p => { byArcana[p.arcana] = (byArcana[p.arcana] || 0) + 1; });
        const done = new Set(progress.requestKeys);
        return {
            personas: have.length,
            // DLC only counts for people who have it, so 100% is possible either way
            personasTotal: personas.filter(p => !p.dlc || owned.has(p.name)).length,
            strongest: [...have].sort((a, b) => b.level - a.level || (a.name < b.name ? -1 : 1))[0]?.name || null,
            arcana: Object.entries(byArcana).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0]?.[0] || null,
            links: new Set(progress.maxedSocialLinks.concat(Object.keys(progress.socialLinkRanks).filter(k => progress.socialLinkRanks[k] >= 10))).size,
            requests: requests.filter(k => done.has(k)).length,
            requestsTotal: requests.length,
            days: progress.completedDayTasks.length,
            date: progress.currentDay || null
        };
    }
    return { stats };
})();

const recapView = { game: null, id: null, blob: null, ticket: 0 };

async function recapStats(game, progress) {
    const res = await fetch(game === 'p3r' ? P3R_PERSONAS.main : PERSONA_PATHS[game]);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const personas = Object.entries(await res.json()).map(([name, p]) => ({ name, level: fusionLevel(p), arcana: fusionArcana(p), dlc: isDlcPersona(game, name, p) }));
    const requests = (await getGameRequestsPool(game)).filter(r => !r.aigis).map(r => requestKey(game, r));
    return Recap.stats(progress, personas, requests);
}

function recapImage(src) {
    return new Promise(done => {
        const img = new Image();
        img.onload = () => done(img);
        img.onerror = () => done(null);
        img.src = src;
    });
}

async function drawRecap(game, slotName, s) {
    const W = 1080, H = 1350, meta = getGameMeta(game), dark = meta.seriesId === 'p4';
    await Promise.all(['700 80px "Barlow Condensed"', '500 40px Roboto'].map(f => document.fonts.load(f))).catch(() => {});
    const canvas = document.createElement('canvas');
    canvas.width = W; canvas.height = H;
    const c = canvas.getContext('2d'), ink = dark ? '#0D0D12' : '#FFFFFF';
    c.fillStyle = '#0D0D12'; c.fillRect(0, 0, W, H);
    c.fillStyle = meta.color;
    c.beginPath(); c.moveTo(0, 0); c.lineTo(W, 0); c.lineTo(W, 560); c.lineTo(0, 700); c.fill();
    const text = (t, x, y, size, color, { weight = 700, display = true, align = 'left', max = W - 2 * 72 } = {}) => {
        c.fillStyle = color; c.textAlign = align;
        for (let px = size; px > 18; px -= 2) {
            c.font = `${weight} ${px}px ${display ? '"Barlow Condensed"' : 'Roboto'}, sans-serif`;
            if (c.measureText(t).width <= max) break;
        }
        c.fillText(t, x, y);
    };
    const portrait = s.strongest && await recapImage(getPersonaImageFilename(s.strongest));
    const side = portrait ? 520 : W - 144;
    text(meta.title.toUpperCase(), 72, 150, 92, ink, { max: side });
    text(slotName, 72, 214, 46, ink, { weight: 500, display: false, max: side });
    if (s.date) text(`Reached ${DayPlanner.monthName(s.date)} ${s.date.split('/')[1]}`, 72, 276, 38, ink, { weight: 500, display: false, max: side });
    if (portrait) {
        const k = Math.min(460 / portrait.width, 560 / portrait.height), w = portrait.width * k, h = portrait.height * k;
        c.drawImage(portrait, W - 60 - 230 - w / 2, 80 + (560 - h) / 2, w, h);
    }
    if (s.strongest) {
        text('Strongest Persona', 72, 416, 32, ink, { weight: 500, display: false, max: side });
        text(s.strongest, 72, 482, 70, ink, { max: side });
    }
    const of = (n, total) => total ? `${n} / ${total}` : String(n);
    const link = game.startsWith('p5') ? 'Confidants maxed' : 'Social Links maxed';
    [[of(s.personas, s.personasTotal), 'Personas registered'], [String(s.links), link],
     [of(s.requests, s.requestsTotal), 'Requests done'], [String(s.days), 'Days completed']].forEach(([n, label], i) => {
        const x = 72 + (i % 2) * 486, y = 850 + Math.floor(i / 2) * 200;
        text(n, x, y, 110, '#FFFFFF', { max: 440 });
        text(label, x, y + 52, 36, '#A0A0B2', { weight: 500, display: false, max: 440 });
    });
    if (s.arcana) text(`Most collected arcana: ${s.arcana}`, 72, 1206, 36, '#ECECF1', { weight: 500, display: false });
    c.fillStyle = 'rgba(180,190,230,.2)'; c.fillRect(72, 1246, W - 144, 2);
    text('Persona Companion', 72, 1302, 40, '#C9A45C');
    return new Promise(done => canvas.toBlob(done, 'image/png'));
}

/* The picture for the playthroughs dialog. */
async function paintRecap(game, slot, progress) {
    const ticket = ++recapView.ticket, box = document.getElementById('ptRecap');
    recapView.blob = null;
    try {
        const s = await recapStats(game, progress);
        const blob = await drawRecap(game, slot.name, s);
        if (ticket !== recapView.ticket || !box.isConnected) return;
        recapView.blob = blob;
        const img = new Image();
        img.className = 'recap-img';
        img.alt = `${slot.name}: ${s.personas} of ${s.personasTotal} Personas registered, ${s.links} maxed, ${s.requests} of ${s.requestsTotal} requests done, ${s.days} days completed`;
        img.src = URL.createObjectURL(blob);
        img.onload = () => URL.revokeObjectURL(img.src);
        box.replaceChildren(img);
        document.querySelectorAll('[data-pt^="recap-"]').forEach(b => { b.disabled = false; });
    } catch (_) {
        if (ticket === recapView.ticket) box.innerHTML = '<p class="pt-error" role="alert">The card could not be made. Check your connection, then try again.</p>';
    }
}

function saveRecap() {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(recapView.blob);
    a.download = 'persona-recap.png';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}

const recapFile = () => new File([recapView.blob], 'persona-recap.png', { type: 'image/png' });
const canShareRecap = () => { try { return navigator.canShare({ files: [new File(['x'], 'x.png', { type: 'image/png' })] }); } catch (_) { return false; } };
