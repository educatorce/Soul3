(() => {
    const byId = id => document.getElementById(id);
    const audio = createAudio();
    const readSettings = () => ({
        scale: byId("scaleSelect").value,
        root: byId("tonalitySelect").value,
        bpm: Number(byId("arpeggioBPM").value),
        direction: byId("arpeggioType").value
    });
    let chordHeld = false;
    const holdChordButton = byId("holdChordButton");
    const refresh = bindGestures(audio, readSettings, byId("tracker"), byId("noteDisplay"));
    byId("instrumentSelect").addEventListener("change", event => {
        audio.setInstrument(event.target.value);
        refresh();
    });
    function holdChord() {
        audio.unlock();
        chordHeld = audio.captureChord();
        if (chordHeld) {
            holdChordButton.textContent = "Soltar acorde";
            holdChordButton.setAttribute("aria-pressed", "true");
        }
        return chordHeld;
    }
    holdChordButton.addEventListener("click", () => {
        if (chordHeld) {
            audio.releaseHeldChord();
            chordHeld = false;
            holdChordButton.textContent = "Sostener acorde";
            holdChordButton.setAttribute("aria-pressed", "false");
            return;
        }
        holdChord();
    });
    const slots = ["effect1", "effect2", "effect3"].map(byId);
    for (const slot of slots) {
        slot.addEventListener("change", () => audio.applyEffects(slots.map(control => control.value)));
    }
    for (const id of ["scaleSelect", "tonalitySelect", "arpeggioBPM", "arpeggioType"]) {
        byId(id).addEventListener("change", refresh);
    }
    document.querySelector(".menu-icon").addEventListener("click", () => {
        const menu = document.querySelector(".dropdown");
        menu.style.display = menu.style.display === "flex" ? "none" : "flex";
    });
    const videoLevel = byId("videoLevel");
    const readVideoLevel = () => Number(videoLevel.value) / 100;
    videoLevel.addEventListener("input", () => audio.setVideoLevel(readVideoLevel()));
    initFeed(byId("feed"), mediaList, video => {
        audio.unlock();
        audio.routeVideo(video, readVideoLevel());
    }, holdChord);
})();
