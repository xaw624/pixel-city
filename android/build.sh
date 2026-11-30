#!/usr/bin/env bash
# Compila y firma Yoli (Live Wallpaper para Android — Tecnocuache):
#   dist/yoli-<versión>.aab   (para Google Play Store)
#   dist/yoli-<versión>.apk   (para instalación directa / pruebas)
#
# Uso:
#   ./android/build.sh              # compila release (.aab + .apk)
#   ./android/build.sh debug        # compila solo debug (.apk con anuncios de prueba)
set -euo pipefail
cd "$(dirname "$0")/.."

version=$(sed -n 's/.*"Version": *"\([^"]*\)".*/\1/p' package/metadata.json)
mode="${1:-release}"

# Localiza un JDK con javac si JAVA_HOME no está definido.
if [ -z "${JAVA_HOME:-}" ] || [ ! -x "${JAVA_HOME}/bin/javac" ]; then
    for cand in \
        "$HOME/.local/opt"/jdk-* \
        /usr/lib/jvm/java-17-openjdk-* \
        /usr/lib/jvm/java-21-openjdk-*; do
        if [ -x "$cand/bin/javac" ]; then
            export JAVA_HOME="$cand"
            break
        fi
    done
fi
[ -n "${JAVA_HOME:-}" ] && [ -x "$JAVA_HOME/bin/javac" ] || {
    echo "No encontré un JDK con javac. Define JAVA_HOME o instala openjdk-17-jdk / openjdk-21-jdk." >&2
    exit 1
}

export ANDROID_HOME="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-$HOME/Android/Sdk}}"
[ -d "$ANDROID_HOME" ] || {
    echo "No encontré el SDK de Android en $ANDROID_HOME (define ANDROID_HOME)." >&2
    exit 1
}

mkdir -p dist

if [ "$mode" = "debug" ]; then
    (cd android && ./gradlew assembleDebug)
    cp android/app/build/outputs/apk/debug/app-debug.apk "dist/yoli-$version-debug.apk"
    echo "dist/yoli-$version-debug.apk"
else
    if [ ! -f android/admob.properties ] && [ -z "${ADMOB_APP_ID:-}" ]; then
        echo "AVISO: android/admob.properties no existe; compilando release con IDs de prueba de AdMob." >&2
    fi
    (cd android && ./gradlew bundleRelease assembleRelease)
    cp android/app/build/outputs/bundle/release/app-release.aab "dist/yoli-$version.aab"
    cp android/app/build/outputs/apk/release/app-release.apk "dist/yoli-$version.apk"
    echo "dist/yoli-$version.aab"
    echo "dist/yoli-$version.apk"
fi
