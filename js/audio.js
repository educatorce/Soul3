function createAudio() {
    let synth, timer;
    let arpeggio = [];
    let effects = [];
    const bus = new Tone.Gain(1).toDestination();
    const filters = new WeakMap();
    const voiceColors = new WeakMap();

    function colorVoice(voice, color) {
        const step = Math.round(color * 128);
        if (voiceColors.get(voice) === step) return;
        voiceColors.set(voice, step);
        filters.get(voice).frequency.rampTo(300 * 48 ** (step / 128), 0.025);
    }

    function disposeVoice(voice) {
        filters.get(voice).dispose();
        voice.dispose();
    }
    const chordVoices = new Map();
    const heldVoices = new Map();
    let sustaining = false;
    let lastChord = null;
    let instrument = "Synth";
    const soloLevelDb = -8;

    const videoSources = new WeakMap();
    let activeVideoSource;
    let soloNote;
    const videoBus = new Tone.Gain(1).toDestination();
    let videoEffect = null;

    function setVideoEffect(type) {
        videoBus.disconnect();
        if (videoEffect) videoEffect.dispose();
        videoEffect = type === "none" ? null : effectFactories[type]();
        if (videoEffect) videoBus.chain(videoEffect, Tone.Destination);
        else videoBus.toDestination();
    }

    function routeVideo(video, level) {
        const context = Tone.getContext().rawContext;
        videoBus.gain.value = level;
        if (video && activeVideoSource === videoSources.get(video)) return;
        if (activeVideoSource) activeVideoSource.disconnect();
        activeVideoSource = null;
        if (!video) return;
        if (!videoSources.has(video)) videoSources.set(video, context.createMediaElementSource(video));
        activeVideoSource = videoSources.get(video);
        activeVideoSource.connect(videoBus.input);
    }

    function setVideoLevel(level) {
        videoBus.gain.rampTo(level, 0.015);
    }

    function createVoice(type, levelDb, output) {
        const voice = new Tone[type]({
            oscillator: { type: "sawtooth" },
            envelope: { attack: 0.01, decay: 0.1, sustain: 0.9, release: 0.1 }
        });
        voice.volume.value = levelDb;
        const filter = new Tone.Filter(6000, "lowpass").connect(output);
        filters.set(voice, filter);
        voice.connect(filter);
        return voice;
    }

    function createSynth(type) {
        if (synth) disposeVoice(synth);
        synth = createVoice(type, soloLevelDb, bus);
        soloNote = null;
    }

    const effectFactories = {
        reverb: () => new Tone.Reverb({ decay: 3, wet: 0.3 }),
        chorus: () => new Tone.Chorus(4, 2.5, 0.5).start(),
        distortion: () => new Tone.Distortion(0.4),
        tremolo: () => new Tone.Tremolo(9, 0.75).start(),
        vibrato: () => new Tone.Vibrato(5, 0.1),
        delay: () => new Tone.FeedbackDelay("8n", 0.5)
    };

    function applyEffects(types) {
        bus.disconnect();
        for (const effect of effects) effect.dispose();
        effects = types.filter(type => type !== "none").map(type => effectFactories[type]());
        bus.chain(...effects, Tone.Destination);
    }

    function stop() {
        clearInterval(timer);
        synth.triggerRelease();
        for (const [id, entry] of chordVoices) {
            if (sustaining) heldVoices.set(id, entry);
            else disposeVoice(entry.voice);
        }
        chordVoices.clear();
    }

    function enableHold(recall) {
        sustaining = true;
        if (chordVoices.size || !recall || !lastChord) return;
        const level = soloLevelDb - 10 * Math.log10(lastChord.notes.length) - 3;
        for (const [id, { note, color }] of lastChord.notes.entries()) {
            const voice = createVoice(lastChord.instrument, level, Tone.Destination);
            colorVoice(voice, color);
            voice.triggerAttack(note);
            heldVoices.set(id, { voice, note });
        }
    }

    function clearHeldVoices() {
        for (const { voice } of heldVoices.values()) disposeVoice(voice);
        heldVoices.clear();
    }


    function disableHold() {
        sustaining = false;
        clearHeldVoices();
    }

    function updateChord(notes) {
        if (heldVoices.size) clearHeldVoices();
        if (notes.size >= 3) lastChord = { instrument, notes: [...notes.values()] };
        const countChanged = notes.size !== chordVoices.size;
        const levelDb = soloLevelDb - 10 * Math.log10(Math.max(1, notes.size + heldVoices.size));
        for (const [id, entry] of chordVoices) {
            if (!notes.has(id)) {
                disposeVoice(entry.voice);
                chordVoices.delete(id);
            }
        }
        for (const [id, { note, color }] of notes) {
            const entry = chordVoices.get(id);
            if (!entry) {
                const voice = createVoice(instrument, levelDb, Tone.Destination);
                colorVoice(voice, color);
                voice.triggerAttack(note);
                chordVoices.set(id, { voice, note });
            } else {
                colorVoice(entry.voice, color);
                if (countChanged) entry.voice.volume.rampTo(levelDb, 0.03);
                if (entry.note !== note) {
                    entry.voice.setNote(note);
                    entry.note = note;
                }
            }
        }
    }

    function startArpeggio(notes, bpm, direction) {
        const step = 60 / (Math.max(1, bpm || 120) * 2);
        arpeggio = notes;
        let index = direction === "down" ? notes.length - 1 : 0;
        function tick() {
            index %= arpeggio.length;
            const { note, color } = arpeggio[index];
            colorVoice(synth, color);
            synth.triggerAttackRelease(note, step);
            if (direction === "random") index = Math.floor(Math.random() * arpeggio.length);
            else index = (index + (direction === "down" ? -1 : 1) + arpeggio.length) % arpeggio.length;
        }
        tick();
        timer = setInterval(tick, step * 1000);
    }

    createSynth(instrument);
    return {
        unlock: () => Tone.start(),
        setInstrument(type) { instrument = type; createSynth(type); },
        routeVideo, setVideoLevel, setVideoEffect,
        applyEffects, setArpeggio(notes) { arpeggio = notes; }, stop, updateChord, enableHold, disableHold, startArpeggio,
        play(note, color) {
            soloNote = note;
            colorVoice(synth, color);
            synth.triggerAttack(note);
        },
        slide(note, color) {
            colorVoice(synth, color);
            if (note === soloNote) return;
            soloNote = note;
            synth.setNote(note);
        }
    };
}
