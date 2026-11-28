function createAudio() {
    let synth, effectNode, drone, timer;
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
        for (const voice of [synth, drone]) {
            if (!voice) continue;
            voice.disconnect();
            if (effectNode) voice.connect(effectNode);
            else voice.toDestination();
        }
    }

    function stop() {
        clearInterval(timer);
        synth.triggerRelease();
        if (drone) {
            drone.dispose();
            drone = null;
        }
    }

    function startDrone(note) {
        drone = new Tone[instrument]();
        if (effectNode) drone.connect(effectNode);
        else drone.toDestination();
        drone.triggerAttack(note);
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
        applyEffect, stop, startDrone, startArpeggio,
        play: note => synth.triggerAttack(note),
        slide: note => synth.setNote(note)
    };
}
