function bindGestures(audio, readSettings, tracker, display) {
    const contacts = new Map();
    let mode = 0;

    function note(y, settings, offset = 0) {
        const degree = music.degreeAt(y, window.innerHeight, settings.scale);
        return music.noteAt(degree + offset, settings.scale, settings.root);
    }

    function refresh(force = false) {
        const next = Math.min(3, contacts.size);
        const points = [...contacts.values()];
        const settings = readSettings();
        const point = points[points.length - 1];
        if (point) {
            display.textContent = note(point.y, settings);
            tracker.style.left = point.x + "px";
            tracker.style.top = point.y + "px";
        }
        if (next === 3) {
            if (mode !== 3 || force) audio.stop();
            mode = next;
            const notes = new Map();
            for (const [id, contact] of contacts) notes.set(id, note(contact.y, settings));
            audio.updateChord(notes);
            return;
        }
        if (next === mode && !force) {
            if (next === 1) audio.slide(note(point.y, settings));
            return;
        }
        if (mode) audio.stop();
        mode = next;
        if (mode === 1) audio.play(note(point.y, settings));
        if (mode === 2) {
            const top = Math.min(...points.map(p => p.y));
            const notes = Array.from({ length: 8 }, (_, i) => note(top, settings, i * 2));
            audio.startArpeggio(notes, settings.bpm, settings.direction);
        }
    }

    function reset() {
        contacts.clear();
        refresh();
    }
    function setPoint(id, event) {
        contacts.set(id, { x: event.clientX, y: event.clientY });
    }
    const accepts = target => !target.closest("header, .video-mute-btn");
    window.addEventListener("touchstart", event => {
        for (const touch of event.changedTouches) {
            if (accepts(touch.target)) setPoint(touch.identifier, touch);
        }
        if (contacts.size) {
            audio.unlock();
            refresh();
        }
    }, { passive: true });
    window.addEventListener("touchmove", event => {
        for (const touch of event.changedTouches) {
            if (contacts.has(touch.identifier)) setPoint(touch.identifier, touch);
        }
        if (contacts.size >= 2 && event.cancelable) event.preventDefault();
        refresh();
    }, { passive: false });
    function finishTouches(event) {
        for (const touch of event.changedTouches) contacts.delete(touch.identifier);
        refresh();
    }
    window.addEventListener("touchend", finishTouches);
    window.addEventListener("touchcancel", finishTouches);

    window.addEventListener("pointerdown", event => {
        if (event.pointerType === "touch" || event.button !== 0 || !accepts(event.target)) return;
        audio.unlock();
        setPoint("pointer-" + event.pointerId, event);
        refresh();
    });
    window.addEventListener("pointermove", event => {
        if (event.pointerType !== "touch" && contacts.has("pointer-" + event.pointerId)) {
            setPoint("pointer-" + event.pointerId, event);
            refresh();
        }
    });
    function finishPointer(event) {
        if (event.pointerType !== "touch" && contacts.delete("pointer-" + event.pointerId)) refresh();
    }
    window.addEventListener("pointerup", finishPointer);
    window.addEventListener("pointercancel", finishPointer);
    window.addEventListener("blur", reset);
    document.addEventListener("visibilitychange", () => {
        if (document.hidden) reset();
    });
    return () => refresh(true);
}
