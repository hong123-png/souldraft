import { OperatorProfile } from "../types";

const STORAGE_KEY = "user_profile_data";

const getElectronAPI = () => {
  if (typeof window === "undefined") return undefined;
  // 预留给 Electron preload 暴露的 API
  return (window as any).electronAPI;
};

export const loadUserProfile = async (): Promise<Partial<OperatorProfile>> => {
  try {
    const electronAPI = getElectronAPI();
    if (electronAPI?.loadProfile) {
      const res = await electronAPI.loadProfile();
      if (res && typeof res === "object") return res as OperatorProfile;
    }
  } catch (e) {
    console.warn("Electron loadProfile failed, fallback to localStorage", e);
  }

  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved ? JSON.parse(saved) : {};
  } catch (e) {
    console.warn("localStorage load failed", e);
    return {};
  }
};

export const saveUserProfile = async (profile: OperatorProfile) => {
  try {
    const electronAPI = getElectronAPI();
    if (electronAPI?.saveProfile) {
      await electronAPI.saveProfile(profile);
      return;
    }
  } catch (e) {
    console.warn("Electron saveProfile failed, fallback to localStorage", e);
  }

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  } catch (e) {
    console.warn("localStorage save failed", e);
  }
};

export const clearUserProfile = async () => {
  try {
    const electronAPI = getElectronAPI();
    if (electronAPI?.clearProfile) {
      await electronAPI.clearProfile();
    }
  } catch (e) {
    console.warn("Electron clearProfile failed, fallback to localStorage", e);
  }

  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch (e) {
    console.warn("localStorage remove failed", e);
  }
};

