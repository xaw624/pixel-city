# Reglas R8 / ProGuard para Yoli (Tecnocuache)

# Conservar todos los puentes Java <-> JavaScript usados por WebView
-keepattributes *Annotation*
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
-keep class com.tecnocuache.yoli.PixelCityWallpaperService$PixelEngine$Bridge { *; }
-keep class com.tecnocuache.yoli.SettingsActivity$PreviewBridge { *; }

# Google Play Billing y AdMob incluyen sus propias consumer rules en sus AARs,
# pero garantizamos la conservación de los callbacks locales.
-keepclassmembers class com.tecnocuache.yoli.BillingManager { *; }
-keepclassmembers class com.tecnocuache.yoli.AdsManager { *; }
-keepclassmembers class com.tecnocuache.yoli.CatalogModels$* { *; }

# Credential Manager: la implementación de Play Services se carga por reflexión.
-if class androidx.credentials.CredentialManager
-keep class androidx.credentials.playservices.** {
  *;
}
