package org.xaw.pixelcity;

import android.Manifest;
import android.app.Activity;
import android.app.WallpaperManager;
import android.content.ComponentName;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.Typeface;
import android.os.Bundle;
import android.text.Editable;
import android.text.InputType;
import android.text.TextWatcher;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.AdapterView;
import android.widget.ArrayAdapter;
import android.widget.Button;
import android.widget.CompoundButton;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.Spinner;
import android.widget.Switch;
import android.widget.TextView;
import android.widget.Toast;
import java.util.Random;

public class SettingsActivity extends Activity {
    private static final int REQ_LOCATION = 101;

    private static final String[] SCENE_IDS = { "city", "beach", "mountain", "village", "farm", "cyber" };
    private static final String[] SCENE_LABELS = {
        "Ciudad junto al agua", "Playa", "Montaña con cabaña",
        "Pueblo nevado", "Campo con granja y molino", "Calle ciberpunk"
    };

    private static final String[] ROTATE_IDS = { "off", "15min", "hour", "day", "season" };
    private static final String[] ROTATE_LABELS = {
        "No, siempre el elegido", "Cada 15 minutos", "Cada hora", "Cada día", "Según la estación del año"
    };

    private static final String[] LOCK_ROTATE_IDS = { "off", "unlock", "15min", "hour", "day", "season" };
    private static final String[] LOCK_ROTATE_LABELS = {
        "No, siempre el elegido", "Cada vez que se bloquea / desbloquea",
        "Cada 15 minutos", "Cada hora", "Cada día", "Según la estación del año"
    };

    private static final int[] LINE_VALS = { 216, 270, 360, 540 };
    private static final String[] LINE_LABELS = {
        "Baja · pixeles grandes (216)", "Normal (270)", "Alta (360)", "Muy alta · pixeles finos (540)"
    };

    private static final int[] FPS_VALS = { 12, 8, 6 };
    private static final String[] FPS_LABELS = {
        "Normal (12 fps)", "Ahorro (8 fps)", "Mínima (6 fps)"
    };

    private SharedPreferences prefs;
    private TextView weatherStatus;
    private Button testBtn;
    private EditText locInput;
    private Spinner sceneSpinner;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        prefs = Prefs.get(this);

