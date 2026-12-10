const { applicationDefault, cert, getApp, getApps, initializeApp } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");

const projectId = String(process.env.FIREBASE_PROJECT_ID || "").trim();
if (!/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(projectId)) {
    throw new Error("FIREBASE_PROJECT_ID must be a valid Firebase project ID.");
}

function getCredential() {
    const serviceAccountJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
    if (serviceAccountJson?.trim()) {
        let serviceAccount;
        try {
            serviceAccount = JSON.parse(serviceAccountJson);
        } catch {
            throw new Error("FIREBASE_SERVICE_ACCOUNT_JSON must contain valid service-account JSON.");
        }
        if (
            !serviceAccount
            || typeof serviceAccount !== "object"
            || Array.isArray(serviceAccount)
            || serviceAccount.type !== "service_account"
            || typeof serviceAccount.project_id !== "string"
            || typeof serviceAccount.client_email !== "string"
            || typeof serviceAccount.private_key !== "string"
        ) {
            throw new Error("FIREBASE_SERVICE_ACCOUNT_JSON does not contain a valid service-account credential.");
        }
        if (serviceAccount.project_id !== projectId) {
            throw new Error("The service-account project_id must match FIREBASE_PROJECT_ID.");
        }
        try {
            return cert(serviceAccount);
        } catch {
            throw new Error("Firebase Admin could not initialize the supplied service-account credential.");
        }
    }

    return applicationDefault();
}

const app = getApps().length
    ? getApp()
    : initializeApp({
        credential: getCredential(),
        projectId
    });

module.exports = getAuth(app);
