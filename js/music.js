const music = (() => {
    const scales={
        major:[0,2,4,5,7,9,11],
        minor:[0,2,3,5,7,8,10],
        dorian:[0,2,3,5,7,9,10],
        phrygian:[0,1,3,5,7,8,10],
        lydian:[0,2,4,6,7,9,11],
        mixolydian:[0,2,4,5,7,9,10],
        locrian:[0,1,3,5,6,8,10],
        harmonicMinor:[0,2,3,5,7,8,11],
        pentatonicMajor:[0,2,4,7,9],
        pentatonicMinor:[0,3,5,7,10]
    };
    const tonalities=["C","C#","D","D#","E","F","F#","G","G#","A","A#","B"];

    function degreeAt(y, height, scale) {
        const count = scales[scale].length * 2;
        return Math.max(0, Math.min(count - 1, Math.floor((1 - y / height) * count)));
    }

    function noteAt(degree, scale, root) {
        const intervals = scales[scale];
        const pitch = tonalities.indexOf(root) + intervals[degree % intervals.length]
            + 12 * Math.floor(degree / intervals.length);
        return tonalities[pitch % 12] + (3 + Math.floor(pitch / 12));
    }

    return { degreeAt, noteAt };
})();
