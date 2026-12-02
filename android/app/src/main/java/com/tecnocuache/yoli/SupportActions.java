package com.tecnocuache.yoli;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Build;
import android.util.Log;
import android.widget.Toast;
import com.google.android.play.core.review.ReviewInfo;
import com.google.android.play.core.review.ReviewManager;
import com.google.android.play.core.review.ReviewManagerFactory;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

// Calificar Yoli y reportar errores (sin servidor):
// - openStorePage: abre la ficha de Yoli en Google Play (botón "Calificar Yoli").
// - maybeAskForReview: la ventana de calificación de Google dentro de la app, una sola vez, cuando la
//   persona ya puso un fondo en 3 días distintos (Google decide si de verdad la muestra).
// - sendBugReport: abre el correo con el destinatario, el asunto y los datos del teléfono ya escritos.
public final class SupportActions {
    private static final String TAG = "YoliSupport";
    private static final String KEY_APPLY_DAYS = "review_apply_days";
    private static final String KEY_LAST_APPLY_DAY = "review_last_apply_day";
    private static final String KEY_REVIEW_ASKED = "review_asked";
    private static final int DAYS_BEFORE_REVIEW = 3;

    private SupportActions() { }

    public static void openStorePage(Activity act) {
        String pkg = act.getPackageName();
        try {
            act.startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=" + pkg)));
        } catch (ActivityNotFoundException e) {
            try {
                act.startActivity(new Intent(Intent.ACTION_VIEW,
                    Uri.parse("https://play.google.com/store/apps/details?id=" + pkg)));
            } catch (Exception ignored) {
            }
        }
    }

    // Llamar cada vez que la persona aplica un fondo. Cuenta días distintos y, al tercero, pide la
    // calificación con la API de Google Play (una sola vez en la vida de la instalación).
    public static void onWallpaperApplied(Activity act) {
        SharedPreferences sp = Prefs.get(act);
        if (sp.getBoolean(KEY_REVIEW_ASKED, false)) return;
        String today = new SimpleDateFormat("yyyyMMdd", Locale.US).format(new Date());
        int days = sp.getInt(KEY_APPLY_DAYS, 0);
        if (!today.equals(sp.getString(KEY_LAST_APPLY_DAY, ""))) {
            days++;
            sp.edit().putInt(KEY_APPLY_DAYS, days).putString(KEY_LAST_APPLY_DAY, today).apply();
        }
        if (days >= DAYS_BEFORE_REVIEW) askForReview(act);
    }

    private static void askForReview(final Activity act) {
        Prefs.get(act).edit().putBoolean(KEY_REVIEW_ASKED, true).apply();
        try {
            final ReviewManager manager = ReviewManagerFactory.create(act);
            manager.requestReviewFlow().addOnCompleteListener(task -> {
                if (!task.isSuccessful() || act.isFinishing()) return;
                ReviewInfo info = task.getResult();
                manager.launchReviewFlow(act, info);
            });
        } catch (Throwable t) {
            Log.w(TAG, "No se pudo pedir la calificación", t);
        }
    }

    public static void sendBugReport(Activity act) {
        String subject = act.getString(R.string.report_subject, BuildConfig.VERSION_NAME);
        String body = act.getString(R.string.report_body_intro) + "\n\n\n\n" + deviceSummary(act);
        Intent i = new Intent(Intent.ACTION_SENDTO, Uri.parse("mailto:"));
        i.putExtra(Intent.EXTRA_EMAIL, new String[] { BuildConfig.SUPPORT_EMAIL });
        i.putExtra(Intent.EXTRA_SUBJECT, subject);
        i.putExtra(Intent.EXTRA_TEXT, body);
        try {
            act.startActivity(Intent.createChooser(i, act.getString(R.string.report_chooser)));
        } catch (Exception e) {
            Toast.makeText(act, act.getString(R.string.report_no_mail, BuildConfig.SUPPORT_EMAIL), Toast.LENGTH_LONG).show();
        }
    }

    // Datos que ayudan a reproducir un error. Nada personal: versión, teléfono y fondo elegido.
    static String deviceSummary(Context ctx) {
        SharedPreferences sp = Prefs.get(ctx);
        StringBuilder sb = new StringBuilder("---\n");
        sb.append("Yoli ").append(BuildConfig.VERSION_NAME).append(" (").append(BuildConfig.VERSION_CODE).append(")\n");
        sb.append("Android ").append(Build.VERSION.RELEASE).append(" (API ").append(Build.VERSION.SDK_INT).append(")\n");
        sb.append(ctx.getString(R.string.report_device)).append(": ").append(Build.MANUFACTURER).append(' ').append(Build.MODEL).append('\n');
        sb.append(ctx.getString(R.string.report_home)).append(": ")
            .append(Prefs.getCollection(ctx)).append(':').append(sp.getString(Prefs.KEY_SCENE, "city"))
            .append(WallpaperStatus.isOnHome(ctx) ? "" : " (" + ctx.getString(R.string.report_not_active) + ")").append('\n');
        sb.append(ctx.getString(R.string.report_lock)).append(": ")
            .append(sp.getString(Prefs.KEY_LOCK_COLLECTION, "-")).append(':').append(sp.getString(Prefs.KEY_LOCK_SCENE, "-"))
            .append(WallpaperStatus.isOnLock(ctx) ? "" : " (" + ctx.getString(R.string.report_not_active) + ")").append('\n');
        return sb.toString();
    }
}
