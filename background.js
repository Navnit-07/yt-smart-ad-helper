// background.js

// Initialize default settings on installation
chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.sync.get(['enabled', 'speed'], (result) => {
    // Only set defaults if they aren't already present
    const newSettings = {};
    if (result.enabled === undefined) newSettings.enabled = true;
    if (result.speed === undefined) newSettings.speed = 16;
    
    if (Object.keys(newSettings).length > 0) {
      chrome.storage.sync.set(newSettings);
    }
  });
});
