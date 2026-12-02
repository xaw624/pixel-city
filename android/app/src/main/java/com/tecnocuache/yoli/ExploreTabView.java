package com.tecnocuache.yoli;

import android.app.Activity;
import android.content.Context;
import android.graphics.Matrix;
import android.graphics.Outline;
import android.graphics.Typeface;
import android.graphics.drawable.BitmapDrawable;
import android.graphics.drawable.Drawable;
import android.graphics.drawable.GradientDrawable;
import android.text.Editable;
import android.text.TextWatcher;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.ViewOutlineProvider;
import android.view.inputmethod.EditorInfo;
import android.view.inputmethod.InputMethodManager;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.HorizontalScrollView;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;
import java.text.Normalizer;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Calendar;
import java.util.Collections;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

// Pestaña "Explorar" de SettingsActivity: buscador de fondos con cuadrícula de todas las escenas
// de todas las colecciones, búsqueda por texto, filtros de estado (gratis, premium, nuevos,
// descargados) y filtros por tema. Las etiquetas salen de "tags" en catalog.json y, mientras el
// catálogo no las tenga, de la tabla integrada BUILTIN_*.
public final class ExploreTabView {
    private static final int COL_CARD = 0xFF171E3A;
    private static final int COL_CARD_ALT = 0xFF1E2749;
    private static final int COL_BORDER = 0xFF2A3561;
    private static final int COL_ACCENT = 0xFF5D95D6;
    private static final int COL_GOLD = 0xFFFFD97A;
    private static final int COL_GREEN = 0xFF7FE0A8;
    private static final int COL_TEXT = 0xFFF4F6FC;
    private static final int COL_MUTED = 0xFF9AA5C9;
    private static final int COL_DIM = 0xFF6E799E;
    private static final int COL_INK = 0xFF0A1024;
    static final int COL_HEART = 0xFFFF6F91;

    // Alto de cada tarjeta respecto a su ancho (vertical, como un fondo de teléfono recortado).
    private static final float CARD_RATIO = 1.3f;

    public interface Host {
        CatalogModels.CatalogData getCatalog();
        // Clave "colección:escena" del fondo activo de Inicio, o "" si rota.
        String getActiveHomeSceneKey();
        void onExploreScenePicked(CatalogModels.CollectionInfo col, CatalogModels.SceneInfo scene);
        // Botón del estado vacío de Favoritos.
        void onRequestExplore();
        // "Ver todo" de la fila de favoritos.
        void onRequestFavorites();
    }

    // ---------- Filtros ----------

    private static final String F_ALL = "all";
    private static final String F_FREE = "free";
    private static final String F_PREMIUM = "premium";
    private static final String F_NEW = "new";
    private static final String F_INSTALLED = "installed";
    private static final String[] STATUS_IDS = { F_ALL, F_FREE, F_PREMIUM, F_NEW, F_INSTALLED };
    private static final int[] STATUS_LABELS = {
        R.string.explore_filter_all, R.string.explore_filter_free, R.string.explore_filter_premium,
        R.string.explore_filter_new, R.string.explore_filter_installed
    };

    // Temas que tienen chip. El orden es el de la fila.
    private static final String[] THEME_IDS = {
        "city", "nature", "night", "space", "fantasy", "prehistoric", "winter", "lofi", "mexico"
    };
    private static final int[] THEME_LABELS = {
        R.string.theme_city, R.string.theme_nature, R.string.theme_night, R.string.theme_space,
        R.string.theme_fantasy, R.string.theme_prehistoric, R.string.theme_winter, R.string.theme_lofi,
        R.string.theme_mexico
    };

    // Palabras extra con las que se encuentra cada etiqueta (español e inglés, sin acentos).
    private static final Map<String, String> TAG_WORDS = new HashMap<String, String>();
    // Etiquetas integradas por colección y por escena ("colección:escena").
    private static final Map<String, List<String>> BUILTIN_COL = new HashMap<String, List<String>>();
    private static final Map<String, List<String>> BUILTIN_SCENE = new HashMap<String, List<String>>();

