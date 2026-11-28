function initFeed(feed, mediaList, enableVideoAudio) {
    let activeVideo = null;
    let postId = 0;
    const sentinel = document.createElement("div");
    sentinel.className = "feed-sentinel";
    feed.appendChild(sentinel);

    const videoStates = new WeakMap();
    const videoObserver = new IntersectionObserver(entries => {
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
                <button>👍 Like</button>
                <button>💬 Comment</button>
                <button>📤 Share</button>
            </div>
        `;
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
                    if (video.muted) {
                        enableVideoAudio(video);
                        if (activeVideo) activeVideo.muted = true;
                        activeVideo = video;
                        video.muted = false;
                    } else {
                        video.muted = true;
                        activeVideo = null;
                    }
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
}
