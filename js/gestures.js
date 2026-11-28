function bindGestures(audio, readSettings, tracker, display, rhythm) {
    const contacts = new Map();
    let mode = 0;

    function note(y, settings, offset = 0) {
        const degree = music.degreeAt(y, window.innerHeight, settings.scale);
        return music.noteAt(degree + offset, settings.scale, settings.root);
    }

    function color(point) {
        return Math.max(0, Math.min(1, point.x / window.innerWidth));
    }

    function arpeggio(points, settings) {
        const [low, high] = points.slice().sort((a, b) => b.y - a.y);
        const degree = p => music.degreeAt(p.y, window.innerHeight, settings.scale);
        const first = degree(low);
        const span = degree(high) - first;
        return Array.from({ length: span + 1 }, (_, i) => ({
            note: music.noteAt(first + i, settings.scale, settings.root),
            color: color(low) + (color(high) - color(low)) * (span ? i / span : 0.5)
        }));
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
            for (const [id, contact] of contacts) notes.set(id, { note: note(contact.y, settings), color: color(contact) });
            audio.updateChord(notes);
            return;
        }
        if (next === mode && !force) {
            if (next === 1) audio.slide(note(point.y, settings), color(point));
            if (next === 2) audio.setArpeggio(arpeggio(points, settings));
            return;
        }
        if (mode) audio.stop();
        mode = next;
        if (mode === 1) audio.play(note(point.y, settings), color(point));
        if (mode === 2) {
            audio.startArpeggio(arpeggio(points, settings), settings.bpm, settings.direction);
        }
    }

    function reset() {
        contacts.clear();
        refresh();
    }
    function setPoint(id, event) {
        contacts.set(id, { x: event.clientX, y: event.clientY });
    }
    const accepts = target => !target.closest("header, button");
    window.addEventListener("touchstart", event => {
        for (const touch of event.changedTouches) {
            if (!accepts(touch.target)) continue;
            if (!rhythm.tap(touch.clientY, event.timeStamp)) setPoint(touch.identifier, touch);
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
        if (rhythm.tap(event.clientY, event.timeStamp)) return;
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
    return { refresh: () => refresh(true), reset };
}
