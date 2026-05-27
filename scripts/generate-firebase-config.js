const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "..");
const envPath = path.join(root, ".env");
const outputPath = path.join(root, "assets", "scripts", "firebase", "FirebaseConfig.env.ts");
const metaPath = outputPath + ".meta";

function parseEnv(content) {
    const result = {};
    content.split(/\r?\n/).forEach((line) => {
        const trimmed = line.trim();
        if (!trimmed || trimmed.indexOf("#") === 0) {
            return;
        }

        const index = trimmed.indexOf("=");
        if (index === -1) {
            return;
        }

        const key = trimmed.slice(0, index).trim();
        let value = trimmed.slice(index + 1).trim();
        if ((value[0] === "\"" && value[value.length - 1] === "\"") || (value[0] === "'" && value[value.length - 1] === "'")) {
            value = value.slice(1, -1);
        }

        result[key] = value;
    });
    return result;
}

function requireValue(env, key) {
    if (!env[key]) {
        throw new Error(`Missing ${key} in .env`);
    }

    return env[key];
}

function quote(value) {
    return JSON.stringify(value);
}

if (!fs.existsSync(envPath)) {
    throw new Error("Missing .env. Copy .env.example to .env and fill Firebase config first.");
}

const env = parseEnv(fs.readFileSync(envPath, "utf8"));
const ts = `import { FirebaseWebConfig } from "./FirebaseConfig";

var FirebaseConfigEnv: FirebaseWebConfig = {
    apiKey: ${quote(requireValue(env, "FIREBASE_API_KEY"))},
    authDomain: ${quote(requireValue(env, "FIREBASE_AUTH_DOMAIN"))},
    databaseURL: ${quote(requireValue(env, "FIREBASE_DATABASE_URL"))},
    projectId: ${quote(requireValue(env, "FIREBASE_PROJECT_ID"))},
    storageBucket: ${quote(requireValue(env, "FIREBASE_STORAGE_BUCKET"))},
    messagingSenderId: ${quote(requireValue(env, "FIREBASE_MESSAGING_SENDER_ID"))},
    appId: ${quote(requireValue(env, "FIREBASE_APP_ID"))},
};

export default FirebaseConfigEnv;
`;

fs.writeFileSync(outputPath, ts, "utf8");

if (!fs.existsSync(metaPath)) {
    fs.writeFileSync(metaPath, `{
  "ver": "1.1.0",
  "uuid": "cfafd04e-0d42-4b9d-b077-74d5994bd20d",
  "importer": "typescript",
  "isPlugin": false,
  "loadPluginInWeb": true,
  "loadPluginInNative": true,
  "loadPluginInEditor": false,
  "subMetas": {}
}
`, "utf8");
}

console.log(`Generated ${path.relative(root, outputPath)}`);
