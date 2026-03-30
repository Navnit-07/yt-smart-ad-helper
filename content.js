// content.js
(() => {
    let adState = {
        isPlaying: false,
        originalPlaybackRate: 1,
        originalMuted: false,
        originalVolume: 1
    };
    
    let observer = null;
    let currentObservedPlayer = null;
    let settings = { 
        enabled: true, 
        speed: 16,
        autoSkip: true,
        muteAds: true
    };

    // Initialize extension
    function init() {
        chrome.storage.sync.get(['enabled', 'speed', 'autoSkip', 'muteAds'], (result) => {
            if (result.enabled !== undefined) settings.enabled = result.enabled;
            if (result.speed !== undefined) settings.speed = result.speed;
            if (result.autoSkip !== undefined) settings.autoSkip = result.autoSkip;
            if (result.muteAds !== undefined) settings.muteAds = result.muteAds;
            handleAdState();
        });

        // Listen for messages from popup
        chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
            if (request.type === 'UPDATE_SETTINGS') {
                settings = { ...settings, ...request.settings };
                handleAdState();
                sendResponse({status: "ok"});
            }
        });

        // MutationObserver for player injection
        const initObserver = new MutationObserver(() => {
            const player = document.querySelector('#movie_player');
            if (player) {
                startObserver(player);
                initObserver.disconnect();
            }
        });
        
        initObserver.observe(document.body, { childList: true, subtree: true });

        // Handle YouTube's SPA navigation
        document.addEventListener('yt-navigate-finish', () => {
            const player = document.querySelector('#movie_player');
            if (player && player !== currentObservedPlayer) {
                startObserver(player);
            }
            handleAdState();
        });
    }

    function startObserver(player) {
        if (observer) observer.disconnect();
        
        currentObservedPlayer = player;
        observer = new MutationObserver((mutations) => {
            // Check if class or child list changed indicating ad presence
            handleAdState();
        });
        
        observer.observe(player, { 
            attributes: true, 
            attributeFilter: ['class'],
            childList: true,
            subtree: true 
        });
        
        handleAdState();
    }

    function handleAdState() {
        const playerContainer = document.querySelector('#movie_player');
        if (!playerContainer) return;

        const video = document.querySelector('video');
        if (!video) return;

        if (!settings.enabled) {
            if (adState.isPlaying) restoreVideo(video);
            return;
        }

        const isShowingAd = playerContainer.classList.contains('ad-showing') || 
                           playerContainer.classList.contains('ad-interrupting') ||
                           document.querySelector('.ad-showing') !== null;
        
        if (isShowingAd) {
            if (!adState.isPlaying) {
                // Entering ad state - Save current states
                adState.isPlaying = true;
                adState.originalPlaybackRate = video.playbackRate;
                adState.originalMuted = video.muted;
                adState.originalVolume = video.volume;
            }
            
            // Apply speed up
            if (settings.speed > 1 && video.playbackRate !== settings.speed) {
                video.playbackRate = settings.speed;
            }
            
            // Apply mute
            if (settings.muteAds && !video.muted) {
                video.muted = true;
            }
            
            // Auto skip
            if (settings.autoSkip) {
                const skipButton = document.querySelector('.ytp-ad-skip-button, .ytp-ad-skip-button-modern, .ytp-skip-ad-button, .ytp-ad-skip-button-slot');
                if (skipButton) {
                    skipButton.click();
                }
                
                // Also check for "Skip" text overlay buttons
                const skipTextButtons = Array.from(document.querySelectorAll('button')).find(b => 
                    b.innerText && (b.innerText.includes('Skip Ad') || b.innerText.includes('Skip Ads'))
                );
                if (skipTextButtons) skipTextButtons.click();
            }
        } else {
            // No ad showing
            if (adState.isPlaying) {
                restoreVideo(video);
            }
        }
    }

    function restoreVideo(video) {
        if (!adState.isPlaying) return;
        
        video.playbackRate = adState.originalPlaybackRate;
        video.muted = adState.originalMuted;
        video.volume = adState.originalVolume;
        
        adState.isPlaying = false;
    }

    // High-frequency check for dynamic changes YouTube's observer might miss
    setInterval(handleAdState, 1000);

    init();
})();

