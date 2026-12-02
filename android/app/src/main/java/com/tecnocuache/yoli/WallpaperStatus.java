package com.tecnocuache.yoli;

import android.app.WallpaperInfo;
import android.app.WallpaperManager;
import android.content.Context;
import android.os.Build;

// Averigua dónde se ve Yoli: en la pantalla de inicio, en la de bloqueo o en ninguna.
//
// Yoli es un fondo animado. Android no deja que una app ponga un fondo animado por su cuenta:
// solo puede abrir el selector del sistema, y ahí el usuario elige «Pantalla de inicio» o
// «Pantalla de inicio y de bloqueo». Si elige solo inicio, Android guarda la imagen anterior como
// fondo del bloqueo y Yoli nunca se dibuja ahí, aunque en la app se elija «Bloqueo». Algunos
// fabricantes (Xiaomi/HyperOS, varias capas de Samsung, Oppo, etc.) ni siquiera ofrecen la opción
// de bloqueo para fondos animados de otras apps. Por eso hay que revisarlo y avisar.
public final class WallpaperStatus {
    private WallpaperStatus() {}

    // ¿Yoli es el fondo animado de la pantalla de inicio?
    public static boolean isOnHome(Context ctx) {
        try {
            WallpaperInfo info = WallpaperManager.getInstance(ctx).getWallpaperInfo();
            return isYoli(ctx, info);
        } catch (Throwable t) {
            return false;
        }
    }

    // ¿Yoli se ve en la pantalla de bloqueo?
    public static boolean isOnLock(Context ctx) {
        WallpaperManager wm;
        try {
            wm = WallpaperManager.getInstance(ctx);
        } catch (Throwable t) {
            return false;
        }
        // Android 14+: el bloqueo puede tener su propio fondo animado.
        if (Build.VERSION.SDK_INT >= 34) {
            try {
                WallpaperInfo lockInfo = wm.getWallpaperInfo(WallpaperManager.FLAG_LOCK);
                if (lockInfo != null) return isYoli(ctx, lockInfo);
            } catch (Throwable ignored) {}
        }
        // Si el bloqueo tiene un fondo propio (casi siempre una imagen fija), su id es >= 0.
        // Si comparte el de inicio, no hay fondo de bloqueo propio y el id es negativo.
        try {
            if (wm.getWallpaperId(WallpaperManager.FLAG_LOCK) >= 0) return false;
        } catch (Throwable ignored) {}
        return isOnHome(ctx);
    }

    // ¿Yoli está en alguna de las dos pantallas?
    public static boolean isActiveAnywhere(Context ctx) {
        return isOnHome(ctx) || isOnLock(ctx);
    }

    private static boolean isYoli(Context ctx, WallpaperInfo info) {
        return info != null && ctx.getPackageName().equals(info.getPackageName());
    }
}
