package com.tecnocuache.yoli;

import android.app.Activity;
import android.os.CancellationSignal;
import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.credentials.ClearCredentialStateRequest;
import androidx.credentials.Credential;
import androidx.credentials.CredentialManager;
import androidx.credentials.CredentialManagerCallback;
import androidx.credentials.CustomCredential;
import androidx.credentials.GetCredentialRequest;
import androidx.credentials.GetCredentialResponse;
import androidx.credentials.exceptions.ClearCredentialException;
import androidx.credentials.exceptions.GetCredentialCancellationException;
import androidx.credentials.exceptions.GetCredentialException;
import androidx.credentials.exceptions.NoCredentialException;
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption;
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential;
import java.util.concurrent.Executor;

// "Iniciar sesión con Google" con Credential Manager. Pide un ID token para el cliente web de Yoli
// (BuildConfig.GOOGLE_WEB_CLIENT_ID): la API lo verifica con las llaves públicas de Google.
// Google identifica la app por paquete + SHA-1 de la firma (clientes Android en Google Cloud).
final class GoogleSignIn {
    interface Callback {
        void onIdToken(String idToken);

        // message = null si la persona canceló (no hace falta avisar nada).
        void onError(@Nullable String message);
    }

    private GoogleSignIn() { }

    static void start(final Activity act, final Callback cb) {
        GetSignInWithGoogleOption option =
            new GetSignInWithGoogleOption.Builder(BuildConfig.GOOGLE_WEB_CLIENT_ID).build();
        GetCredentialRequest request = new GetCredentialRequest.Builder()
            .addCredentialOption(option)
            .build();
        CredentialManager.create(act).getCredentialAsync(act, request, new CancellationSignal(),
            mainExecutor(act),
            new CredentialManagerCallback<GetCredentialResponse, GetCredentialException>() {
                @Override
                public void onResult(GetCredentialResponse result) {
                    Credential c = result.getCredential();
                    if (c instanceof CustomCredential
                        && GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL.equals(c.getType())) {
                        try {
                            cb.onIdToken(GoogleIdTokenCredential.createFrom(c.getData()).getIdToken());
                            return;
                        } catch (Exception ignored) {
                        }
                    }
                    cb.onError(act.getString(R.string.account_error_google, c.getType()));
                }

                @Override
                public void onError(@NonNull GetCredentialException e) {
                    if (e instanceof GetCredentialCancellationException) {
                        cb.onError(null);
                    } else if (e instanceof NoCredentialException) {
                        cb.onError(act.getString(R.string.account_error_no_google));
                    } else {
                        cb.onError(act.getString(R.string.account_error_google, e.getClass().getSimpleName()));
                    }
                }
            });
    }

    // Al cerrar sesión: que la próxima vez Google vuelva a preguntar qué cuenta usar.
    static void clear(Activity act) {
        try {
            CredentialManager.create(act).clearCredentialStateAsync(new ClearCredentialStateRequest(),
                new CancellationSignal(), mainExecutor(act),
                new CredentialManagerCallback<Void, ClearCredentialException>() {
                    @Override
                    public void onResult(Void result) { }

                    @Override
                    public void onError(@NonNull ClearCredentialException e) { }
                });
        } catch (Exception ignored) {
        }
    }

    private static Executor mainExecutor(Activity act) {
        return act.getMainExecutor();
    }
}
