function createAudio() {
    let synth, effectNode, timer;
    const chordVoices = new Map();
    let instrument = "Synth";
    function createSynth(type="Synth"){
        if(synth) synth.dispose();
        synth=new Tone[type]({
            oscillator:{type:"sawtooth"},
            envelope:{attack:0.01,decay:0.1,sustain:0.9,release:0.1}
        });
        synth.volume.value=-6; // normalize volume
        if(effectNode) synth.connect(effectNode);
        else synth.toDestination();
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
        for (const voice of [synth, ...Array.from(chordVoices.values(), entry => entry.voice)]) {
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

    function updateChord(notes) {
        for (const [id, entry] of chordVoices) {
            if (!notes.has(id)) {
                entry.voice.dispose();
                chordVoices.delete(id);
            }
        }
        for (const [id, note] of notes) {
            const entry = chordVoices.get(id);
            if (!entry) {
                const voice = new Tone[instrument]();
                voice.volume.value = -15;
                if (effectNode) voice.connect(effectNode);
                else voice.toDestination();
                voice.triggerAttack(note);
                chordVoices.set(id, { voice, note });
            } else if (entry.note !== note) {
                entry.voice.setNote(note);
                entry.note = note;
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
        applyEffect, stop, updateChord, startArpeggio,
        play: note => synth.triggerAttack(note),
        slide: note => synth.setNote(note)
    };
}
