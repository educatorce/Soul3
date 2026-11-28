(() => {
    const byId = id => document.getElementById(id);
    const audio = createAudio();
    const readSettings = () => ({
        scale: byId("scaleSelect").value,
        root: byId("tonalitySelect").value,
        bpm: Number(byId("arpeggioBPM").value),
        direction: byId("arpeggioType").value
    });
    let holdOwner = null;
    const holdChordButton = byId("holdChordButton");
    const rhythm = createRhythm(playing => setRhythmPlaying(playing));
    const { refresh, reset } = bindGestures(audio, readSettings, byId("tracker"), byId("noteDisplay"));
    byId("instrumentSelect").addEventListener("change", event => {
        audio.setInstrument(event.target.value);
        refresh();
    });
    function setLiked(button, liked) {
        if (button && button !== holdChordButton) {
            button.textContent = liked ? "♥ Like" : "👍 Like";
            button.setAttribute("aria-pressed", String(liked));
        }
    }

    function toggleHold(button) {
        const previous = holdOwner;
        audio.disableHold();
        setLiked(previous, false);
        holdOwner = previous === button || (previous && button === holdChordButton) ? null : button;
        if (holdOwner) {
            audio.unlock();
            audio.enableHold(!previous);
            setLiked(holdOwner, true);
        }
        holdChordButton.textContent = holdOwner ? "Soltar acorde" : "Sostener acorde";
        holdChordButton.setAttribute("aria-pressed", String(Boolean(holdOwner)));
    }

    holdChordButton.addEventListener("click", () => toggleHold(holdChordButton));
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
    byId("videoEffect").addEventListener("change", event => audio.setVideoEffect(event.target.value));
    const videoLevel = byId("videoLevel");
    const readVideoLevel = () => Number(videoLevel.value) / 100;
    videoLevel.addEventListener("input", () => audio.setVideoLevel(readVideoLevel()));
    function openEditor() {
        audio.unlock();
        reset();
        rhythm.open();
    }
    byId("openRhythm").onclick = openEditor;
    const setRhythmPlaying = initFeed(byId("feed"), mediaList, video => {
        audio.unlock();
        audio.routeVideo(video, readVideoLevel());
    }, toggleHold, () => {
        if (rhythm.playing) rhythm.stop();
        else openEditor();
    });
})();