    static {
        TAG_WORDS.put("city", "ciudad city urbano urban calle street edificios buildings");
        TAG_WORDS.put("nature", "naturaleza nature paisaje landscape bosque forest campo montana mountain");
        TAG_WORDS.put("night", "noche night nocturno oscuro dark luna moon estrellas stars");
        TAG_WORDS.put("space", "espacio space cosmos planeta planet galaxia galaxy estrellas stars astronauta");
        TAG_WORDS.put("fantasy", "fantasia fantasy dragon dragones dragons magia magic castillo castle");
        TAG_WORDS.put("prehistoric", "prehistoria prehistoric dinosaurio dinosaurios dinosaur dino mamut mammoth");
        TAG_WORDS.put("winter", "invierno winter nieve snow hielo ice navidad christmas frio cold");
        TAG_WORDS.put("lofi", "lofi lo-fi chill relax lluvia rain musica music");
        TAG_WORDS.put("mexico", "mexico mexicano mexican");
        TAG_WORDS.put("beach", "playa beach mar sea oceano ocean");
        TAG_WORDS.put("zen", "zen calma calm japon japan paz peace");
        TAG_WORDS.put("pixel", "pixel retro 8bit 8-bit pixelart");

        BUILTIN_COL.put("pixel_city", Arrays.asList("pixel"));
        BUILTIN_COL.put("cosmos_vivo", Arrays.asList("space", "night"));
        BUILTIN_COL.put("era_glacial", Arrays.asList("prehistoric", "winter", "nature"));
        BUILTIN_COL.put("horizontes_zen", Arrays.asList("zen", "nature"));
        BUILTIN_COL.put("isla_prehistorica", Arrays.asList("prehistoric", "nature"));
        BUILTIN_COL.put("lofi_nocturno", Arrays.asList("lofi", "night", "city"));
        BUILTIN_COL.put("mexico_magico", Arrays.asList("mexico"));
        BUILTIN_COL.put("reino_dragones", Arrays.asList("fantasy"));

        BUILTIN_SCENE.put("pixel_city:city", Arrays.asList("city"));
        BUILTIN_SCENE.put("pixel_city:beach", Arrays.asList("beach", "nature"));
        BUILTIN_SCENE.put("pixel_city:mountain", Arrays.asList("nature"));
        BUILTIN_SCENE.put("pixel_city:village", Arrays.asList("winter"));
        BUILTIN_SCENE.put("pixel_city:farm", Arrays.asList("nature"));
        BUILTIN_SCENE.put("pixel_city:cyber", Arrays.asList("city", "night"));
        BUILTIN_SCENE.put("mexico_magico:volcanes", Arrays.asList("nature"));
        BUILTIN_SCENE.put("mexico_magico:callejon", Arrays.asList("city"));
        BUILTIN_SCENE.put("mexico_magico:cenote", Arrays.asList("nature", "night"));
        BUILTIN_SCENE.put("horizontes_zen:valle", Arrays.asList("night"));
        BUILTIN_SCENE.put("horizontes_zen:dunas", Arrays.asList("night"));
        BUILTIN_SCENE.put("era_glacial:aurora_glaciar", Arrays.asList("night"));
        BUILTIN_SCENE.put("era_glacial:fogata_cueva", Arrays.asList("night"));
        BUILTIN_SCENE.put("reino_dragones:bosque_encantado", Arrays.asList("nature"));
        BUILTIN_SCENE.put("lofi_nocturno:faro_bruma", Arrays.asList("beach"));
    }

    // Una escena con todo lo necesario para filtrarla sin recalcular.
    private static final class Entry {
        final CatalogModels.CollectionInfo col;
        final CatalogModels.SceneInfo scene;
        final Set<String> tags;
        final String haystack;   // texto normalizado donde se busca

        Entry(CatalogModels.CollectionInfo col, CatalogModels.SceneInfo scene, Set<String> tags, String haystack) {
            this.col = col;
            this.scene = scene;
            this.tags = tags;
            this.haystack = haystack;
        }
    }

    private final Activity act;
    private final Host host;
    // true = página Favoritos: sin buscador ni chips, solo los ♥ en orden.
    private final boolean favoritesMode;
    public final LinearLayout root;

    private final EditText searchInput;
    private final TextView clearBtn;
    private final LinearLayout statusRow;
    private final LinearLayout themeRow;
    private final HorizontalScrollView themeScroll;
    private final TextView countLabel;
    private final LinearLayout sections;
    private final LinearLayout grid;
    private final LinearLayout emptyBox;
    private final TextView emptyText;
    private final TextView emptyBtn;

    private final List<Entry> entries = new ArrayList<Entry>();
    private String statusFilter = F_ALL;
    private String themeFilter = null;
    private String query = "";

    public ExploreTabView(Activity activity, Host host) {
        this(activity, host, false);
    }

    public ExploreTabView(Activity activity, Host host, boolean favoritesMode) {
        this.act = activity;
        this.host = host;
        this.favoritesMode = favoritesMode;

        root = new LinearLayout(act);
        root.setOrientation(LinearLayout.VERTICAL);

        // 1. Buscador.
        FrameLayout searchBox = new FrameLayout(act);
        searchBox.setBackground(roundedRect(COL_CARD, dp(99), dp(1), COL_BORDER));

        searchInput = new EditText(act);
        searchInput.setHint(R.string.explore_search_hint);
        searchInput.setTextColor(COL_TEXT);
        searchInput.setHintTextColor(COL_DIM);
        searchInput.setTextSize(15);
        searchInput.setSingleLine(true);
        searchInput.setBackground(null);
        searchInput.setImeOptions(EditorInfo.IME_ACTION_SEARCH);
        searchInput.setPadding(dp(44), dp(13), dp(44), dp(13));
        searchBox.addView(searchInput, new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));

