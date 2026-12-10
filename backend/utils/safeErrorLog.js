function safeErrorDetails(error) {
    const details = {
        errorType: typeof error?.name === "string" ? error.name : "Error"
    };

    if (Number.isInteger(error?.code)) {
        details.errorCode = error.code;
    } else if (typeof error?.code === "string" && /^[A-Za-z0-9_./-]{1,80}$/.test(error.code)) {
        details.errorCode = error.code;
    }

    if (error?.keyPattern && typeof error.keyPattern === "object") {
        details.mongoKeyFields = Object.keys(error.keyPattern);
    }

    if (error?.errors && typeof error.errors === "object") {
        details.validationPaths = Object.keys(error.errors);
    }

    return details;
}

function logSafeError(event, error, context = {}) {
    console.error(JSON.stringify({
        event,
        ...context,
        ...safeErrorDetails(error)
    }));
}

module.exports = { logSafeError };
