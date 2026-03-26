// content.js
(() => {
    let isAdPlaying = false;
    let observer = null;
    let currentObservedPlayer = null;
    let originalPlaybackRate = 1;
    let settings = { enabled: true, speed: 16 };

    // Initialize extension
    function init() {
        chrome.storage.sync.get(['enabled', 'speed'], (result) => {
            if (result.enabled !== undefined) settings.enabled = result.enabled;
            if (result.speed !== undefined) settings.speed = result.speed;
        });

        // Listen for messages from popup
        chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
            if (request.type === 'UPDATE_SETTINGS') {
                settings = { ...settings, ...request.settings };
                handleAdState();
            }
            sendResponse({status: "ok"});
        });

        // Use a MutationObserver to watch for the exact moment the player is injected
        const initObserver = new MutationObserver(() => {
            const player = document.querySelector('#movie_player');
            if (player) {
                startObserver(player);
                initObserver.disconnect();
            }
        });
        
        // Setup base observer on body for initial app load
        initObserver.observe(document.body, { childList: true, subtree: true });

        // Backup for YouTube's Single Page App behavior (re-renders without reloading)
        document.addEventListener('yt-navigate-finish', () => {
            const player = document.querySelector('#movie_player');
            if (player && player !== currentObservedPlayer) {
                startObserver(player);
            }
            // Retrigger check on navigation
            handleAdState();
        });
    }

    // Attach ad-state observer to YouTube's movie player
    function startObserver(player) {
        if (observer) {
            observer.disconnect();
        }
        
        currentObservedPlayer = player;
        observer = new MutationObserver(() => {
            handleAdState();
        });
        
        // Observe exactly what we need to avoid memory leaks and performance issues
        observer.observe(player, { 
            attributes: true, 
            attributeFilter: ['class'], // YouTube adds 'ad-showing' class here
            childList: true,            // To catch skip button injections
            subtree: true 
        });
        
        // Run initial check
        handleAdState();
    }

    // Core logic
    function handleAdState() {
        if (!settings.enabled) {
            if (isAdPlaying) {
                restoreVideo();
            }
            return;
        }

        const video = document.querySelector('video');
        if (!video) return;

        // Check if the player implies an ad is showing
        const playerContainer = document.querySelector('#movie_player');
        if (!playerContainer) return;

        const isShowingAd = playerContainer.classList.contains('ad-showing');
        
        if (isShowingAd) {
            if (!isAdPlaying) {
                isAdPlaying = true;
                originalPlaybackRate = video.playbackRate;
                video.muted = true; // Mute the video
            }
            
            // Speed up the ad (ensure it remains at the target speed)
            if (video.playbackRate !== settings.speed) {
                video.playbackRate = settings.speed;
            }
            
            // Attempt to click the skip button if present
            const skipButtons = document.querySelectorAll('.ytp-skip-ad-button, .ytp-ad-skip-button, .ytp-ad-skip-button-modern, .ytp-skip-ad-button-modern');
            if (skipButtons && skipButtons.length > 0) {
                skipButtons[0].click();
            }
        } else {
            // Ad ended or disappeared
            if (isAdPlaying) {
                restoreVideo();
            }
        }
    }

    // Restore video back to normal
    function restoreVideo() {
        if (!isAdPlaying) return;
        
        isAdPlaying = false;
        const video = document.querySelector('video');
        if (video) {
            video.muted = false; // Restore volume
            video.playbackRate = originalPlaybackRate; // Restore original playback speed
        }
    }

    init();
})();
