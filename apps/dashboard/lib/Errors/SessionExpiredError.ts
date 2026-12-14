export class SessionExpiredError extends Error {
    constructor() {
        super("Your session has ended. Please sign in again.");
    }
}
