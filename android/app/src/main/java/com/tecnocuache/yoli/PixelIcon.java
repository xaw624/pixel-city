package com.tecnocuache.yoli;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.view.View;

// Íconos en pixel art (como el resto de Yoli), dibujados desde una cuadrícula de texto:
// 'X' = pixel encendido. Se escalan a pixeles enteros y se centran.
public final class PixelIcon extends View {
    public static final String[] SEARCH = {
        "..XXXX.....",
        ".X....X....",
        "X......X...",
        "X......X...",
        "X......X...",
        "X......X...",
        ".X....X....",
        "..XXXXXX...",
        ".......XX..",
        "........XX.",
        ".........XX",
    };
    public static final String[] COLLECTIONS = {
        "XXXX.XXXX",
        "X..X.X..X",
        "X..X.X..X",
        "XXXX.XXXX",
        ".........",
        "XXXX.XXXX",
        "X..X.X..X",
        "X..X.X..X",
        "XXXX.XXXX",
    };
    public static final String[] HEART = {
        ".XX...XX.",
        "XXXX.XXXX",
        "XXXXXXXXX",
        "XXXXXXXXX",
        ".XXXXXXX.",
        "..XXXXX..",
        "...XXX...",
        "....X....",
    };
    public static final String[] HEART_OUTLINE = {
        ".XX...XX.",
        "X..X.X..X",
        "X...X...X",
        "X.......X",
        ".X.....X.",
        "..X...X..",
        "...X.X...",
        "....X....",
    };
    public static final String[] GEAR = {
        "....X....",
        ".X.XXX.X.",
        "..XXXXX..",
        ".XXX.XXX.",
        "XXX...XXX",
        ".XXX.XXX.",
        "..XXXXX..",
        ".X.XXX.X.",
        "....X....",
    };
    public static final String[] TRASH = {
        "...XXX...",
        "XXXXXXXXX",
        ".........",
        ".XXXXXXX.",
        ".X.X.X.X.",
        ".X.X.X.X.",
        ".X.X.X.X.",
        ".X.X.X.X.",
        ".XXXXXXX.",
    };
    public static final String[] CLOSE = {
        "X.....X",
        "XX...XX",
        ".XX.XX.",
        "..XXX..",
        ".XX.XX.",
        "XX...XX",
        "X.....X",
    };

    private final Paint paint = new Paint();
    private String[] grid;

    public PixelIcon(Context ctx, String[] grid, int color) {
        super(ctx);
        this.grid = grid;
        paint.setColor(color);
        paint.setAntiAlias(false);
    }

    public void set(String[] grid, int color) {
        this.grid = grid;
        paint.setColor(color);
        invalidate();
    }

    public void setColor(int color) {
        paint.setColor(color);
        invalidate();
    }

    @Override
    protected void onDraw(Canvas c) {
        if (grid == null || grid.length == 0) return;
        int rows = grid.length, cols = 0;
        for (String r : grid) cols = Math.max(cols, r.length());
        int w = getWidth() - getPaddingLeft() - getPaddingRight();
        int h = getHeight() - getPaddingTop() - getPaddingBottom();
        int cell = Math.max(1, Math.min(w / cols, h / rows));
        int ox = getPaddingLeft() + (w - cell * cols) / 2;
        int oy = getPaddingTop() + (h - cell * rows) / 2;
        for (int y = 0; y < rows; y++) {
            String r = grid[y];
            for (int x = 0; x < r.length(); x++) {
                if (r.charAt(x) == 'X') {
                    c.drawRect(ox + x * cell, oy + y * cell, ox + (x + 1) * cell, oy + (y + 1) * cell, paint);
                }
            }
        }
    }
}
