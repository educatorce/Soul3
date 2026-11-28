function createRhythm(onPlayback) {
    const names = ["Hi-hat", "Caja", "Tom", "Bombo"];
    const el = id => document.getElementById(id);
    const editor = el("rhythmEditor");
    const bars = el("bars");
    const page = el("barPage");
    const grid = el("drumGrid");
    const pattern = Array.from({ length: 8 }, () => names.map(() => Array(8).fill(false)));
    let playing = false;
    let intervals = [];
    let previousTap = null;
    let beat = 0;
    let bpm = 120;
    let timer;
    let nextBeat = 0;
    let noise;
    const ctx = Tone.getContext().rawContext;

    const drumLevel = el("drumLevel");
    const drumOutput = ctx.createGain();
    drumOutput.gain.value = Number(drumLevel.value) / 100;
    drumOutput.connect(ctx.destination);
    drumLevel.addEventListener("input", () => {
        drumOutput.gain.setTargetAtTime(Number(drumLevel.value) / 100, ctx.currentTime, 0.01);
        el("drumLevelValue").textContent = drumLevel.value + " %";
    });

    function hit(piece, volume) {
        const time = ctx.currentTime;
        const gain = ctx.createGain();
        const filter = ctx.createBiquadFilter();
        const pitched = piece >= 2;
        const duration = [0.06, 0.14, 0.23, 0.26][piece];
        let source;
        if (pitched) {
            source = ctx.createOscillator();
            source.frequency.setValueAtTime(piece === 3 ? 145 : 230, time);
            source.frequency.exponentialRampToValueAtTime(piece === 3 ? 49 : 105, time + 0.09);
            filter.type = "lowpass";
            filter.frequency.value = 2500;
        } else {
            if (!noise) {
                noise = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.2), ctx.sampleRate);
                const samples = noise.getChannelData(0);
                for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
            }
            source = ctx.createBufferSource();
            source.buffer = noise;
            filter.type = "highpass";
            filter.frequency.value = piece === 0 ? 7000 : 900;
        }
        gain.gain.setValueAtTime(0.001, time);
        gain.gain.exponentialRampToValueAtTime(volume, time + 0.002);
        gain.gain.exponentialRampToValueAtTime(0.001, time + duration);
        source.connect(filter);
        filter.connect(gain);
        gain.connect(drumOutput);
        source.onended = () => { source.disconnect(); filter.disconnect(); gain.disconnect(); };
        source.start(time);
        source.stop(time + duration);
    }

    function draw() {
        grid.replaceChildren();
        const bar = Number(page.value);
        names.forEach((name, piece) => {
            const label = document.createElement("span");
            label.textContent = name;
            grid.append(label);
            pattern[bar][piece].forEach((active, step) => {
                const cell = document.createElement("button");
                cell.textContent = step % 2 ? "+" : String(1 + step / 2);
                cell.dataset.step = step;
                cell.setAttribute("aria-label", name + ", corchea " + (step + 1));
                cell.setAttribute("aria-pressed", active);
                cell.onclick = () => {
                    pattern[bar][piece][step] = !pattern[bar][piece][step];
                    cell.setAttribute("aria-pressed", pattern[bar][piece][step]);
                    if (pattern[bar][piece][step]) hit(piece, 0.3);
                };
                grid.append(cell);
            });
        });
    }

    function resize() {
        const previous = Number(page.value);
        const count = Number(bars.value);
        page.replaceChildren();
        for (let i = 0; i < count; i++) page.add(new Option(String(i + 1), String(i)));
        page.value = String(Math.min(previous, count - 1));
        beat %= count * 8;
        draw();
    }
    function tick() {
        const bar = Math.floor(beat / 8);
        const step = beat % 8;
        pattern[bar].forEach((row, piece) => { if (row[step]) hit(piece, 0.3); });
        if (editor.open) {
            for (const cell of grid.querySelectorAll("button")) {
                cell.toggleAttribute("data-current", Number(page.value) === bar && Number(cell.dataset.step) === step);
            }
        }
        beat = (beat + 1) % (Number(bars.value) * 8);
        nextBeat += 30000 / bpm;
        if (nextBeat <= performance.now()) nextBeat = performance.now() + 30000 / bpm;
        timer = setTimeout(tick, nextBeat - performance.now());
    }

    function setPlaying(value) {
        clearTimeout(timer);
        playing = value;
        beat = 0;
        el("rhythmPlay").textContent = value ? "Pausar" : "Reproducir";
        onPlayback(value);
        if (value) {
            nextBeat = performance.now();
            tick();
        } else {
            for (const cell of grid.querySelectorAll("[data-current]")) cell.removeAttribute("data-current");
        }
    }
    el("tapBeat").onclick = () => {
        const now = performance.now();
        const gap = previousTap === null ? Infinity : now - previousTap;
        if (gap < 180) return;
        previousTap = now;
        if (gap > 2000) { intervals = []; return; }
        intervals.push(gap);
        if (intervals.length > 5) intervals.shift();
        const sorted = [...intervals].sort((a, b) => a - b);
        const period = (sorted[Math.floor(sorted.length / 2)] + sorted[Math.floor((sorted.length - 1) / 2)]) / 2;
        bpm = 60000 / period;
        el("drumTempo").textContent = Math.round(bpm) + " BPM";
    };
    bars.onchange = resize;
    page.onchange = draw;
    el("rhythmPlay").onclick = () => setPlaying(!playing);
    el("closeRhythm").onclick = () => editor.close();
    resize();
    return {
        open() {
            setPlaying(false);
            previousTap = null;
            intervals = [];
            editor.showModal();
        },
        stop: () => setPlaying(false),
        get playing() { return playing; }
    };
}
