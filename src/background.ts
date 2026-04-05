import { storage } from './lib/storage';

chrome.action.onClicked.addListener((tab) => {
  if (tab.id) {
    chrome.tabs.sendMessage(tab.id, { action: 'toggle_timer' });
  }
});

// Handle messages from content script or popup
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'get_state') {
    storage.getState().then(sendResponse);
    return true; // Keep channel open
  }
  
  if (message.action === 'save_state') {
    storage.saveState(message.state).then(() => sendResponse({ success: true }));
    return true;
  }
});
