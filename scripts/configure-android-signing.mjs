#!/usr/bin/env node
/**
 * Injects a production release signingConfig into android/app/build.gradle
 * when ANDROID_KEYSTORE_BASE64 and related env vars are configured in CI.
 */
import fs from "node:fs";
import path from "node:path";

const gradlePath = path.resolve(process.cwd(), "android/app/build.gradle");
const keystorePath = path.resolve(process.cwd(), "android/app/release.keystore");

const keystoreBase64 = process.env.ANDROID_KEYSTORE_BASE64;
const storePassword = process.env.ANDROID_KEYSTORE_PASSWORD;
const keyAlias = process.env.ANDROID_KEY_ALIAS;
const keyPassword = process.env.ANDROID_KEY_PASSWORD;

if (!keystoreBase64 || !storePassword || !keyAlias || !keyPassword) {
  console.log("No production Android keystore secrets found; using default prebuild signing config.");
  process.exit(0);
}

if (!fs.existsSync(gradlePath)) {
  console.error(`Expected ${gradlePath} to exist. Run expo prebuild first.`);
  process.exit(1);
}

fs.writeFileSync(keystorePath, Buffer.from(keystoreBase64, "base64"));

let gradle = fs.readFileSync(gradlePath, "utf8");

const releaseSigningBlock = `        release {
            storeFile file('release.keystore')
            storePassword System.getenv('ANDROID_KEYSTORE_PASSWORD')
            keyAlias System.getenv('ANDROID_KEY_ALIAS')
            keyPassword System.getenv('ANDROID_KEY_PASSWORD')
        }`;

if (!gradle.includes("release.keystore")) {
  gradle = gradle.replace(
    /signingConfigs\s*\{\s*debug\s*\{[\s\S]*?\}\s*\}/,
    (match) => match.replace(/\}\s*$/, `${releaseSigningBlock}\n    }`),
  );
}

gradle = gradle.replace(
  /(release\s*\{[\s\S]*?)signingConfig\s+signingConfigs\.debug/,
  "$1signingConfig signingConfigs.release",
);

fs.writeFileSync(gradlePath, gradle, "utf8");
console.log("Configured production release signing in android/app/build.gradle.");
