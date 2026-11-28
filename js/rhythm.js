function createRhythm(display) {
    const names = ["Hi-hat", "Caja", "Tom", "Bombo"];
    let enabled = false;
    let intervals = [];
    let previousTap = null;
    let beat = 0;
    let bpm = 0;
    let timer;
    let nextBeat = 0;
    let noise;
    const ctx = Tone.getContext().rawContext;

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
        gain.connect(ctx.destination);
        source.onended = () => { source.disconnect(); filter.disconnect(); gain.disconnect(); };
        source.start(time);
        source.stop(time + duration);
    }

    function tick() {
        hit(0, 0.12);
        if (beat % 2 === 0) hit(beat % 4 === 0 ? 3 : 1, 0.22);
        beat = (beat + 1) % 8;
        nextBeat += 30000 / bpm;
        if (nextBeat < performance.now()) nextBeat = performance.now() + 30000 / bpm;
        timer = setTimeout(tick, Math.max(0, nextBeat - performance.now()));
    }

    function tap(y, now) {
        if (!enabled) return false;
        const piece = Math.max(0, Math.min(3, Math.floor(4 * y / window.innerHeight)));
        hit(piece, 0.4);
        const gap = previousTap === null ? Infinity : now - previousTap;
        if (gap > 2000) {
            intervals = [];
            previousTap = now;
        } else if (gap >= 180) {
            intervals.push(gap);
            if (intervals.length > 5) intervals.shift();
            const sorted = intervals.slice().sort((a, b) => a - b);
            const middle = Math.floor(sorted.length / 2);
            const period = (sorted[middle] + sorted[Math.floor((sorted.length - 1) / 2)]) / 2;
            const oldBpm = bpm;
            bpm = 60000 / period;
            clearTimeout(timer);
            const remaining = oldBpm ? Math.max(0, Math.min(1, (nextBeat - now) * oldBpm / 30000)) : 1;
            nextBeat = now + remaining * 30000 / bpm;
            timer = setTimeout(tick, nextBeat - now);
            previousTap = now;
        }
        display.textContent = names[piece] + (bpm ? " · " + Math.round(bpm) + " BPM" : "");
        return true;
    }

    function toggle() {
        clearTimeout(timer);
        enabled = !enabled;
        intervals = [];
        previousTap = null;
        bpm = 0;
        beat = 0;
        display.textContent = enabled ? "↓ Hi-hat · Caja · Tom · Bombo" : "--";
        return enabled;
    }
    return { tap, toggle, get enabled() { return enabled; } };
}
