export {};

declare global {
  interface Window {
    electronAPI?: {
      loadProfile: () => Promise<any>;
      saveProfile: (profile: any) => Promise<void>;
      clearProfile?: () => Promise<void>;
    };
  }
}