        TextView lens = new TextView(act);
        lens.setText("🔍");
        lens.setTextSize(15);
        lens.setTextColor(COL_MUTED);
        FrameLayout.LayoutParams lp = new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.START | Gravity.CENTER_VERTICAL);
        lp.setMargins(dp(16), 0, 0, 0);
        searchBox.addView(lens, lp);

        clearBtn = new TextView(act);
        clearBtn.setText("✕");
        clearBtn.setTextSize(15);
        clearBtn.setTextColor(COL_MUTED);
        clearBtn.setGravity(Gravity.CENTER);
        clearBtn.setContentDescription(act.getString(R.string.explore_clear_search));
        clearBtn.setVisibility(View.GONE);
        clearBtn.setClickable(true);
        clearBtn.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                searchInput.setText("");
            }
        });
        searchBox.addView(clearBtn, new FrameLayout.LayoutParams(dp(44), dp(44), Gravity.END | Gravity.CENTER_VERTICAL));

        searchInput.addTextChangedListener(new TextWatcher() {
            @Override public void beforeTextChanged(CharSequence s, int a, int b, int c) {}
            @Override public void onTextChanged(CharSequence s, int a, int b, int c) {}
            @Override
            public void afterTextChanged(Editable s) {
                query = s.toString();
                clearBtn.setVisibility(query.trim().isEmpty() ? View.GONE : View.VISIBLE);
                renderGrid();
            }
        });
        searchInput.setOnEditorActionListener(new TextView.OnEditorActionListener() {
            @Override
            public boolean onEditorAction(TextView v, int actionId, KeyEvent event) {
                if (actionId == EditorInfo.IME_ACTION_SEARCH) {
                    hideKeyboard();
                    return true;
                }
                return false;
            }
        });
        root.addView(searchBox, matchWrap(0, 0, 0, dp(12)));

        // 2. Chips de estado y de tema (dos filas desplazables).
        HorizontalScrollView statusScroll = new HorizontalScrollView(act);
        statusScroll.setHorizontalScrollBarEnabled(false);
        statusRow = new LinearLayout(act);
        statusRow.setOrientation(LinearLayout.HORIZONTAL);
        statusScroll.addView(statusRow);
        root.addView(statusScroll, matchWrap(0, 0, 0, dp(8)));

        themeScroll = new HorizontalScrollView(act);
        themeScroll.setHorizontalScrollBarEnabled(false);
        themeRow = new LinearLayout(act);
        themeRow.setOrientation(LinearLayout.HORIZONTAL);
        themeScroll.addView(themeRow);
        root.addView(themeScroll, matchWrap(0, 0, 0, dp(12)));
        if (favoritesMode) {
            searchBox.setVisibility(View.GONE);
            statusScroll.setVisibility(View.GONE);
        }

        // 3. Conteo de resultados.
        // 3. Secciones (solo sin búsqueda ni filtros): destacado y filas horizontales.
        sections = new LinearLayout(act);
        sections.setOrientation(LinearLayout.VERTICAL);
        root.addView(sections, matchWrap(0, 0, 0, 0));

        countLabel = new TextView(act);
        countLabel.setTextColor(COL_MUTED);
        countLabel.setTextSize(12.5f);
        countLabel.setTypeface(Typeface.DEFAULT_BOLD);
        root.addView(countLabel, matchWrap(dp(4), 0, 0, dp(10)));

        // 4. Cuadrícula y estado vacío.
        grid = new LinearLayout(act);
        grid.setOrientation(LinearLayout.VERTICAL);
        root.addView(grid, matchWrap(0, 0, 0, 0));

        emptyBox = new LinearLayout(act);
        emptyBox.setOrientation(LinearLayout.VERTICAL);
        emptyBox.setGravity(Gravity.CENTER_HORIZONTAL);
        emptyBox.setPadding(dp(16), dp(28), dp(16), dp(28));
        emptyBox.setBackground(roundedRect(COL_CARD, dp(18), dp(1), COL_BORDER));
        emptyText = new TextView(act);
        emptyText.setTextColor(COL_MUTED);
        emptyText.setTextSize(14);
        emptyText.setGravity(Gravity.CENTER);
        emptyBox.addView(emptyText, matchWrap(0, 0, 0, dp(14)));
        TextView reset = new TextView(act);
        emptyBtn = reset;
        reset.setText(favoritesMode ? R.string.fav_go_explore : R.string.explore_reset_filters);
        reset.setTextColor(COL_INK);
        reset.setTextSize(13);
        reset.setTypeface(Typeface.DEFAULT_BOLD);
        reset.setPadding(dp(16), dp(9), dp(16), dp(9));
        reset.setBackground(roundedRect(COL_GOLD, dp(99), 0, 0));
        reset.setClickable(true);
        reset.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                if (ExploreTabView.this.favoritesMode) host.onRequestExplore();
                else resetFilters();
            }
        });
        emptyBox.addView(reset);
        emptyBox.setVisibility(View.GONE);
        root.addView(emptyBox, matchWrap(0, 0, 0, 0));

        refresh();
    }

    // Reconstruye el índice desde el catálogo (al sincronizar, comprar, descargar o cambiar el fondo).
    public void refresh() {
        entries.clear();
        CatalogModels.CatalogData catalog = host.getCatalog();
        if (catalog != null && favoritesMode) {
            for (String key : Favorites.list(act)) {
                int sep = key.indexOf(':');
                if (sep <= 0) continue;
                CatalogModels.CollectionInfo c = catalog.findCollection(key.substring(0, sep));
                CatalogModels.SceneInfo s = c != null ? c.findScene(key.substring(sep + 1)) : null;
                if (c == null || s == null || c.isComingSoon()) continue;
                Set<String> tags = tagsFor(c, s);
                entries.add(new Entry(c, s, tags, buildHaystack(c, s, tags)));
            }
        } else if (catalog != null) {
            for (CatalogModels.CollectionInfo c : catalog.collections) {
                if (c.isComingSoon()) continue;
                for (CatalogModels.SceneInfo s : c.scenes) {
                    Set<String> tags = tagsFor(c, s);
                    entries.add(new Entry(c, s, tags, buildHaystack(c, s, tags)));
                }
            }
        }
        // Si el tema elegido ya no existe en el catálogo, se suelta.
        if (themeFilter != null && !themeExists(themeFilter)) themeFilter = null;
        if (favoritesMode) {
            themeFilter = null;
            statusFilter = F_ALL;
        }
        renderChips();
        renderGrid();
    }

    public void resetFilters() {
        statusFilter = F_ALL;
        themeFilter = null;
        if (searchInput.getText().length() > 0) {
            searchInput.setText("");   // dispara renderGrid
        } else {
            renderGrid();
        }
        renderChips();
    }

    public void hideKeyboard() {
        InputMethodManager imm = (InputMethodManager) act.getSystemService(Context.INPUT_METHOD_SERVICE);
        if (imm != null) imm.hideSoftInputFromWindow(searchInput.getWindowToken(), 0);
        searchInput.clearFocus();
    }

    // ---------- Etiquetas y búsqueda ----------

    private static Set<String> tagsFor(CatalogModels.CollectionInfo c, CatalogModels.SceneInfo s) {
        Set<String> out = new LinkedHashSet<String>();
        out.addAll(c.tags);
        out.addAll(s.tags);
        // Mientras catalog.json no traiga etiquetas, se usan las integradas.
        if (c.tags.isEmpty() && s.tags.isEmpty()) {
            List<String> bc = BUILTIN_COL.get(c.id);
            if (bc != null) out.addAll(bc);
            List<String> bs = BUILTIN_SCENE.get(s.getFullKey());
            if (bs != null) out.addAll(bs);
        }
        return out;
    }

    private String buildHaystack(CatalogModels.CollectionInfo c, CatalogModels.SceneInfo s, Set<String> tags) {
        StringBuilder sb = new StringBuilder();
        sb.append(s.titleEs).append(' ').append(s.titleEn).append(' ')
            .append(c.titleEs).append(' ').append(c.titleEn).append(' ')
            .append(c.subtitleEs).append(' ').append(c.subtitleEn).append(' ')
            .append(s.id.replace('_', ' ')).append(' ');
        for (String t : tags) {
            sb.append(t).append(' ');
            String words = TAG_WORDS.get(t);
            if (words != null) sb.append(words).append(' ');
            String label = themeLabel(t);
            if (label != null) sb.append(label).append(' ');
        }
        return normalize(sb.toString());
    }

    // Minúsculas y sin acentos, para que "montana" encuentre "Montaña" y "dragon" a "Dragón".
    private static String normalize(String s) {
        String n = Normalizer.normalize(s == null ? "" : s, Normalizer.Form.NFD);
        return n.replaceAll("\\p{M}+", "").toLowerCase(Locale.ROOT);
    }

    private boolean matches(Entry e, String[] words) {
        // Estado.
        boolean free = e.col.isFree() || e.scene.freeSample;
        switch (statusFilter) {
            case F_FREE:
                if (!free) return false;
                break;
            case F_PREMIUM:
                if (free) return false;
                break;
            case F_NEW:
                if (!isNew(e.col)) return false;
                break;
            case F_INSTALLED:
                if (!e.col.bundled && !PackManager.isInstalled(act, e.col)) return false;
                break;
            default:
                break;
        }
        // Tema.
        if (themeFilter != null && !e.tags.contains(themeFilter)) return false;
        // Texto: todas las palabras deben aparecer.
        for (String w : words) {
            if (!w.isEmpty() && !e.haystack.contains(w)) return false;
        }
        return true;
    }

    private static boolean isNew(CatalogModels.CollectionInfo c) {
        String b = normalize(c.badgeEs + " " + c.badgeEn);
        return b.contains("nuev") || b.contains("new");
    }

    private boolean themeExists(String theme) {
        for (Entry e : entries) if (e.tags.contains(theme)) return true;
        return false;
    }

    private String themeLabel(String id) {
        for (int i = 0; i < THEME_IDS.length; i++) {
            if (THEME_IDS[i].equals(id)) return act.getString(THEME_LABELS[i]);
        }
        return null;
    }

    // ---------- Chips ----------

    private void renderChips() {
        statusRow.removeAllViews();
        for (int i = 0; i < STATUS_IDS.length; i++) {
            final String id = STATUS_IDS[i];
            boolean active = id.equals(statusFilter);
            statusRow.addView(makeChip(act.getString(STATUS_LABELS[i]), active, false, new View.OnClickListener() {
                @Override
                public void onClick(View v) {
                    statusFilter = id;
                    renderChips();
                    renderGrid();
                }
            }), chipParams());
        }

        themeRow.removeAllViews();
        int shown = 0;
        for (int i = 0; i < THEME_IDS.length; i++) {
            final String id = THEME_IDS[i];
            if (!themeExists(id)) continue;
            boolean active = id.equals(themeFilter);
            themeRow.addView(makeChip(act.getString(THEME_LABELS[i]), active, true, new View.OnClickListener() {
                @Override
                public void onClick(View v) {
                    // Tocar el tema activo lo quita.
                    themeFilter = id.equals(themeFilter) ? null : id;
                    renderChips();
                    renderGrid();
                }
            }), chipParams());
            shown++;
        }
        themeScroll.setVisibility(shown > 0 && !favoritesMode ? View.VISIBLE : View.GONE);
    }

    private TextView makeChip(String label, boolean active, boolean theme, View.OnClickListener onClick) {
        TextView chip = new TextView(act);
        chip.setText(label);
        chip.setTextSize(13);
        chip.setTypeface(active ? Typeface.DEFAULT_BOLD : Typeface.DEFAULT);
        chip.setPadding(dp(14), dp(8), dp(14), dp(8));
        if (active) {
            int fill = theme ? COL_ACCENT : COL_GOLD;
            chip.setTextColor(COL_INK);
            chip.setBackground(roundedRect(fill, dp(99), dp(1), fill));
        } else {
            chip.setTextColor(theme ? COL_MUTED : COL_TEXT);
            chip.setBackground(roundedRect(theme ? COL_CARD : COL_CARD_ALT, dp(99), dp(1), COL_BORDER));
        }
        chip.setClickable(true);
        chip.setOnClickListener(onClick);
        return chip;
    }

    private LinearLayout.LayoutParams chipParams() {
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.setMargins(0, 0, dp(8), 0);
        return lp;
    }

    // ---------- Cuadrícula ----------

    private void renderGrid() {
        grid.removeAllViews();
        String[] words = normalize(query.trim()).split("\\s+");
        List<Entry> hits = new ArrayList<Entry>();
        for (Entry e : entries) if (matches(e, words)) hits.add(e);

        String q = query.trim();
        boolean sectionsShown = renderSections();
        if (!q.isEmpty()) {
            countLabel.setText(act.getResources().getQuantityString(R.plurals.explore_results_for, hits.size(), hits.size(), q));
        } else if (sectionsShown) {
            countLabel.setText(act.getString(R.string.explore_all_title, hits.size()));
        } else {
            countLabel.setText(act.getResources().getQuantityString(R.plurals.explore_count, hits.size(), hits.size()));
        }

        if (hits.isEmpty()) {
            countLabel.setVisibility(favoritesMode ? View.GONE : View.VISIBLE);
            emptyText.setText(favoritesMode ? act.getString(R.string.fav_empty) : q.isEmpty()
                ? act.getString(R.string.explore_empty_filters)
                : act.getString(R.string.explore_empty_query, q));
            emptyBox.setVisibility(View.VISIBLE);
            return;
        }
        emptyBox.setVisibility(View.GONE);
        countLabel.setVisibility(View.VISIBLE);

        String activeKey = host.getActiveHomeSceneKey();
        int cols = gridColumns(act, 170);
        int rows = (hits.size() + cols - 1) / cols;
        for (int r = 0; r < rows; r++) {
            LinearLayout row = new LinearLayout(act);
            row.setOrientation(LinearLayout.HORIZONTAL);
            for (int c = 0; c < cols; c++) {
                int idx = r * cols + c;
                LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
                lp.setMargins(c == 0 ? 0 : dp(5), 0, c == cols - 1 ? 0 : dp(5), dp(10));
                if (idx >= hits.size()) {
                    row.addView(new View(act), lp);
                    continue;
                }
                Entry e = hits.get(idx);
                row.addView(buildCard(e, e.scene.getFullKey().equals(activeKey)), lp);
            }
            grid.addView(row, matchWrap(0, 0, 0, 0));
        }
    }

    // ---------- Secciones ----------

    private boolean renderSections() {
        sections.removeAllViews();
        boolean show = !favoritesMode && query.trim().isEmpty() && F_ALL.equals(statusFilter)
            && themeFilter == null && !entries.isEmpty();
        sections.setVisibility(show ? View.VISIBLE : View.GONE);
        if (!show) return false;

        Calendar cal = Calendar.getInstance();
        int dayOfYear = cal.get(Calendar.DAY_OF_YEAR);
        String activeKey = host.getActiveHomeSceneKey();

        // Destacado: colección con insignia "Destacado" (si hay varias, una por día).
        Entry hero = featuredEntry(dayOfYear);
        if (hero != null) sections.addView(buildHero(hero), matchWrap(0, 0, 0, dp(20)));

        // Para esta hora: de noche, escenas nocturnas; de día, las demás. Cambia el orden cada día.
        int h = cal.get(Calendar.HOUR_OF_DAY);
        final boolean night = h >= 19 || h < 6;
        List<Entry> timely = new ArrayList<Entry>();
        for (Entry e : entries) if (e.tags.contains("night") == night) timely.add(e);
        if (!timely.isEmpty()) Collections.rotate(timely, -(dayOfYear % timely.size()));
        addRow(act.getString(night ? R.string.explore_row_night : R.string.explore_row_day), timely, activeKey,
            night ? new View.OnClickListener() {
                @Override
                public void onClick(View v) {
                    themeFilter = "night";
                    renderChips();
                    renderGrid();
                }
            } : null);

        // Tus favoritos.
        Map<String, Entry> byKey = new HashMap<String, Entry>();
        for (Entry e : entries) byKey.put(e.scene.getFullKey(), e);
        List<Entry> favs = new ArrayList<Entry>();
        for (String k : Favorites.list(act)) {
            Entry e = byKey.get(k);
            if (e != null) favs.add(e);
        }
        addRow(act.getString(R.string.explore_row_favorites), favs, activeKey, new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                host.onRequestFavorites();
            }
        });

        // Nuevos y gratis.
        List<Entry> fresh = new ArrayList<Entry>();
        List<Entry> free = new ArrayList<Entry>();
        for (Entry e : entries) {
            if (isNew(e.col)) fresh.add(e);
            if (e.col.isFree() || e.scene.freeSample) free.add(e);
        }
        addRow(act.getString(R.string.explore_row_new), fresh, activeKey, statusLink(F_NEW));
        addRow(act.getString(R.string.explore_row_free), free, activeKey, statusLink(F_FREE));
        return true;
    }

    private View.OnClickListener statusLink(final String status) {
        return new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                statusFilter = status;
                renderChips();
                renderGrid();
            }
        };
    }

    private Entry featuredEntry(int dayOfYear) {
        List<CatalogModels.CollectionInfo> featured = new ArrayList<CatalogModels.CollectionInfo>();
        for (Entry e : entries) {
            String b = normalize(e.col.badgeEs + " " + e.col.badgeEn);
            if ((b.contains("destac") || b.contains("featur")) && !featured.contains(e.col)) featured.add(e.col);
        }
        if (featured.isEmpty()) {
            for (Entry e : entries) if (isNew(e.col) && !featured.contains(e.col)) featured.add(e.col);
        }
        if (featured.isEmpty()) return null;
        CatalogModels.CollectionInfo c = featured.get(dayOfYear % featured.size());
        for (Entry e : entries) if (e.col == c) return e;
        return null;
    }

    private View buildHero(final Entry e) {
        RatioFrame card = new RatioFrame(act, 0.5625f, dp(300));
        card.setBackgroundColor(0xFF0B1030);
        clipRounded(card, dp(18));
        card.setClickable(true);
        card.setForeground(act.getDrawable(android.R.drawable.list_selector_background));

        HeroImageView img = new HeroImageView(act, e.scene.heroX);
        img.setBackgroundColor(0xFF0B1030);
        CatalogRepository.loadSceneThumbInto(act, img, e.col, e.scene);
        card.addView(img, new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        View scrim = new View(act);
        scrim.setBackground(new GradientDrawable(
            GradientDrawable.Orientation.TOP_BOTTOM, new int[] { 0x000B1030, 0xE60B1030 }));
        card.addView(scrim, new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, dp(110), Gravity.BOTTOM));

        LinearLayout texts = new LinearLayout(act);
        texts.setOrientation(LinearLayout.VERTICAL);
        texts.setPadding(dp(14), 0, dp(14), dp(12));
        TextView pill = makeBadge(act.getString(R.string.explore_featured), COL_INK, COL_GOLD);
        texts.addView(pill, new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        TextView title = new TextView(act);
        title.setText(e.col.getTitle(act));
        title.setTextColor(COL_TEXT);
        title.setTextSize(21);
        title.setTypeface(Typeface.DEFAULT_BOLD);
        texts.addView(title, matchWrap(0, dp(6), 0, 0));
        String subText = e.col.getSubtitle(act);
        if (subText != null && !subText.isEmpty()) {
            TextView sub = new TextView(act);
            sub.setText(subText);
            sub.setTextColor(COL_MUTED);
            sub.setTextSize(12.5f);
            sub.setMaxLines(2);
            texts.addView(sub, matchWrap(0, dp(2), 0, 0));
        }
        card.addView(texts, new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.BOTTOM));

        card.setContentDescription(act.getString(R.string.explore_featured) + ": " + e.col.getTitle(act));
        card.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                hideKeyboard();
                host.onExploreScenePicked(e.col, e.scene);
            }
        });
        return card;
    }

    private void addRow(String title, List<Entry> list, String activeKey, @androidx.annotation.Nullable View.OnClickListener seeAll) {
        if (list.isEmpty()) return;
        LinearLayout header = new LinearLayout(act);
        header.setOrientation(LinearLayout.HORIZONTAL);
        header.setGravity(Gravity.CENTER_VERTICAL);
        TextView t = new TextView(act);
        t.setText(title);
        t.setTextColor(COL_TEXT);
        t.setTextSize(16);
        t.setTypeface(Typeface.DEFAULT_BOLD);
        header.addView(t, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        if (seeAll != null) {
            TextView more = new TextView(act);
            more.setText(R.string.explore_see_all);
            more.setTextColor(COL_GOLD);
            more.setTextSize(13);
            more.setTypeface(Typeface.DEFAULT_BOLD);
            more.setPadding(dp(8), dp(6), 0, dp(6));
            more.setClickable(true);
            more.setOnClickListener(seeAll);
            header.addView(more);
        }
        sections.addView(header, matchWrap(dp(2), 0, 0, dp(8)));

        HorizontalScrollView hs = new HorizontalScrollView(act);
        hs.setHorizontalScrollBarEnabled(false);
        LinearLayout row = new LinearLayout(act);
        row.setOrientation(LinearLayout.HORIZONTAL);
        int n = Math.min(10, list.size());
        for (int i = 0; i < n; i++) {
            Entry e = list.get(i);
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(dp(118), ViewGroup.LayoutParams.WRAP_CONTENT);
            lp.setMargins(0, 0, i < n - 1 ? dp(10) : 0, 0);
            row.addView(buildCard(e, e.scene.getFullKey().equals(activeKey)), lp);
        }
        hs.addView(row);
        sections.addView(hs, matchWrap(0, 0, 0, dp(20)));
    }

    private View buildCard(final Entry e, boolean active) {
        final CatalogModels.CollectionInfo col = e.col;
        final CatalogModels.SceneInfo scene = e.scene;
        boolean installed = col.bundled || PackManager.isInstalled(act, col);
        boolean unlocked = EntitlementManager.isSceneUnlocked(act, col, scene, host.getCatalog());
        boolean owns = EntitlementManager.ownsCollection(act, col, host.getCatalog());
        long remMs = EntitlementManager.getRewardRemainingMs(act, col.id, scene.id);
        boolean free = col.isFree() || scene.freeSample;

        RatioFrame card = new RatioFrame(act, CARD_RATIO);
        card.setBackgroundColor(0xFF0B1030);
        clipRounded(card, dp(16));
        card.setClickable(true);
        card.setForeground(act.getDrawable(android.R.drawable.list_selector_background));

        HeroImageView img = new HeroImageView(act, scene.heroX);
        img.setBackgroundColor(0xFF0B1030);
        CatalogRepository.loadSceneThumbInto(act, img, col, scene);
        card.addView(img, new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        View scrim = new View(act);
        scrim.setBackground(new GradientDrawable(
            GradientDrawable.Orientation.TOP_BOTTOM, new int[] { 0x000B1030, 0xE60B1030 }));
        card.addView(scrim, new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, dp(70), Gravity.BOTTOM));

        // Título y colección abajo.
        LinearLayout texts = new LinearLayout(act);
        texts.setOrientation(LinearLayout.VERTICAL);
        texts.setPadding(dp(10), 0, dp(10), dp(9));
        TextView title = new TextView(act);
        title.setText(scene.getTitle(act));
        title.setTextColor(COL_TEXT);
        title.setTextSize(13.5f);
        title.setTypeface(Typeface.DEFAULT_BOLD);
        title.setMaxLines(2);
        texts.addView(title);
        TextView sub = new TextView(act);
        sub.setText(col.getTitle(act));
        sub.setTextColor(COL_MUTED);
        sub.setTextSize(11);
        sub.setSingleLine(true);
        texts.addView(sub);
        card.addView(texts, new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.BOTTOM));

        // Arriba a la izquierda: GRATIS / PRO y NUEVO.
        LinearLayout tl = new LinearLayout(act);
        tl.setOrientation(LinearLayout.HORIZONTAL);
        if (free) {
            tl.addView(makeBadge(act.getString(R.string.explore_badge_free), COL_INK, COL_GREEN), badgeParams());
        } else if (!owns) {
            tl.addView(makeBadge(act.getString(R.string.explore_badge_pro), COL_INK, COL_GOLD), badgeParams());
        }
        if (isNew(col)) {
            tl.addView(makeBadge(act.getString(R.string.explore_badge_new), COL_TEXT, 0xE65D95D6), badgeParams());
        }
        FrameLayout.LayoutParams tlp = new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.TOP | Gravity.START);
        tlp.setMargins(dp(8), dp(8), 0, 0);
        card.addView(tl, tlp);

        // Arriba a la derecha: activo / candado / descargar / tiempo de recompensa.
        String trText = null;
        int trFg = COL_TEXT, trBg = 0xCC0B1030;
        if (active) {
            trText = "✓";
            trFg = COL_INK;
            trBg = COL_GOLD;
        } else if (!unlocked) {
            // Precio en monedas: dorado lleno si ya alcanzan para desbloquearlo.
            trText = "🔒 " + CoinManager.SCENE_COST + " 🪙";
            if (CoinManager.canAffordScene(act)) {
                trFg = COL_INK;
                trBg = COL_GOLD;
            } else {
                trFg = COL_GOLD;
            }
        } else if (!installed) {
            trText = "↓";
        } else if (!owns && !free && remMs > 0L) {
            trText = "⏱ " + EntitlementManager.formatRemainingHours(act, remMs);
            trFg = COL_GOLD;
        }
        if (trText != null) {
            FrameLayout.LayoutParams trp = new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.TOP | Gravity.END);
            trp.setMargins(0, dp(8), dp(8), 0);
            card.addView(makeBadge(trText, trFg, trBg), trp);
        }

        // Abajo a la derecha: ♥ si está en favoritos.
        if (Favorites.contains(act, scene.getFullKey())) {
            PixelIcon heart = new PixelIcon(act, PixelIcon.HEART, COL_HEART);
            FrameLayout.LayoutParams hp = new FrameLayout.LayoutParams(dp(16), dp(16), Gravity.BOTTOM | Gravity.END);
            hp.setMargins(0, 0, dp(10), dp(12));
            card.addView(heart, hp);
            texts.setPadding(dp(10), 0, dp(30), dp(9));
        }

        // Marco: dorado si es el fondo activo.
        FrameLayout border = new FrameLayout(act);
        border.setPadding(dp(2), dp(2), dp(2), dp(2));
        border.setBackground(roundedRect(active ? COL_GOLD : COL_BORDER, dp(18), 0, 0));
        border.addView(card, new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));

        card.setContentDescription(scene.getTitle(act) + ", " + col.getTitle(act));
        card.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                hideKeyboard();
                host.onExploreScenePicked(col, scene);
            }
        });
        return border;
    }

    private TextView makeBadge(String text, int fg, int bg) {
        TextView b = new TextView(act);
        b.setText(text);
        b.setTextColor(fg);
        b.setTextSize(10);
        b.setTypeface(Typeface.DEFAULT_BOLD);
        b.setPadding(dp(7), dp(3), dp(7), dp(3));
        b.setBackground(roundedRect(bg, dp(99), 0, 0));
        return b;
    }

    private LinearLayout.LayoutParams badgeParams() {
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.setMargins(0, 0, dp(5), 0);
        return lp;
    }

    // ---------- Vistas auxiliares ----------

    // Columnas de una cuadrícula según el ancho disponible: 2 en teléfono, más en tableta u horizontal
    // (cada tarjeta mide al menos minCardDp de ancho).
    static int gridColumns(Context ctx, int minCardDp) {
        int widthDp = ctx.getResources().getConfiguration().screenWidthDp - 32;   // menos los márgenes
        return Math.max(2, Math.min(6, widthDp / Math.max(1, minCardDp)));
    }

    // FrameLayout cuyo alto es ancho × ratio (con tope opcional, para que en tableta no ocupe todo).
    static final class RatioFrame extends FrameLayout {
        private final float ratio;
        private final int maxHeightPx;

        RatioFrame(Context ctx, float ratio) {
            this(ctx, ratio, 0);
        }

        RatioFrame(Context ctx, float ratio, int maxHeightPx) {
            super(ctx);
            this.ratio = ratio;
            this.maxHeightPx = maxHeightPx;
        }

        @Override
        protected void onMeasure(int widthMeasureSpec, int heightMeasureSpec) {
            int w = MeasureSpec.getSize(widthMeasureSpec);
            int h = Math.round(w * ratio);
            if (maxHeightPx > 0) h = Math.min(h, maxHeightPx);
            super.onMeasure(MeasureSpec.makeMeasureSpec(w, MeasureSpec.EXACTLY),
                MeasureSpec.makeMeasureSpec(h, MeasureSpec.EXACTLY));
        }
    }

    // Recorta la miniatura (16:9) a la tarjeta vertical centrando en heroX, sin suavizar el pixel art.
    static final class HeroImageView extends ImageView {
        private float heroX;

        HeroImageView(Context ctx, float heroX) {
            super(ctx);
            this.heroX = heroX;
            setScaleType(ScaleType.MATRIX);
        }

        void setHeroX(float x) {
            heroX = Math.max(0f, Math.min(1f, x));
            updateMatrix();
        }

        @Override
        public void setImageDrawable(Drawable d) {
            super.setImageDrawable(d);
            crisp();
            updateMatrix();
        }

        @Override
        public void setImageResource(int resId) {
            super.setImageResource(resId);
            crisp();
            updateMatrix();
        }

        @Override
        protected void onSizeChanged(int w, int h, int oldw, int oldh) {
            super.onSizeChanged(w, h, oldw, oldh);
            updateMatrix();
        }

        private void crisp() {
            Drawable d = getDrawable();
            if (d instanceof BitmapDrawable) ((BitmapDrawable) d).setFilterBitmap(false);
        }

        private void updateMatrix() {
            Drawable d = getDrawable();
            int vw = getWidth(), vh = getHeight();
            if (d == null || vw == 0 || vh == 0) return;
            int dw = d.getIntrinsicWidth(), dh = d.getIntrinsicHeight();
            if (dw <= 0 || dh <= 0) return;
            float scale = Math.max(vw / (float) dw, vh / (float) dh);
            float extraX = dw * scale - vw;
            float extraY = dh * scale - vh;
            Matrix m = new Matrix();
            m.setScale(scale, scale);
            m.postTranslate(-Math.round(extraX * heroX), -Math.round(extraY / 2f));
            setImageMatrix(m);
        }
    }

    private GradientDrawable roundedRect(int fill, int radius, int strokeW, int strokeCol) {
        GradientDrawable gd = new GradientDrawable();
        gd.setColor(fill);
        gd.setCornerRadius(radius);
        if (strokeW > 0) gd.setStroke(strokeW, strokeCol);
        return gd;
    }

    private void clipRounded(View v, final int radius) {
        v.setOutlineProvider(new ViewOutlineProvider() {
            @Override
            public void getOutline(View view, Outline outline) {
                outline.setRoundRect(0, 0, view.getWidth(), view.getHeight(), radius);
            }
        });
        v.setClipToOutline(true);
    }

    private LinearLayout.LayoutParams matchWrap(int l, int t, int r, int b) {
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.setMargins(l, t, r, b);
        return lp;
    }

    private int dp(int v) {
        return Math.round(v * act.getResources().getDisplayMetrics().density);
    }
}
