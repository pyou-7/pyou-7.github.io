// Link directly to a selected example without moving the page on tab changes.
const projectTabs = Array.from(document.querySelectorAll('.work-tabs button'));
function selectProject(tab) {
    for (const other of projectTabs) {
        const active = other === tab;
        other.setAttribute('aria-selected', String(active));
        other.tabIndex = active ? 0 : -1;
        document.getElementById(other.getAttribute('aria-controls')).hidden = !active;
    }
}
function openLinkedProject() {
    const linked = projectTabs.find(tab => tab.getAttribute('aria-controls') === location.hash.slice(1));
    if (!linked) return;
    selectProject(linked);
    // Let the browser finish restoring the old scroll position on reload.
    requestAnimationFrame(() => {
        if (location.hash === '#' + linked.getAttribute('aria-controls')) {
            document.getElementById('projects').scrollIntoView({ behavior: 'instant' });
        }
    });
}
projectTabs.forEach(tab => {
    tab.addEventListener('click', () => {
        selectProject(tab);
        history.replaceState(null, '', '#' + tab.getAttribute('aria-controls'));
    });
});
window.addEventListener('hashchange', openLinkedProject);
window.addEventListener('load', openLinkedProject);

const svgNS = 'http://www.w3.org/2000/svg';
function shape(parent, tag, attributes, text = '') {
    const el = document.createElementNS(svgNS, tag);
    for (const [key, value] of Object.entries(attributes)) el.setAttribute(key, value);
    el.textContent = text;
    parent.append(el);
    return el;
}

// Whole-point estimates read from the 30 plotted markers in
// Grafana_Visualizations/Overview_Page_1.png, starting in 1996.
const scores = [94,94,91,88,92,94,94,96,88,97,98,94,95,97,97,
    94,93,95,100,101,100,106,105,108,113,111,106,110,106,108];
const season = document.getElementById('season');
const chart = document.querySelector('#work-nba .plot');
const pointX = i => 38 + i * 414 / (scores.length - 1);
const pointY = score => 125 - (score - 85) * 3.7;

for (const score of [90, 100, 110]) {
    const y = pointY(score);
    shape(chart, 'line', { x1: 34, x2: 458, y1: y, y2: y, stroke: '#52635a' });
    shape(chart, 'text', { x: 0, y: y + 5, fill: '#d2d7cd', 'font-size': 15 }, score);
}
shape(chart, 'polyline', {
    points: scores.map((score,i) => pointX(i) + ',' + pointY(score)).join(' '),
    fill: 'none', stroke: '#ffb18b', 'stroke-width': 3, 'stroke-linejoin': 'round'
});
const cursor = shape(chart, 'circle', { r: 6, fill: '#fff', stroke: '#26312c', 'stroke-width': 2 });
function showSeason() {
    const i = season.valueAsNumber - Number(season.min);
    cursor.setAttribute('cx', pointX(i));
    cursor.setAttribute('cy', pointY(scores[i]));
    document.getElementById('season-year').textContent = season.value;
    document.querySelector('#work-nba output').value = '≈' + scores[i] + ' points per game';
}
season.addEventListener('input', showSeason);
showSeason();

