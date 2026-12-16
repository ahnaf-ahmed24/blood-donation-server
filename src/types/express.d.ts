import type { IUser } from "../models/User";
import type { AccessTokenPayload } from "../utils/token";

declare global {
  namespace Express {
    interface Request {
      /** Populated by `requireAuth` – the live user document from MongoDB. */
      user?: IUser;
      /** Decoded JWT claims. */
      auth?: AccessTokenPayload;
    }
  }
}

export {};
