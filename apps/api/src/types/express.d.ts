import type { AuthUser, DataStore } from '../database/types.js';

declare global {
  namespace Express {
    interface Request {
      requestId: string;
      user?: AuthUser;
      accessToken?: string;
      store?: DataStore;
    }
  }
}

export {};
