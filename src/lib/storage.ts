import { ExtensionState, TimerSession, HistoryItem } from '../types';

const STORAGE_KEY = 'web_timer_state';

export const storage = {
  async getState(): Promise<ExtensionState> {
    const defaultState: ExtensionState = { currentSession: null, history: [] };
    if (typeof chrome !== 'undefined' && chrome.storage) {
      const result = await chrome.storage.local.get(STORAGE_KEY);
      return (result[STORAGE_KEY] as ExtensionState) || defaultState;
    }
    // Fallback for development/preview
    const local = localStorage.getItem(STORAGE_KEY);
    return local ? (JSON.parse(local) as ExtensionState) : defaultState;
  },

  async saveState(state: ExtensionState): Promise<void> {
    if (typeof chrome !== 'undefined' && chrome.storage) {
      await chrome.storage.local.set({ [STORAGE_KEY]: state });
    } else {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    }
  },

  async updateCurrentSession(session: TimerSession | null): Promise<void> {
    const state = await this.getState();
    state.currentSession = session;
    await this.saveState(state);
  },

  async addToHistory(item: HistoryItem): Promise<void> {
    const state = await this.getState();
    state.history = [item, ...state.history];
    await this.saveState(state);
  },

  async clearHistory(): Promise<void> {
    const state = await this.getState();
    state.history = [];
    await this.saveState(state);
  },

  async deleteHistoryItem(id: string): Promise<void> {
    const state = await this.getState();
    state.history = state.history.filter(item => item.id !== id);
    await this.saveState(state);
  }
};
