#!/usr/bin/env bash
# Compila y firma el APK de Pixel City (Live Wallpaper para Android):
#   dist/pixel-city-android-<versión>.apk
# Usa directamente el SDK de Android (aapt2, d8, zipalign, apksigner) sin Gradle.
set -euo pipefail
cd "$(dirname "$0")/.."

version=$(sed -n 's/.*"Version": *"\([^"]*\)".*/\1/p' package/metadata.json)
sdk="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-$HOME/Android/Sdk}}"
[ -d "$sdk" ] || { echo "No encontré el SDK de Android en $sdk (define ANDROID_HOME)." >&2; exit 1; }

bt=$(ls -d "$sdk/build-tools"/* 2>/dev/null | sort -V | tail -n 1)
plat=$(ls -d "$sdk/platforms"/android-* 2>/dev/null | sort -V | tail -n 1)
[ -n "$bt" ] && [ -n "$plat" ] || { echo "Faltan build-tools o platforms en $sdk." >&2; exit 1; }

aapt2="$bt/aapt2"
d8="$bt/d8"
zipalign="$bt/zipalign"
apksigner="$bt/apksigner"
android_jar="$plat/android.jar"

work="dist/android-build"
apk="dist/pixel-city-android-$version.apk"
keystore="${ANDROID_KEYSTORE:-dist/android-debug.keystore}"

rm -rf "$work" "$apk"
mkdir -p "$work/res/drawable" "$work/assets" "$work/gen" "$work/classes"

# Recursos y assets (reutiliza scene.js del paquete principal).
cp -r android/res/* "$work/res/"
cp android/assets/index.html "$work/assets/"
cp package/contents/ui/scene.js "$work/assets/"

# Ícono cuadrado y miniatura vertical en pixel art a partir de docs/noche.png.
magick docs/noche.png -gravity center -crop 1080x1080+0+0 +repage -filter point -resize 192x192 "$work/res/drawable/ic_launcher.png"
magick docs/noche.png -gravity center -crop 608x1080+0+0 +repage -filter point -resize 320x568 "$work/res/drawable/thumb.png"

# 1. Compilar y enlazar recursos + assets.
"$aapt2" compile --dir "$work/res" -o "$work/res.zip"
"$aapt2" link \
    -I "$android_jar" \
    --manifest android/AndroidManifest.xml \
    --java "$work/gen" \
    -A "$work/assets" \
    -o "$work/unaligned.apk" \
    "$work/res.zip"

# 2. Compilar Java (usa javac si existe; si no, ECJ_JAR).
mapfile -t java_files < <(find android/src "$work/gen" -name '*.java' | sort)
if command -v javac >/dev/null 2>&1; then
    javac -source 8 -target 8 -encoding UTF-8 -bootclasspath "$android_jar" -d "$work/classes" "${java_files[@]}"
elif [ -n "${ECJ_JAR:-}" ] && [ -f "$ECJ_JAR" ]; then
    java -jar "$ECJ_JAR" -8 -encoding UTF-8 -bootclasspath "$android_jar" -d "$work/classes" "${java_files[@]}"
else
    echo "No encontré javac. Instala openjdk-21-jdk o define ECJ_JAR=/ruta/a/ecj.jar." >&2
    exit 1
fi

# 3. Convertir a DEX (Android 8.0+ / API 26).
mapfile -t class_files < <(find "$work/classes" -name '*.class' | sort)
"$d8" --min-api 26 --lib "$android_jar" --output "$work" "${class_files[@]}"

# 4. Incluir classes.dex en el APK, alinear y firmar.
python3 -c '
import zipfile, sys
with zipfile.ZipFile(sys.argv[1], "a", compression=zipfile.ZIP_DEFLATED) as zf:
    zf.write(sys.argv[2], "classes.dex")
' "$work/unaligned.apk" "$work/classes.dex"

"$zipalign" -f -p 4 "$work/unaligned.apk" "$work/aligned.apk"

if [ ! -f "$keystore" ]; then
    keytool -genkeypair -v -keystore "$keystore" \
        -storepass android -keypass android -alias pixelcity \
        -keyalg RSA -keysize 2048 -validity 10000 \
        -dname "CN=Pixel City,O=Pixel City,C=MX" >/dev/null 2>&1
fi

"$apksigner" sign \
    --ks "$keystore" \
    --ks-key-alias "${ANDROID_KEY_ALIAS:-pixelcity}" \
    --ks-pass "pass:${ANDROID_STORE_PASS:-android}" \
    --key-pass "pass:${ANDROID_KEY_PASS:-android}" \
    --out "$apk" \
    "$work/aligned.apk"

"$apksigner" verify "$apk"
echo "$apk"
