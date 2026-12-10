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
    const appOrigin = process.env.APP_ORIGIN?.trim();
    const renderOrigin = isProduction ? process.env.RENDER_EXTERNAL_URL?.trim() : "";
    if (isProduction && !appOrigin && !renderOrigin) {
        throw new Error("APP_ORIGIN or Render's RENDER_EXTERNAL_URL is required in production.");
    }

    return new Set([
        ...parseOrigins(appOrigin, "APP_ORIGIN"),
        ...parseOrigins(renderOrigin, "RENDER_EXTERNAL_URL"),
        ...parseOrigins(process.env.CORS_ORIGINS, "CORS_ORIGINS"),
        ...(!isProduction ? ["http://localhost:5173", "http://127.0.0.1:5173"] : [])
    ]);
}

module.exports = { getAllowedOrigins };
