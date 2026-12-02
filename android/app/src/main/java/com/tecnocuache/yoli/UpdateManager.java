package com.tecnocuache.yoli;

import android.app.Activity;
import android.app.AlertDialog;
import android.util.Log;
import androidx.annotation.Nullable;
import com.google.android.play.core.appupdate.AppUpdateInfo;
import com.google.android.play.core.appupdate.AppUpdateManager;
import com.google.android.play.core.appupdate.AppUpdateManagerFactory;
import com.google.android.play.core.appupdate.AppUpdateOptions;
import com.google.android.play.core.install.InstallStateUpdatedListener;
import com.google.android.play.core.install.model.AppUpdateType;
import com.google.android.play.core.install.model.InstallStatus;
import com.google.android.play.core.install.model.UpdateAvailability;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

// Actualizaciones de la app con la API oficial de Google Play (actualizaciones dentro de la app).
// - Obligatoria: si el catálogo del CDN pide "app.minVersionCode" mayor que esta versión y Google Play
//   confirma que hay una versión nueva, se abre la pantalla de actualización de Google, que no deja
//   seguir usando la app. Si la persona la cierra, aparece un aviso que no se puede quitar.
// - Sugerida: si hay versión nueva pero no es obligatoria, se ofrece bajarla en segundo plano (a lo
//   más una vez al día) y al terminar se pide reiniciar.
// Solo funciona con instalaciones desde Google Play. Si Play no confirma una versión nueva, no bloquea:
// así un minVersionCode mal puesto o un retraso de Play nunca deja a nadie sin poder entrar.
// El fondo de pantalla no se bloquea; sigue con la versión instalada hasta que se actualice.
public final class UpdateManager {
    private static final String TAG = "YoliUpdate";
    public static final int REQ_UPDATE = 4321;
    private static final String KEY_FLEX_ASKED_DAY = "update_flex_asked_day";

    // Solo para pruebas (FakeAppUpdateManager).
    static AppUpdateManager testManager;

    private final Activity act;
    private final AppUpdateManager manager;
    private boolean required;
    private AlertDialog blockDialog;
    private AlertDialog restartDialog;
    private final InstallStateUpdatedListener listener = state -> {
        if (state.installStatus() == InstallStatus.DOWNLOADED) promptRestart();
    };

    public UpdateManager(Activity activity) {
        this.act = activity;
        this.manager = testManager != null ? testManager : AppUpdateManagerFactory.create(activity);
        manager.registerListener(listener);
    }

    public void destroy() {
        manager.unregisterListener(listener);
        hideBlock();
        if (restartDialog != null) restartDialog.dismiss();
    }

    public boolean isRequired() {
        return required;
    }

    // Llamar en onResume y cuando llegue un catálogo nuevo.
    public void check(@Nullable CatalogModels.CatalogData catalog) {
        final int min = catalog != null ? catalog.minVersionCode : 0;
        manager.getAppUpdateInfo().addOnSuccessListener(info -> {
            if (act.isFinishing()) return;
            // Una actualización obligatoria que quedó a medias se retoma.
            if (info.updateAvailability() == UpdateAvailability.DEVELOPER_TRIGGERED_UPDATE_IN_PROGRESS) {
                required = true;
                startFlow(info, AppUpdateType.IMMEDIATE);
                return;
            }
            if (info.installStatus() == InstallStatus.DOWNLOADED) {
                promptRestart();
                return;
            }
            if (info.updateAvailability() != UpdateAvailability.UPDATE_AVAILABLE) {
                required = false;
                hideBlock();
                return;
            }
            required = BuildConfig.VERSION_CODE < min;
            if (required) {
                if (info.isUpdateTypeAllowed(AppUpdateType.IMMEDIATE)) startFlow(info, AppUpdateType.IMMEDIATE);
                else showBlock();
            } else if (info.isUpdateTypeAllowed(AppUpdateType.FLEXIBLE) && !askedFlexibleToday()) {
                markFlexibleAsked();
                startFlow(info, AppUpdateType.FLEXIBLE);
            }
        }).addOnFailureListener(e -> Log.w(TAG, "No se pudo consultar Google Play: " + e.getMessage()));
    }

    // Llamar desde onActivityResult de la actividad.
    public boolean onActivityResult(int requestCode, int resultCode) {
        if (requestCode != REQ_UPDATE) return false;
        if (resultCode != Activity.RESULT_OK && required) showBlock();
        return true;
    }

    private void startFlow(AppUpdateInfo info, int type) {
        try {
            manager.startUpdateFlowForResult(info, act, AppUpdateOptions.newBuilder(type).build(), REQ_UPDATE);
        } catch (Exception e) {
            Log.w(TAG, "No se pudo abrir la actualización", e);
            if (type == AppUpdateType.IMMEDIATE) showBlock();
        }
    }

    // Aviso que no se puede cerrar: actualizar o salir.
    private void showBlock() {
        if (blockDialog != null && blockDialog.isShowing()) return;
        blockDialog = new AlertDialog.Builder(act)
            .setTitle(R.string.update_required_title)
            .setMessage(R.string.update_required_msg)
            .setCancelable(false)
            .setPositiveButton(R.string.update_required_btn, (d, w) -> {
                manager.getAppUpdateInfo().addOnSuccessListener(info -> {
                    if (info.updateAvailability() == UpdateAvailability.UPDATE_AVAILABLE
                        && info.isUpdateTypeAllowed(AppUpdateType.IMMEDIATE)) {
                        startFlow(info, AppUpdateType.IMMEDIATE);
                    } else {
                        SupportActions.openStorePage(act);
                    }
                }).addOnFailureListener(e -> SupportActions.openStorePage(act));
            })
            .setNegativeButton(R.string.update_required_exit, (d, w) -> act.finishAffinity())
            .create();
        blockDialog.show();
    }

    private void hideBlock() {
        if (blockDialog != null && blockDialog.isShowing()) blockDialog.dismiss();
        blockDialog = null;
    }

    private void promptRestart() {
        if (act.isFinishing() || (restartDialog != null && restartDialog.isShowing())) return;
        restartDialog = new AlertDialog.Builder(act)
            .setTitle(R.string.update_ready_title)
            .setMessage(R.string.update_ready_msg)
            .setPositiveButton(R.string.update_ready_restart, (d, w) -> manager.completeUpdate())
            .setNegativeButton(R.string.update_ready_later, null)
            .create();
        restartDialog.show();
    }

    private boolean askedFlexibleToday() {
        return today().equals(Prefs.get(act).getString(KEY_FLEX_ASKED_DAY, ""));
    }

    private void markFlexibleAsked() {
        Prefs.get(act).edit().putString(KEY_FLEX_ASKED_DAY, today()).apply();
    }

    private static String today() {
        return new SimpleDateFormat("yyyyMMdd", Locale.US).format(new Date());
    }
}
