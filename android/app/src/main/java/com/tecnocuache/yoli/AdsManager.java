package com.tecnocuache.yoli;

import android.app.Activity;
import android.util.DisplayMetrics;
import android.util.Log;
import android.view.View;
import android.view.ViewGroup;
import android.widget.FrameLayout;
import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import com.google.android.gms.ads.AdError;
import com.google.android.gms.ads.AdListener;
import com.google.android.gms.ads.AdRequest;
import com.google.android.gms.ads.AdSize;
import com.google.android.gms.ads.AdView;
import com.google.android.gms.ads.FullScreenContentCallback;
import com.google.android.gms.ads.LoadAdError;
import com.google.android.gms.ads.MobileAds;
import com.google.android.gms.ads.OnUserEarnedRewardListener;
import com.google.android.gms.ads.initialization.InitializationStatus;
import com.google.android.gms.ads.initialization.OnInitializationCompleteListener;
import com.google.android.gms.ads.rewarded.RewardItem;
import com.google.android.gms.ads.rewarded.RewardedAd;
import com.google.android.gms.ads.rewarded.RewardedAdLoadCallback;
import com.google.android.gms.ads.rewarded.ServerSideVerificationOptions;
import com.google.android.ump.ConsentForm;
import com.google.android.ump.ConsentInformation;
import com.google.android.ump.ConsentRequestParameters;
import com.google.android.ump.FormError;
import com.google.android.ump.UserMessagingPlatform;
import java.util.concurrent.atomic.AtomicBoolean;

// Gestiona consentimiento UMP, banner adaptable y anuncios recompensados opcionales
// exclusivamente dentro de SettingsActivity.
// Nunca se muestran anuncios sobre el WallpaperService ni la pantalla de bloqueo.
public final class AdsManager {
    private static final String TAG = "YoliAds";

    public interface PrivacyOptionsListener {
        void onPrivacyOptionsRequirementChanged(boolean required);
    }

    public interface RewardCallback {
        void onRewardEarned();
        void onRewardUnavailable(String message);
        // Se cerró el anuncio (con o sin recompensa). Opcional.
        default void onAdClosed() { }
    }

    private final Activity activity;
    private final FrameLayout bannerContainer;
    private final PrivacyOptionsListener privacyListener;
    private final AtomicBoolean sdkInitialized = new AtomicBoolean(false);
    private ConsentInformation consentInformation;
    private AdView adView;
    private RewardedAd rewardedAd;
    private boolean loadingRewarded = false;
    private boolean adsRemoved;
    private boolean destroyed = false;

    public AdsManager(Activity activity, FrameLayout bannerContainer, @Nullable PrivacyOptionsListener privacyListener) {
        this.activity = activity;
        this.bannerContainer = bannerContainer;
        this.privacyListener = privacyListener;
        this.adsRemoved = EntitlementManager.isAdsRemoved(activity);
    }

