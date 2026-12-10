
const mongoose = require("mongoose");
const dns = require("node:dns");
const { logSafeError } = require("../utils/safeErrorLog");

const connectDB = async () => {
    try {
        let dnsServers = String(process.env.MONGO_DNS_SERVERS || "")
            .split(",")
            .map((server) => server.trim())
            .filter(Boolean);
        if (
            !dnsServers.length
            && process.platform === "win32"
            && process.env.NODE_ENV !== "production"
            && process.env.MONGO_USE_GOOGLE_DNS === "true"
        ) {
            dnsServers = ["8.8.8.8", "8.8.4.4"];
        }
        if (dnsServers.length) dns.setServers(dnsServers);

        const conn = await mongoose.connect(
            process.env.MONGO_URI,
            {
                dbName: process.env.MONGO_DB_NAME || "findiq",
                serverSelectionTimeoutMS: 10000
            }
        );

        console.log(`MongoDB Connected: ${conn.connection.host}`);
        console.log(`Database Name: ${conn.connection.name}`);

    } catch (error) {
        logSafeError("database_connection_failed", error);
        process.exit(1);
    }
};

module.exports = connectDB;