        ScrollView scroll = new ScrollView(this);
        scroll.setFitsSystemWindows(true);
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        int pad = dp(18);
        root.setPadding(pad, pad, pad, dp(36));
        scroll.addView(root, new ViewGroup.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));

        // Encabezado + botón para poner el fondo directamente.
        TextView title = new TextView(this);
        title.setText("Pixel City");
        title.setTextSize(24);
        title.setTypeface(Typeface.DEFAULT_BOLD);
        root.addView(title);

        TextView subtitle = new TextView(this);
        subtitle.setText("Fondo animado en pixel art. En móvil se desplaza en panorámica al deslizar entre pantallas.");
        subtitle.setAlpha(0.75f);
        subtitle.setPadding(0, dp(4), 0, dp(14));
        root.addView(subtitle);

        Button applyBtn = new Button(this);
        applyBtn.setText("Poner como fondo de pantalla");
        applyBtn.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                openLiveWallpaperPicker();
            }
        });
        root.addView(applyBtn, matchWrap(0, 0, 0, dp(16)));

        // ----- Pantalla principal -----
        addSection(root, "Pantalla principal");

        sceneSpinner = addSpinner(root, "Escenario", SCENE_LABELS,
            indexOf(SCENE_IDS, prefs.getString(Prefs.KEY_SCENE, "city")),
            new OnPick() {
                @Override public void pick(int i) { prefs.edit().putString(Prefs.KEY_SCENE, SCENE_IDS[i]).apply(); }
            });
        sceneSpinner.setEnabled("off".equals(prefs.getString(Prefs.KEY_ROTATE, "off")));

        addSpinner(root, "Cambiar de escenario", ROTATE_LABELS,
            indexOf(ROTATE_IDS, prefs.getString(Prefs.KEY_ROTATE, "off")),
            new OnPick() {
                @Override
                public void pick(int i) {
                    prefs.edit().putString(Prefs.KEY_ROTATE, ROTATE_IDS[i]).apply();
                    sceneSpinner.setEnabled(i == 0);
                }
            });

        addBoolPref(root, "Modo estático (sin animación)", Prefs.KEY_STATIC_MODE, false);

        // ----- Pantalla de bloqueo -----
        addSection(root, "Pantalla de bloqueo");

        final boolean initialLockCustom = prefs.getBoolean(Prefs.KEY_LOCK_CUSTOM, false);
        final String initialLockRotate = prefs.getString(Prefs.KEY_LOCK_ROTATE, "off");

        final Spinner[] lockSceneRef = new Spinner[1];
        final Spinner[] lockRotateRef = new Spinner[1];
        final Switch[] lockStaticRef = new Switch[1];

        addSwitch(root, "Usar ajuste independiente en bloqueo", initialLockCustom,
            new CompoundButton.OnCheckedChangeListener() {
                @Override
                public void onCheckedChanged(CompoundButton buttonView, boolean checked) {
                    prefs.edit().putBoolean(Prefs.KEY_LOCK_CUSTOM, checked).apply();
                    boolean lockRotOff = "off".equals(prefs.getString(Prefs.KEY_LOCK_ROTATE, "off"));
                    if (lockSceneRef[0] != null) lockSceneRef[0].setEnabled(checked && lockRotOff);
                    if (lockRotateRef[0] != null) lockRotateRef[0].setEnabled(checked);
                    if (lockStaticRef[0] != null) lockStaticRef[0].setEnabled(checked);
                }
            });

        lockSceneRef[0] = addSpinner(root, "Escenario en bloqueo", SCENE_LABELS,
            indexOf(SCENE_IDS, prefs.getString(Prefs.KEY_LOCK_SCENE, "mountain")),
            new OnPick() {
                @Override public void pick(int i) { prefs.edit().putString(Prefs.KEY_LOCK_SCENE, SCENE_IDS[i]).apply(); }
            });
        lockSceneRef[0].setEnabled(initialLockCustom && "off".equals(initialLockRotate));

        lockRotateRef[0] = addSpinner(root, "Cambiar de escenario en bloqueo", LOCK_ROTATE_LABELS,
            indexOf(LOCK_ROTATE_IDS, initialLockRotate),
            new OnPick() {
                @Override
                public void pick(int i) {
                    prefs.edit().putString(Prefs.KEY_LOCK_ROTATE, LOCK_ROTATE_IDS[i]).apply();
                    boolean custom = prefs.getBoolean(Prefs.KEY_LOCK_CUSTOM, false);
                    lockSceneRef[0].setEnabled(custom && i == 0);
                }
            });
        lockRotateRef[0].setEnabled(initialLockCustom);

        lockStaticRef[0] = addBoolPref(root, "Estático en bloqueo (sin animación)", Prefs.KEY_LOCK_STATIC, true);
        lockStaticRef[0].setEnabled(initialLockCustom);

        // ----- General -----
        addSection(root, "Escena y definición");

        // Ciudad n.º
        addLabel(root, "Ciudad n.º (0 = la original)");
        LinearLayout cityRow = new LinearLayout(this);
        cityRow.setOrientation(LinearLayout.HORIZONTAL);
        cityRow.setGravity(Gravity.CENTER_VERTICAL);
        final EditText cityEdit = new EditText(this);
        cityEdit.setInputType(InputType.TYPE_CLASS_NUMBER);
        cityEdit.setText(String.valueOf(prefs.getInt(Prefs.KEY_CITY, 0)));
        cityEdit.addTextChangedListener(new SimpleWatcher() {
            @Override
            public void afterTextChanged(Editable s) {
                int v = 0;
                try { v = Math.max(0, Math.min(99999, Integer.parseInt(s.toString().trim()))); } catch (Exception ignored) {}
                prefs.edit().putInt(Prefs.KEY_CITY, v).apply();
            }
        });
        LinearLayout.LayoutParams cw = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        cityRow.addView(cityEdit, cw);

        Button shuffleBtn = new Button(this);
        shuffleBtn.setText("Otra");
        shuffleBtn.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                int r = 1 + new Random().nextInt(99999);
                cityEdit.setText(String.valueOf(r));
            }
        });
        cityRow.addView(shuffleBtn);

        Button origBtn = new Button(this);
        origBtn.setText("0");
        origBtn.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                cityEdit.setText("0");
            }
        });
        cityRow.addView(origBtn);
        root.addView(cityRow, matchWrap(0, 0, 0, dp(10)));

        addSpinner(root, "Definición", LINE_LABELS,
            indexOfInt(LINE_VALS, prefs.getInt(Prefs.KEY_LINES, 270)),
            new OnPick() {
                @Override public void pick(int i) { prefs.edit().putInt(Prefs.KEY_LINES, LINE_VALS[i]).apply(); }
            });

        // ----- Clima real -----
        addSection(root, "Clima");

        final boolean initialReal = prefs.getBoolean(Prefs.KEY_REAL_WEATHER, false);
        addSwitch(root, "Adaptar al clima real de tu ubicación", initialReal,
            new CompoundButton.OnCheckedChangeListener() {
                @Override
                public void onCheckedChanged(CompoundButton buttonView, boolean checked) {
                    prefs.edit().putBoolean(Prefs.KEY_REAL_WEATHER, checked).apply();
                    locInput.setEnabled(checked);
                    testBtn.setEnabled(checked);
                    if (checked && Prefs.getLocation(SettingsActivity.this).isEmpty()) {
                        maybeAskLocationPermission();
                    }
                }
            });

        addLabel(root, "Ubicación (vacío = automática, o escribe una ciudad o lat, lon)");
        LinearLayout locRow = new LinearLayout(this);
        locRow.setOrientation(LinearLayout.HORIZONTAL);
        locRow.setGravity(Gravity.CENTER_VERTICAL);
        locInput = new EditText(this);
        locInput.setSingleLine(true);
        locInput.setHint("Automática (ej. Madrid)");
        locInput.setText(prefs.getString(Prefs.KEY_LOCATION, ""));
        locInput.setEnabled(initialReal);
        locInput.addTextChangedListener(new SimpleWatcher() {
            @Override
            public void afterTextChanged(Editable s) {
                prefs.edit().putString(Prefs.KEY_LOCATION, s.toString().trim()).apply();
            }
        });
        locRow.addView(locInput, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

        testBtn = new Button(this);
        testBtn.setText("Probar");
        testBtn.setEnabled(initialReal);
        testBtn.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                runWeatherTest();
            }
        });
        locRow.addView(testBtn);
        root.addView(locRow, matchWrap(0, 0, 0, dp(4)));

        weatherStatus = new TextView(this);
        weatherStatus.setAlpha(0.75f);
        weatherStatus.setPadding(0, 0, 0, dp(10));
        weatherStatus.setVisibility(View.GONE);
        root.addView(weatherStatus);

        // ----- Qué se muestra -----
        addSection(root, "Qué se muestra");

        addBoolPref(root, "Relojes voladores (dirigible, avionetas…)", Prefs.KEY_FLYERS, true);
        addBoolPref(root, "Jets a la hora en punto", Prefs.KEY_JETS, true);
        addBoolPref(root, "Curiosidades (ovni, aurora, gato…)", Prefs.KEY_ODDITIES, true);
        addBoolPref(root, "Adornos de Halloween y Día de Muertos", Prefs.KEY_SEASONS, true);
        addBoolPref(root, "Reloj en formato de 12 horas", Prefs.KEY_CLOCK12, false);
        addBoolPref(root, "Sin destellos (sin relámpagos ni flash)", Prefs.KEY_NO_FLASH, false);

        // ----- Rendimiento e interacción -----
        addSection(root, "Rendimiento e interacción");

        addSpinner(root, "Animación", FPS_LABELS,
            indexOfInt(FPS_VALS, prefs.getInt(Prefs.KEY_FPS, 12)),
            new OnPick() {
                @Override public void pick(int i) { prefs.edit().putInt(Prefs.KEY_FPS, FPS_VALS[i]).apply(); }
            });
        addBoolPref(root, "Reaccionar al toque (fuegos, agua, gato…)", Prefs.KEY_TOUCH, true);

        setContentView(scroll);
    }

    private void openLiveWallpaperPicker() {
        try {
            Intent intent = new Intent(WallpaperManager.ACTION_CHANGE_LIVE_WALLPAPER);
            intent.putExtra(
                WallpaperManager.EXTRA_LIVE_WALLPAPER_COMPONENT,
                new ComponentName(this, PixelCityWallpaperService.class)
            );
            startActivity(intent);
        } catch (Exception e) {
            try {
                startActivity(new Intent(WallpaperManager.ACTION_LIVE_WALLPAPER_CHOOSER));
            } catch (Exception e2) {
                Toast.makeText(this, "Abre Ajustes del teléfono → Fondo de pantalla → Fondos animados → Pixel City", Toast.LENGTH_LONG).show();
            }
        }
    }

    private void maybeAskLocationPermission() {
        if (checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[] { Manifest.permission.ACCESS_COARSE_LOCATION }, REQ_LOCATION);
        }
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == REQ_LOCATION && grantResults.length > 0 && grantResults[0] != PackageManager.PERMISSION_GRANTED) {
            Toast.makeText(this, "Sin permiso de ubicación se usará ubicación aproximada por IP.", Toast.LENGTH_SHORT).show();
        }
    }

    private void runWeatherTest() {
        testBtn.setEnabled(false);
        weatherStatus.setVisibility(View.VISIBLE);
        weatherStatus.setText("Consultando…");
        String q = locInput.getText().toString().trim();
        WeatherClient.fetchAsync(this, q, new WeatherClient.Callback() {
            @Override
            public void onSuccess(WeatherClient.Result r) {
                testBtn.setEnabled(prefs.getBoolean(Prefs.KEY_REAL_WEATHER, false));
                String t = Double.isNaN(r.temp) ? "" : (" (" + Math.round(r.temp) + " °C)");
                weatherStatus.setText(r.place + " · " + r.description + t);
            }

            @Override
            public void onError(String msg) {
                testBtn.setEnabled(prefs.getBoolean(Prefs.KEY_REAL_WEATHER, false));
                weatherStatus.setText(msg);
            }
        });
    }

    private interface OnPick { void pick(int index); }

    private void addSection(LinearLayout parent, String text) {
        TextView tv = new TextView(this);
        tv.setText(text);
        tv.setTextSize(16);
        tv.setTypeface(Typeface.DEFAULT_BOLD);
        tv.setPadding(0, dp(14), 0, dp(6));
        parent.addView(tv);
    }

    private void addLabel(LinearLayout parent, String text) {
        TextView tv = new TextView(this);
        tv.setText(text);
        tv.setAlpha(0.8f);
        tv.setPadding(0, dp(4), 0, dp(2));
        parent.addView(tv);
    }

    private Spinner addSpinner(LinearLayout parent, String label, String[] items, int current, final OnPick onPick) {
        addLabel(parent, label);
        Spinner sp = new Spinner(this);
        ArrayAdapter<String> ad = new ArrayAdapter<String>(this, android.R.layout.simple_spinner_item, items);
        ad.setDropDownViewResource(android.R.layout.simple_spinner_dropdown_item);
        sp.setAdapter(ad);
        sp.setSelection(current);
        final boolean[] first = { true };
        sp.setOnItemSelectedListener(new AdapterView.OnItemSelectedListener() {
            @Override
            public void onItemSelected(AdapterView<?> p, View v, int pos, long id) {
                if (first[0]) { first[0] = false; return; }
                onPick.pick(pos);
            }
            @Override public void onNothingSelected(AdapterView<?> p) {}
        });
        parent.addView(sp, matchWrap(0, 0, 0, dp(8)));
        return sp;
    }

    private Switch addSwitch(LinearLayout parent, String label, boolean checked, CompoundButton.OnCheckedChangeListener listener) {
        Switch sw = new Switch(this);
        sw.setText(label);
        sw.setChecked(checked);
        sw.setPadding(0, dp(6), 0, dp(6));
        sw.setOnCheckedChangeListener(listener);
        parent.addView(sw, matchWrap(0, 0, 0, dp(4)));
        return sw;
    }

    private Switch addBoolPref(LinearLayout parent, String label, final String key, boolean def) {
        return addSwitch(parent, label, prefs.getBoolean(key, def), new CompoundButton.OnCheckedChangeListener() {
            @Override
            public void onCheckedChanged(CompoundButton buttonView, boolean isChecked) {
                prefs.edit().putBoolean(key, isChecked).apply();
            }
        });
    }

    private LinearLayout.LayoutParams matchWrap(int l, int t, int r, int b) {
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.setMargins(l, t, r, b);
        return lp;
    }

    private int dp(int v) {
        return Math.round(v * getResources().getDisplayMetrics().density);
    }

    private int indexOf(String[] arr, String val) {
        for (int i = 0; i < arr.length; i++) if (arr[i].equals(val)) return i;
        return 0;
    }

    private int indexOfInt(int[] arr, int val) {
        for (int i = 0; i < arr.length; i++) if (arr[i] == val) return i;
        return 0;
    }

    private abstract static class SimpleWatcher implements TextWatcher {
        @Override public void beforeTextChanged(CharSequence s, int start, int count, int after) {}
        @Override public void onTextChanged(CharSequence s, int start, int before, int count) {}
    }
}
