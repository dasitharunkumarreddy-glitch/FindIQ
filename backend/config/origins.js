function parseOrigins(value, name) {
    return String(value || "")
        .split(",")
        .map((origin) => origin.trim())
        .filter(Boolean)
        .map((origin) => {
            let parsed;
            try {
                parsed = new URL(origin);
            } catch {
                throw new Error(`${name} must contain valid origins.`);
            }
            if (parsed.origin !== origin.replace(/\/$/, "") || parsed.username || parsed.password) {
                throw new Error(`${name} must contain origins without paths or credentials.`);
            }
            if (process.env.NODE_ENV === "production" && parsed.protocol !== "https:") {
                throw new Error(`${name} must use HTTPS in production.`);
            }
            return parsed.origin;
        });
}

function getAllowedOrigins() {
    const isProduction = process.env.NODE_ENV === "production";
    if (isProduction && !process.env.APP_ORIGIN?.trim()) {
        throw new Error("APP_ORIGIN is required in production.");
    }

    return new Set([
        ...parseOrigins(process.env.APP_ORIGIN, "APP_ORIGIN"),
        ...parseOrigins(process.env.CORS_ORIGINS, "CORS_ORIGINS"),
        ...(!isProduction ? ["http://localhost:5173", "http://127.0.0.1:5173"] : [])
    ]);
}

module.exports = { getAllowedOrigins };
