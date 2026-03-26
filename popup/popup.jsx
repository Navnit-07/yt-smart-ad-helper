import React, { useState, useEffect } from 'react';
import { createRoot } from 'react-dom/client';

const Popup = () => {
  const [settings, setSettings] = useState({ enabled: true, speed: 16 });

  useEffect(() => {
    // Load config from settings
    chrome.storage.sync.get(['enabled', 'speed'], (result) => {
      setSettings(prev => ({
        enabled: result.enabled !== undefined ? result.enabled : prev.enabled,
        speed: result.speed !== undefined ? result.speed : prev.speed
      }));
    });
  }, []);

  const updateSettings = (newSettings) => {
    setSettings(newSettings);
    chrome.storage.sync.set(newSettings, () => {
      // Send message to active tab to update immediately
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        if (tabs[0] && tabs[0].url && tabs[0].url.includes('youtube.com')) {
          chrome.tabs.sendMessage(tabs[0].id, {
            type: 'UPDATE_SETTINGS',
            settings: newSettings
          }, (response) => {
            // Ignore error for missing listener when tab is not fully loaded
            if (chrome.runtime.lastError) {
              // Ignore
            }
          });
        }
      });
    });
  };

  const handleToggle = (e) => {
    updateSettings({ ...settings, enabled: e.target.checked });
  };

  const handleSpeedChange = (e) => {
    updateSettings({ ...settings, speed: parseFloat(e.target.value) });
  };

  return (
    <div className="container">
      <h2>YT Smart Ad Helper Pro</h2>
      
      <div className="card">
        <label className="toggle-label">
          <span className="toggle-text">Enable Extension</span>
          <div className="switch">
            <input 
              type="checkbox" 
              checked={settings.enabled} 
              onChange={handleToggle} 
            />
            <span className="slider round"></span>
          </div>
        </label>
      </div>

      <div className={`card ${!settings.enabled ? 'disabled' : ''}`}>
        <div className="slider-header">
          <span>Ad Playback Speed</span>
          <span className="speed-badge">{settings.speed}x</span>
        </div>
        <input 
          type="range" 
          min="2" 
          max="16" 
          step="0.5" 
          value={settings.speed} 
          onChange={handleSpeedChange} 
          disabled={!settings.enabled}
          className="speed-slider"
        />
        <div className="slider-marks">
          <span>2x</span>
          <span>16x</span>
        </div>
      </div>
      
      <div className="footer">
        Automatically mutes, speeds up, and skips ads.
      </div>
    </div>
  );
};

const root = createRoot(document.getElementById('root'));
root.render(<Popup />);
