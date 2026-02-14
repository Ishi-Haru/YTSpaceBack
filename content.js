(() => {
  let returnPointTime = null;
  let shouldRewindOnPause = false;
  let handledSpaceOnKeydown = false;
  let observedVideo = null;
  let ignoreSeekUntil = 0;

  function isTypingTarget(el) {
    if (!el) return false;
    const tag = el.tagName?.toLowerCase();
    return (
      tag === "input" ||
      tag === "textarea" ||
      el.isContentEditable === true
    );
  }

  function getVideo() {
    // YouTubeは基本これで取れる
    return document.querySelector("video");
  }

  function handleSeekEvent() {
    if (Date.now() < ignoreSeekUntil) {
      return;
    }

    if (!observedVideo) return;

    // マウスでのシーク位置を戻り先として保存
    returnPointTime = observedVideo.currentTime;
    shouldRewindOnPause = true;
  }

  function handleProgressBarPointerUp(e) {
    const target = e.target;
    if (!(target instanceof Element)) return;

    if (!target.closest(".ytp-progress-bar, .ytp-progress-bar-container")) {
      return;
    }

    const video = ensureVideoListeners();
    if (!video) return;

    returnPointTime = video.currentTime;
    shouldRewindOnPause = true;
  }

  function ensureVideoListeners() {
    const video = getVideo();
    if (!video || video === observedVideo) return video;

    if (observedVideo) {
      observedVideo.removeEventListener("seeking", handleSeekEvent);
      observedVideo.removeEventListener("seeked", handleSeekEvent);
    }

    observedVideo = video;
    observedVideo.addEventListener("seeking", handleSeekEvent);
    observedVideo.addEventListener("seeked", handleSeekEvent);
    return video;
  }

  ensureVideoListeners();

  const observer = new MutationObserver(() => {
    ensureVideoListeners();
  });

  observer.observe(document.documentElement, {
    childList: true,
    subtree: true
  });

  document.addEventListener(
    "keydown",
    (e) => {
      // Space: e.code が "Space" の方が安定
      if (e.code !== "Space") return;

      // 入力中は何もしない
      if (isTypingTarget(document.activeElement)) return;

      // 長押しのリピートは無視
      if (e.repeat) return;

      const video = ensureVideoListeners();
      if (!video) return;

      handledSpaceOnKeydown = true;

      // YouTube標準のスペース挙動を止めて自前で制御
      e.preventDefault();
      e.stopPropagation();

      // いま停止中なら「スペースで再生開始」扱い
      if (video.paused) {
        returnPointTime = video.currentTime;
        shouldRewindOnPause = true;
        video.play();
        return;
      }

      // いま再生中なら「スペースで停止」扱い
      // 直前がスペース再生開始だったときだけ巻き戻す（要件）
      video.pause();

      if (shouldRewindOnPause && returnPointTime != null) {
        // 停止したら開始地点に戻す
        ignoreSeekUntil = Date.now() + 400;
        video.currentTime = returnPointTime;
      }

      shouldRewindOnPause = false;
      returnPointTime = null;
    },
    true // capture: 先取り
  );

  document.addEventListener(
    "keyup",
    (e) => {
      if (e.code !== "Space") return;
      if (isTypingTarget(document.activeElement)) return;

      if (handledSpaceOnKeydown) {
        // keyup 側の既定動作を止めて二重反応を防ぐ
        e.preventDefault();
        e.stopPropagation();
      }

      handledSpaceOnKeydown = false;
    },
    true
  );

  document.addEventListener("pointerup", handleProgressBarPointerUp, true);
})();
