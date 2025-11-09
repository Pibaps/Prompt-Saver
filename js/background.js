import { buildInjector } from './background/injectors.js';

chrome.runtime.onMessage.addListener((message) => {
  if (message.action !== 'openChat') return;
  const { baseUrl, injectScript } = buildInjector(message.aiType, { temporary: !!message.temporary });

  const execInject = (tabId, prompt) => {
    chrome.scripting.executeScript({ target: { tabId }, func: injectScript, args: [prompt] });
  };

  if (message.aiType === 'notebooklm' || !message.openNewTab) {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const currentTab = tabs[0];
      if (currentTab.url && currentTab.url.includes(baseUrl)) {
        execInject(currentTab.id, message.prompt);
      } else {
        chrome.tabs.update(currentTab.id, { url: baseUrl }, (tab) => {
          chrome.tabs.onUpdated.addListener(function listener(tabId, info) {
            if (tabId === tab.id && info.status === 'complete') {
              chrome.tabs.onUpdated.removeListener(listener);
              execInject(tab.id, message.prompt);
            }
          });
        });
      }
    });
  } else {
    chrome.tabs.create({ url: baseUrl }, (tab) => {
      chrome.tabs.onUpdated.addListener(function listener(tabId, info) {
        if (tabId === tab.id && info.status === 'complete') {
          chrome.tabs.onUpdated.removeListener(listener);
          execInject(tab.id, message.prompt);
        }
      });
    });
  }
});