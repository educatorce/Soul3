function initFeed(feed, mediaList, enableVideoAudio, toggleHold, toggleRhythm) {
    let activeVideo = null;
    let soundEnabled = false;
    const visibleVideos = new Set();

    function selectVideo(preferred) {
        const next = soundEnabled ? preferred || visibleVideos.values().next().value || null : null;
        if (next === activeVideo) return;
        if (activeVideo) activeVideo.muted = true;
        activeVideo = next;
        if (next) {
            enableVideoAudio(next);
            next.muted = false;
        }
    }
    let rhythmEnabled = false;
    feed.addEventListener("click", event => {
        if (!event.target.closest(".rhythm-share")) return;
        toggleRhythm();
    });
    function setRhythmPlaying(playing) {
        rhythmEnabled = playing;
        for (const button of feed.querySelectorAll(".rhythm-share")) {
            button.setAttribute("aria-pressed", String(rhythmEnabled));
            button.textContent = rhythmEnabled ? "📤 Share · Ritmo activo" : "📤 Share · Ritmo";
        }
    }
    let postId = 0;
    const sentinel = document.createElement("div");
    sentinel.className = "feed-sentinel";
    feed.appendChild(sentinel);

    const videoStates = new WeakMap();
    const videoObserver = new IntersectionObserver(entries => {
        for (const entry of entries) {
            if (entry.isIntersecting) visibleVideos.add(entry.target);
            else visibleVideos.delete(entry.target);
        }
        selectVideo(visibleVideos.has(activeVideo) ? activeVideo : null);
        for (const entry of entries) videoStates.get(entry.target)(entry.isIntersecting);
    });

    function renderMedia(path){
        const ext=path.split(".").pop().toLowerCase();
        if(["jpg","jpeg","png"].includes(ext)) return `<img src="${path}" alt="Post media">`;
        if(ext==="mp4") return `<div style="position:relative;">
            <video src="${path}" preload="metadata" loop playsinline muted></video>
            <button class="video-mute-btn">🔇</button>
        </div>`;
        return "";
    }

    // Posts
    function generatePost(){
        if(typeof mediaList==="undefined" || mediaList.length===0) return null;
        let media=null, attempts=0;
        while(attempts<5){
            const candidate=mediaList[Math.floor(Math.random()*mediaList.length)];
            if(candidate){media=candidate; break;}
            attempts++;
        }
        if(!media) return null;
        const names=['Emma','Liam','Olivia','Noah','Ava'];
        const texts=['Having a great day!','Check this view!','Coffee time','Working on something','Weekend vibes'];
        return { id:postId++, name:names[Math.floor(Math.random()*names.length)], text:texts[Math.floor(Math.random()*texts.length)], time:'2 hours ago', media:media };
    }

    function createPost(data){
        if(!data) return null;
        const post=document.createElement("div");
        post.className="post";
        post.innerHTML=`
            <div class="post-header">
                <div class="avatar">${data.name[0]}</div>
                <div>
                    <div><strong>${data.name}</strong></div>
                    <div style="font-size:12px;color:#999;">${data.time}</div>
                </div>
            </div>
            <div>${data.text}</div>
            ${data.media?renderMedia(data.media):""}
            <div class="post-actions">
                <button class="like-button" aria-pressed="false">👍 Like</button>
                <button>💬 Comment</button>
                <button class="rhythm-share" aria-pressed="${rhythmEnabled}">📤 Share · ${rhythmEnabled ? "Ritmo activo" : "Ritmo"}</button>
            </div>
        `;
        const likeButton = post.querySelector(".like-button");
        function like() {
            toggleHold(likeButton);
        }
        likeButton.addEventListener("click", like);
        let pointerStart = null;
        let lastTap = null;
        let tapCancelled = false;
        post.addEventListener("pointerdown", event => {
            if (rhythmEnabled || event.target.closest("button") || event.button !== 0) return;
            if (!event.isPrimary) {
                tapCancelled = true;
                lastTap = null;
                return;
            }
            tapCancelled = false;
            pointerStart = { x: event.clientX, y: event.clientY, time: performance.now() };
        });
        post.addEventListener("pointermove", event => {
            if (pointerStart && Math.hypot(event.clientX - pointerStart.x, event.clientY - pointerStart.y) > 15) {
                tapCancelled = true;
            }
        });
        post.addEventListener("pointercancel", () => {
            pointerStart = null;
            lastTap = null;
        });
        post.addEventListener("pointerup", event => {
            if (!event.isPrimary || event.target.closest("button")) return;
            const now = performance.now();
            if (!pointerStart || tapCancelled || now - pointerStart.time > 250) {
                lastTap = null;
                pointerStart = null;
                return;
            }
            if (lastTap && now - lastTap.time < 350 &&
                Math.hypot(event.clientX - lastTap.x, event.clientY - lastTap.y) < 30) {
                like();
                lastTap = null;
            } else {
                lastTap = { x: event.clientX, y: event.clientY, time: now };
            }
            pointerStart = null;
        });
        const video=post.querySelector("video");
        const btn=post.querySelector(".video-mute-btn");
        if(video){
            video.muted=true;
            let pausedByUser = false;
            const sync = visible => {
                if (visible && !pausedByUser) video.play().catch(() => {});
                else video.pause();
            };
            videoStates.set(video, sync);
            videoObserver.observe(video);
            video.addEventListener("click",e=>{
                e.stopPropagation();
                pausedByUser = !video.paused;
                sync(true);
            });
            if(btn){
                video.addEventListener("volumechange", () => {
                    btn.textContent = video.muted ? "🔇" : "🔊";
                });
                btn.addEventListener("click",e=>{
                    e.stopPropagation();
                    soundEnabled = video !== activeVideo;
                    selectVideo(video);
                });
            }
        }
        feed.insertBefore(post, sentinel);
        return post;
    }

    function loadMore() {
        for (let i = 0; i < 5; i++) createPost(generatePost());
    }
    loadMore();
    const observer = new IntersectionObserver(entries => {
        if (entries.some(entry => entry.isIntersecting)) loadMore();
    }, { rootMargin: "200px 0px" });
    observer.observe(sentinel);
    return setRhythmPlaying;
}
