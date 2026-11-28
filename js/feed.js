function initFeed(feed, mediaList, enableVideoAudio, toggleHold, toggleRhythm) {
    let activeVideo = null;
    let soundEnabled = false;
    let routedVideo = null;
    const visibleVideos = new Set();

    function selectVideo(preferred) {
        const next = preferred || visibleVideos.values().next().value || null;
        if (next !== activeVideo && activeVideo) {
            activeVideo.muted = true;
            activeVideo.pause();
        }
        activeVideo = next;
        const audibleVideo = soundEnabled ? next : null;
        if (audibleVideo !== routedVideo) {
            enableVideoAudio(audibleVideo);
            routedVideo = audibleVideo;
        }
        if (next) {
            next.muted = !soundEnabled;
            videoStates.get(next)();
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
    });

    function renderMedia(path){
        const ext=path.split(".").pop().toLowerCase();
        if(["jpg","jpeg","png"].includes(ext)) return `<img src="${path}" alt="Post media">`;
        if(ext==="mp4") return `<div style="position:relative;">
            <video src="${path}" preload="none" loop playsinline muted></video>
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
        return { id:postId++, name:names[Math.floor(Math.random()*names.length)], text:texts[Math.floor(Math.random()*texts.length)], time:'2 h', media:media };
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
                    <div class="post-time">${data.time}</div>
                </div>
            </div>
            ${data.media?renderMedia(data.media):""}
            <div class="post-actions">
                <button class="like-button" aria-pressed="false"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20.5 4.8a5.2 5.2 0 0 0-8.5 1.6 5.2 5.2 0 0 0-8.5-1.6C-1 9.5 5 15 12 21c7-6 13-11.5 8.5-16.2z"/></svg><span>Like</span></button>
                <button class="rhythm-share" aria-pressed="${rhythmEnabled}"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M22 2L9 15m13-13-7 20-5-8-8-5z"/></svg><span>Share</span></button>
            </div>
            <p class="caption"><strong>${data.name}</strong> ${data.text}</p>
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
            const sync = () => {
                if (pausedByUser) video.pause();
                else if (video.paused) video.play().catch(() => {});
            };
            videoStates.set(video, sync);
            videoObserver.observe(video);
            video.addEventListener("click",e=>{
                e.stopPropagation();
                pausedByUser = !video.paused;
                selectVideo(video);
            });
            if(btn){
                video.addEventListener("volumechange", () => {
                    btn.textContent = video.muted ? "🔇" : "🔊";
                });
                btn.addEventListener("click",e=>{
                    e.stopPropagation();
                    soundEnabled = video !== activeVideo || !soundEnabled;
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