// A print-like landscape. Each cross-section samples the same rolling surface.
function drawLandscape(canvas) {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const scheme = matchMedia('(prefers-color-scheme: dark)');
    const tau = Math.PI * 2;
    let frame, x = 0, y = 0, targetX = 0, targetY = 0;

    // Reuse the stippled sun rather than regenerating its texture on each move.
    const sun = document.createElement('canvas');
    sun.width = sun.height = 400;
    const ink = sun.getContext('2d');
    ink.arc(200, 200, 199, 0, tau);
    ink.clip();
    ink.fillStyle = '#ce6644';
    ink.fillRect(0, 0, 400, 400);
    let seed = 73;
    const sample = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    for (let i = 0; i < 32000; i++) {
        ink.fillStyle = i % 2 ? '#ffddaa45' : '#70290939';
        ink.fillRect(sample()*400, sample()*400, 1.6, 1.6);
    }

    const stars = Array.from({length: 64}, () =>
        [40 + sample()*520, 16 + sample()*161, 0.35 + sample()*0.92]);
    const hill = t => Math.exp(-t*t);
    function draw() {
        frame = null;
        const theme = getComputedStyle(canvas);
        const paper = theme.getPropertyValue('--bg');
        const pen = theme.getPropertyValue('--text');
        x += (targetX - x) * 0.13;
        y += (targetY - y) * 0.13;
        ctx.clearRect(0, 0, 600, 400);
        const dark = document.documentElement.dataset.theme
            ? document.documentElement.dataset.theme === 'dark' : scheme.matches;
        if (dark) {
            ctx.fillStyle = '#f5d5ac';
            for (const [sx, sy, radius] of stars) {
                ctx.beginPath();
                ctx.arc(sx + 4*x*radius, sy + 3*y*radius, radius, 0, tau);
                ctx.fill();
            }
            ctx.beginPath();
            ctx.arc(367 + x*9, 112 + y*7, 76, 0, tau);
            ctx.fill();
            ctx.fillStyle = paper;
            ctx.beginPath();
            ctx.arc(394 + x*9, 93 + y*7, 70, 0, tau);
            ctx.fill();
        } else {
            ctx.drawImage(sun, 249 + x*9, 25 + y*7, 210, 210);
        }
        ctx.strokeStyle = pen;
        ctx.fillStyle = pen;
        ctx.lineWidth = 0.85;
        ctx.setLineDash([2, 5]);
        ctx.beginPath();
        ctx.moveTo(58, 218);
        ctx.bezierCurveTo(165, -14, 395, -21, 552, 185);
        ctx.stroke();
        ctx.setLineDash([]);
        for (const [cx,cy] of [[138,105],[488,117]]) {
            ctx.beginPath();
            ctx.arc(cx,cy,4,0,tau);
            ctx.fill();
        }
        const lines = canvas.clientWidth < 400 ? 36 : 60;
        for (let i = 0; i <= lines; i++) {
            const t = i / lines;
            ctx.beginPath();
            for (let j = 0; j <= 164; j++) {
                const u = j / 164;
                const px = 8 + 578*u + 18*t*Math.sin(u*4);
                const v = u + x*0.07*(t-0.55);
                const ridge = (110 + y*16)*hill((v-0.265-0.15*t)/0.156)*hill((t-0.18)/0.41)
                    + (132 - y*22)*hill((v-0.78+0.19*t)/0.19)*hill((t-0.42)/0.37)
                    + 72*hill((v-0.13-0.18*t)/0.25)*hill((t-0.74)/0.24);
                const py = 223 + 133*t + 22*Math.sin(v*8+4*t) + 11*Math.sin(v*15-t*6)
                    - ridge + 3*Math.sin(v*28+t*4);
                if (j === 0) ctx.moveTo(px,py);
                else ctx.lineTo(px,py);
            }
            // Erase occluded slopes while leaving the lower edge open.
            ctx.fillStyle = paper;
            // Fill to the bottom using the current path, then mask the vertical edges.
            ctx.lineTo(600,410);
            ctx.lineTo(0,410);
            ctx.fill();
            ctx.strokeStyle = pen;
            ctx.lineWidth = (1.1 + t*0.45) * (lines === 36 ? 1.35 : 1);
            ctx.stroke();
        }
        const fade = ctx.createLinearGradient(0,0,600,0);
        fade.addColorStop(0, 'transparent');
        fade.addColorStop(0.048, 'transparent');
        fade.addColorStop(0.1, '#000');
        fade.addColorStop(0.9, '#000');
        fade.addColorStop(0.96, 'transparent');
        fade.addColorStop(1, 'transparent');
        ctx.globalCompositeOperation = 'destination-in';
        ctx.fillStyle = fade;
        ctx.fillRect(0,0,600,400);
        ctx.globalCompositeOperation = 'source-over';
        if (Math.abs(targetX-x)+Math.abs(targetY-y) > 0.002) schedule();
    }
    function schedule() {
        if (!frame) frame = requestAnimationFrame(draw);
    }
    function reset() {
        targetX = targetY = 0;
        if (motion.matches) x = y = 0;
        schedule();
    }
    canvas.addEventListener('pointermove', event => {
        if (motion.matches) return;
        targetX = event.offsetX * 2 / canvas.clientWidth - 1;
        targetY = event.offsetY * 2 / canvas.clientHeight - 1;
        schedule();
    });
    canvas.addEventListener('pointerleave', reset);
    canvas.addEventListener('pointercancel', reset);
    motion.addEventListener('change', reset);
    scheme.addEventListener('change', schedule);
    new MutationObserver(schedule).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    new ResizeObserver(() => {
        const scale = Math.max(1, Math.min(2, canvas.clientWidth * devicePixelRatio / 600));
        canvas.width = Math.round(600*scale);
        canvas.height = Math.round(400*scale);
        ctx.setTransform(scale,0,0,scale,0,0);
        schedule();
    }).observe(canvas);
}
drawLandscape(document.getElementById('landscape'));

document.querySelector('.skill-hint').hidden = false;

// Keep the tool list readable without JavaScript. Reserve the tallest
// example's space so switching tools never shifts the controls.
for (const group of document.querySelectorAll('.skill-grid > div')) {
    const intro = group.querySelector('p');
    const panel = document.createElement('div');
    panel.className = 'skill-copy';
    panel.setAttribute('aria-live', 'polite');
    panel.setAttribute('aria-atomic', 'true');
    intro.replaceWith(panel);
    panel.append(intro);
    let selected;
    function selectTool(button, example) {
        if (selected) selected.setAttribute('aria-pressed', 'false');
        selected = button === selected ? null : button;
        if (selected) selected.setAttribute('aria-pressed', 'true');
        for (const line of panel.children) {
            line.classList.toggle('inactive', line !== (selected ? example : intro));
        }
    }
    for (const item of group.querySelectorAll('li[data-example]')) {
        const button = document.createElement('button');
        button.type = 'button';
        button.setAttribute('aria-pressed', 'false');
        button.append(...item.childNodes);
        item.append(button);
        const example = document.createElement('p');
        example.className = 'inactive';
        const { example: text, impact } = item.dataset;
        if (impact && text.includes(impact)) {
            const start = text.indexOf(impact);
            const metric = document.createElement('strong');
            metric.textContent = impact;
            example.append(text.slice(0, start), metric, text.slice(start + impact.length));
        } else {
            example.textContent = text;
        }
        panel.append(example);
        button.addEventListener('click', () => selectTool(button, example));
    }
    group.addEventListener('keydown', event => {
        if (event.key === 'Escape' && selected) selectTool(null);
    });
}
