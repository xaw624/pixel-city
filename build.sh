#!/usr/bin/env bash
# Arma los paquetes para publicar, con la versión de package/metadata.json:
#   dist/pixel-city-<versión>.tar.gz         KDE Store (kpackagetool6 -t Plasma/Wallpaper -i ...)
#   dist/pixel-city-lively-<versión>.zip     Lively Wallpaper en Windows (lively/build.sh)
set -euo pipefail
cd "$(dirname "$0")"

version=$(sed -n 's/.*"Version": *"\([^"]*\)".*/\1/p' package/metadata.json)
mkdir -p dist
tarball=dist/pixel-city-$version.tar.gz
rm -f "$tarball"
# Mismo formato que las versiones anteriores: metadata.json y contents/ en la raíz del archivo.
tar --sort=name --owner=0 --group=0 --numeric-owner --mtime="@$(git log -1 --format=%ct)" \
    -C package -czf "$tarball" metadata.json contents
echo "$tarball"

lively/build.sh