    public void start() {
        if (destroyed) return;
        if (adsRemoved) {
            hideAndDestroyBanner();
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
                    if (destroyed) return;
                    notifyPrivacyOptions();
                    if (adsRemoved) {
                        if (consentInformation.canRequestAds()) ensureSdkInitialized(false);
                        return;
                    }
                    UserMessagingPlatform.loadAndShowConsentFormIfRequired(
                        activity,
                        new ConsentForm.OnConsentFormDismissedListener() {
                            @Override
                            public void onConsentFormDismissed(@Nullable FormError formError) {
                                if (destroyed) return;
                                if (formError != null) {
                                    Log.w(TAG, "UMP form error: " + formError.getMessage());
                                }
                                notifyPrivacyOptions();
                                if (consentInformation.canRequestAds()) {
                                    ensureSdkInitialized(!adsRemoved);
                                }
                            }
                        }
                    );
                }
            },
            new ConsentInformation.OnConsentInfoUpdateFailureListener() {
                @Override
                public void onConsentInfoUpdateFailure(@NonNull FormError formError) {
                    if (destroyed) return;
                    Log.w(TAG, "UMP update error: " + formError.getMessage());
                    if (consentInformation.canRequestAds()) {
                        ensureSdkInitialized(!adsRemoved);
                    }
                }
            }
        );

        if (consentInformation.canRequestAds()) {
            ensureSdkInitialized(!adsRemoved);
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

    public boolean isRewardedReady() {
        return rewardedAd != null;
    }

    // Muestra un anuncio recompensado solo cuando el usuario elige explícitamente desbloquear 24 h gratis.
    public void showRewardedAd(final RewardCallback callback) {
        showRewardedAd(callback, true);
    }

    // givesCoin = false para anuncios que no dan monedas (el cofre del regalo diario): así no
    // llevan el usuario de la cuenta y la API no acredita nada por ellos cuando esté en modo SSV.
    public void showRewardedAd(final RewardCallback callback, final boolean givesCoin) {
        if (destroyed) return;
        if (rewardedAd != null) {
            presentRewarded(rewardedAd, callback, givesCoin);
            rewardedAd = null;
            preloadRewarded();
            return;
        }
        // Si aún no estaba precargado, inicializa SDK y carga uno al momento.
        Runnable loadAndShow = new Runnable() {
            @Override
            public void run() {
                RewardedAd.load(
                    activity,
                    BuildConfig.ADMOB_REWARDED_ID,
                    new AdRequest.Builder().build(),
                    new RewardedAdLoadCallback() {
                        @Override
                        public void onAdLoaded(@NonNull RewardedAd ad) {
                            if (destroyed) return;
                            presentRewarded(ad, callback, givesCoin);
                            preloadRewarded();
                        }

                        @Override
                        public void onAdFailedToLoad(@NonNull LoadAdError error) {
                            Log.w(TAG, "Rewarded failed to load: " + error.getMessage());
                            if (!destroyed && callback != null) {
                                callback.onRewardUnavailable(activity.getString(R.string.reward_ad_unavailable));
                            }
                        }
                    }
                );
            }
        };

        if (sdkInitialized.compareAndSet(false, true)) {
            MobileAds.initialize(activity, new OnInitializationCompleteListener() {
                @Override
                public void onInitializationComplete(@NonNull InitializationStatus status) {
                    if (!destroyed) activity.runOnUiThread(loadAndShow);
                }
            });
        } else {
            activity.runOnUiThread(loadAndShow);
        }
    }

    private void presentRewarded(RewardedAd ad, @Nullable final RewardCallback callback, boolean givesCoin) {
        final AtomicBoolean earned = new AtomicBoolean(false);
        // Con cuenta de Yoli, AdMob le avisa a la API (SSV) que el anuncio se vio completo.
        String ssvUser = givesCoin ? YoliAccount.getSsvUserId(activity) : "";
        if (!ssvUser.isEmpty()) {
            ad.setServerSideVerificationOptions(
                new ServerSideVerificationOptions.Builder().setUserId(ssvUser).build());
        }
        ad.setFullScreenContentCallback(new FullScreenContentCallback() {
            @Override
            public void onAdDismissedFullScreenContent() {
                if (!destroyed && callback != null) callback.onAdClosed();
            }

            @Override
            public void onAdFailedToShowFullScreenContent(@NonNull AdError adError) {
                Log.w(TAG, "Rewarded failed to show: " + adError.getMessage());
                if (!destroyed && callback != null && !earned.get()) {
                    callback.onRewardUnavailable(activity.getString(R.string.reward_ad_unavailable));
                }
            }
        });
        ad.show(activity, new OnUserEarnedRewardListener() {
            @Override
            public void onUserEarnedReward(@NonNull RewardItem rewardItem) {
                if (earned.compareAndSet(false, true) && !destroyed && callback != null) {
                    callback.onRewardEarned();
                }
            }
        });
    }

    public void preloadRewarded() {
        if (destroyed || loadingRewarded || rewardedAd != null) return;
        if (EntitlementManager.isPro(activity, null)) return;
        loadingRewarded = true;
        RewardedAd.load(
            activity,
            BuildConfig.ADMOB_REWARDED_ID,
            new AdRequest.Builder().build(),
            new RewardedAdLoadCallback() {
                @Override
                public void onAdLoaded(@NonNull RewardedAd ad) {
                    loadingRewarded = false;
                    if (!destroyed) rewardedAd = ad;
                }

                @Override
                public void onAdFailedToLoad(@NonNull LoadAdError error) {
                    loadingRewarded = false;
                    Log.w(TAG, "Rewarded preload failed: " + error.getMessage());
                }
            }
        );
    }

    private void notifyPrivacyOptions() {
        if (privacyListener != null) {
            privacyListener.onPrivacyOptionsRequirementChanged(isPrivacyOptionsRequired());
        }
    }

    private void ensureSdkInitialized(final boolean loadBannerToo) {
        if (destroyed) return;
        Runnable afterInit = new Runnable() {
            @Override
            public void run() {
                if (destroyed) return;
                if (loadBannerToo && !adsRemoved) loadBanner();
                preloadRewarded();
            }
        };
        if (sdkInitialized.compareAndSet(false, true)) {
            MobileAds.initialize(activity, new OnInitializationCompleteListener() {
                @Override
                public void onInitializationComplete(@NonNull InitializationStatus status) {
                    if (!destroyed) activity.runOnUiThread(afterInit);
                }
            });
        } else {
            activity.runOnUiThread(afterInit);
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
        rewardedAd = null;
        hideAndDestroyBanner();
    }
}
