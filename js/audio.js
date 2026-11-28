function createAudio() {
    let synth, effectNode, timer;
    const chordVoices = new Map();
    const heldVoices = new Map();
    let lastChord = null;
    let instrument = "Synth";
    const soloLevelDb = -8;

    const routedVideos = new WeakSet();
    let videoGain;

    function routeVideo(video, level) {
        const context = Tone.getContext().rawContext;
        if (!videoGain) {
            videoGain = context.createGain();
            videoGain.gain.value = level;
            videoGain.connect(context.destination);
        }
        if (!routedVideos.has(video)) {
            context.createMediaElementSource(video).connect(videoGain);
            routedVideos.add(video);
        }
    }

    function setVideoLevel(level) {
        if (videoGain) videoGain.gain.setTargetAtTime(level, Tone.getContext().rawContext.currentTime, 0.015);
    }

    function createVoice(type, levelDb) {
        const voice = new Tone[type]({
            oscillator: { type: "sawtooth" },
            envelope: { attack: 0.01, decay: 0.1, sustain: 0.9, release: 0.1 }
        });
        voice.volume.value = levelDb;
        if (effectNode) voice.connect(effectNode);
        else voice.toDestination();
        return voice;
    }

    function createSynth(type) {
        if (synth) synth.dispose();
        synth = createVoice(type, soloLevelDb);
    }

    // Apply effect
    function applyEffect(type){
        if(effectNode){ effectNode.dispose(); effectNode=null; }
        if(type!=="none"){
            switch(type){
                case"reverb": effectNode=new Tone.Reverb({decay:3,wet:0.3}).toDestination(); break;
                case"chorus": effectNode=new Tone.Chorus(4,2.5,0.5).toDestination().start(); break;
                case"distortion": effectNode=new Tone.Distortion(0.4).toDestination(); break;
                case"tremolo": effectNode=new Tone.Tremolo(9,0.75).toDestination().start(); break;
                case"vibrato": effectNode=new Tone.Vibrato(5,0.1).toDestination(); break;
                case"delay": effectNode=new Tone.FeedbackDelay("8n",0.5).toDestination(); break;
            }

        }
        for (const voice of [synth, ...Array.from(chordVoices.values(), entry => entry.voice), ...Array.from(heldVoices.values(), entry => entry.voice)]) {
            if (!voice) continue;
            voice.disconnect();
            if (effectNode) voice.connect(effectNode);
            else voice.toDestination();
        }
    }

    function stop() {
        clearInterval(timer);
        synth.triggerRelease();
        for (const { voice } of chordVoices.values()) voice.dispose();
        chordVoices.clear();
    }

    function captureChord() {
        if (!lastChord) return false;
        releaseHeldChord();
        const level = soloLevelDb - 10 * Math.log10(lastChord.notes.length) - 3;
        for (const [id, note] of lastChord.notes.entries()) {
            const voice = createVoice(lastChord.instrument, level);
            voice.triggerAttack(note);
            heldVoices.set(id, { voice, note });
        }
        return true;
    }

    function releaseHeldChord() {
        for (const { voice } of heldVoices.values()) voice.dispose();
        heldVoices.clear();
    }


    function updateChord(notes) {
        if (notes.size >= 3) lastChord = { instrument, notes: [...notes.values()] };
        const countChanged = notes.size !== chordVoices.size;
        const levelDb = soloLevelDb - 10 * Math.log10(Math.max(1, notes.size + heldVoices.size));
        for (const [id, entry] of chordVoices) {
            if (!notes.has(id)) {
                entry.voice.dispose();
                chordVoices.delete(id);
            }
        }
        for (const [id, note] of notes) {
            const entry = chordVoices.get(id);
            if (!entry) {
                const voice = createVoice(instrument, levelDb);
                voice.triggerAttack(note);
                chordVoices.set(id, { voice, note });
            } else {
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
        let index = 0;
        function tick() {
            synth.triggerAttackRelease(notes[index], step);
            if (direction === "random") index = Math.floor(Math.random() * notes.length);
            else index = (index + (direction === "down" ? -1 : 1) + notes.length) % notes.length;
        }
        tick();
        timer = setInterval(tick, step * 1000);
    }

    createSynth(instrument);
    return {
        unlock: () => Tone.start(),
        setInstrument(type) { instrument = type; createSynth(type); },
        routeVideo, setVideoLevel,
        applyEffect, stop, updateChord, captureChord, releaseHeldChord, startArpeggio,
        play: note => synth.triggerAttack(note),
        slide: note => synth.setNote(note)
    };
}
