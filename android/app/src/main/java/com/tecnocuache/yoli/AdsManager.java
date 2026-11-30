package com.tecnocuache.yoli;

import android.app.Activity;
import android.util.DisplayMetrics;
import android.util.Log;
import android.view.View;
import android.view.ViewGroup;
import android.widget.FrameLayout;
import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import com.google.android.gms.ads.AdListener;
import com.google.android.gms.ads.AdRequest;
import com.google.android.gms.ads.AdSize;
import com.google.android.gms.ads.AdView;
import com.google.android.gms.ads.LoadAdError;
import com.google.android.gms.ads.MobileAds;
import com.google.android.gms.ads.initialization.InitializationStatus;
import com.google.android.gms.ads.initialization.OnInitializationCompleteListener;
import com.google.android.ump.ConsentForm;
import com.google.android.ump.ConsentInformation;
import com.google.android.ump.ConsentRequestParameters;
import com.google.android.ump.FormError;
import com.google.android.ump.UserMessagingPlatform;
import java.util.concurrent.atomic.AtomicBoolean;

// Gestiona consentimiento UMP y el banner adaptable de AdMob exclusivamente dentro de SettingsActivity.
// Nunca se muestran anuncios sobre el WallpaperService ni la pantalla de bloqueo.
public final class AdsManager {
    private static final String TAG = "YoliAds";

    public interface PrivacyOptionsListener {
        void onPrivacyOptionsRequirementChanged(boolean required);
    }

    private final Activity activity;
    private final FrameLayout bannerContainer;
    private final PrivacyOptionsListener privacyListener;
    private final AtomicBoolean sdkInitialized = new AtomicBoolean(false);
    private ConsentInformation consentInformation;
    private AdView adView;
    private boolean adsRemoved;
    private boolean destroyed = false;

    public AdsManager(Activity activity, FrameLayout bannerContainer, @Nullable PrivacyOptionsListener privacyListener) {
        this.activity = activity;
        this.bannerContainer = bannerContainer;
        this.privacyListener = privacyListener;
        this.adsRemoved = Prefs.isAdsRemoved(activity);
    }

    public void start() {
        if (destroyed) return;
        if (adsRemoved) {
            hideAndDestroyBanner();
            return;
        }
        consentInformation = UserMessagingPlatform.getConsentInformation(activity);
        ConsentRequestParameters params = new ConsentRequestParameters.Builder()
            .setTagForUnderAgeOfConsent(false)
            .build();

        consentInformation.requestConsentInfoUpdate(
            activity,
            params,
            new ConsentInformation.OnConsentInfoUpdateSuccessListener() {
                @Override
                public void onConsentInfoUpdateSuccess() {
                    if (destroyed || adsRemoved) return;
                    notifyPrivacyOptions();
                    UserMessagingPlatform.loadAndShowConsentFormIfRequired(
                        activity,
                        new ConsentForm.OnConsentFormDismissedListener() {
                            @Override
                            public void onConsentFormDismissed(@Nullable FormError formError) {
                                if (destroyed || adsRemoved) return;
                                if (formError != null) {
                                    Log.w(TAG, "UMP form error: " + formError.getMessage());
                                }
                                notifyPrivacyOptions();
                                if (consentInformation.canRequestAds()) {
                                    initializeMobileAdsAndLoad();
                                }
                            }
                        }
                    );
                }
            },
            new ConsentInformation.OnConsentInfoUpdateFailureListener() {
                @Override
                public void onConsentInfoUpdateFailure(@NonNull FormError formError) {
                    if (destroyed || adsRemoved) return;
                    Log.w(TAG, "UMP update error: " + formError.getMessage());
                    if (consentInformation.canRequestAds()) {
                        initializeMobileAdsAndLoad();
                    }
                }
            }
        );

        // Si ya existe consentimiento válido de una sesión anterior, carga el banner sin esperar red.
        if (consentInformation.canRequestAds()) {
            initializeMobileAdsAndLoad();
        }
    }

    public void setAdsRemoved(boolean removed) {
        this.adsRemoved = removed;
        if (removed) {
            hideAndDestroyBanner();
            if (privacyListener != null) privacyListener.onPrivacyOptionsRequirementChanged(false);
        } else if (!destroyed && adView == null) {
            start();
        }
    }

    public boolean isPrivacyOptionsRequired() {
        return !adsRemoved
            && consentInformation != null
            && consentInformation.getPrivacyOptionsRequirementStatus()
                == ConsentInformation.PrivacyOptionsRequirementStatus.REQUIRED;
    }

    public void showPrivacyOptionsForm() {
        if (destroyed) return;
        UserMessagingPlatform.showPrivacyOptionsForm(activity, new ConsentForm.OnConsentFormDismissedListener() {
            @Override
            public void onConsentFormDismissed(@Nullable FormError formError) {
                if (formError != null) {
                    Log.w(TAG, "Privacy options error: " + formError.getMessage());
                }
            }
        });
    }

    private void notifyPrivacyOptions() {
        if (privacyListener != null) {
            privacyListener.onPrivacyOptionsRequirementChanged(isPrivacyOptionsRequired());
        }
    }

    private void initializeMobileAdsAndLoad() {
        if (destroyed || adsRemoved) return;
        if (sdkInitialized.compareAndSet(false, true)) {
            MobileAds.initialize(activity, new OnInitializationCompleteListener() {
                @Override
                public void onInitializationComplete(@NonNull InitializationStatus status) {
                    if (!destroyed && !adsRemoved) {
                        activity.runOnUiThread(new Runnable() {
                            @Override
                            public void run() {
                                loadBanner();
                            }
                        });
                    }
                }
            });
        } else {
            activity.runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    loadBanner();
                }
            });
        }
    }

    private void loadBanner() {
        if (destroyed || adsRemoved || adView != null) return;
        DisplayMetrics dm = activity.getResources().getDisplayMetrics();
        int widthPx = bannerContainer.getWidth();
        if (widthPx <= 0) widthPx = dm.widthPixels;
        int adWidthDp = Math.max(320, Math.round(widthPx / dm.density));

        AdSize adSize = AdSize.getCurrentOrientationAnchoredAdaptiveBannerAdSize(activity, adWidthDp);
        adView = new AdView(activity);
        adView.setAdUnitId(BuildConfig.ADMOB_BANNER_ID);
        adView.setAdSize(adSize);
        adView.setAdListener(new AdListener() {
            @Override
            public void onAdLoaded() {
                if (!destroyed && !adsRemoved) {
                    bannerContainer.setVisibility(View.VISIBLE);
                }
            }

            @Override
            public void onAdFailedToLoad(@NonNull LoadAdError error) {
                Log.w(TAG, "Banner failed to load: " + error.getMessage());
            }
        });

        bannerContainer.removeAllViews();
        bannerContainer.addView(adView, new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        adView.loadAd(new AdRequest.Builder().build());
    }

    private void hideAndDestroyBanner() {
        if (adView != null) {
            try { adView.destroy(); } catch (Throwable ignored) {}
            adView = null;
        }
        bannerContainer.removeAllViews();
        bannerContainer.setVisibility(View.GONE);
    }

    public void onResume() {
        if (adView != null && !adsRemoved) adView.resume();
    }

    public void onPause() {
        if (adView != null) adView.pause();
    }

    public void destroy() {
        destroyed = true;
        hideAndDestroyBanner();
    }
}
