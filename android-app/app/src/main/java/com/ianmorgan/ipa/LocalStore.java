package com.ianmorgan.ipa;

import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.database.sqlite.SQLiteDatabase;
import android.database.sqlite.SQLiteOpenHelper;
import java.util.ArrayList;
import java.util.List;

final class LocalStore extends SQLiteOpenHelper {
    LocalStore(Context context) { super(context, "ipa-local.db", null, 1); }
    @Override public void onCreate(SQLiteDatabase db) {
        db.execSQL("CREATE TABLE records(id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT NOT NULL, title TEXT NOT NULL, body TEXT NOT NULL, created_at INTEGER NOT NULL, done INTEGER NOT NULL DEFAULT 0)");
    }
    @Override public void onUpgrade(SQLiteDatabase db, int oldVersion, int newVersion) {}
    long add(String kind, String title, String body) {
        ContentValues values = new ContentValues(); values.put("kind", kind); values.put("title", title); values.put("body", body); values.put("created_at", System.currentTimeMillis());
        return getWritableDatabase().insert("records", null, values);
    }
    List<String> list(String kind) {
        List<String> result = new ArrayList<>();
        try (Cursor cursor = getReadableDatabase().query("records", new String[]{"id", "title", "body", "done"}, "kind=?", new String[]{kind}, null, null, "created_at DESC", "50")) {
            while (cursor.moveToNext()) result.add(cursor.getLong(0) + "|" + cursor.getString(1) + "|" + cursor.getString(2) + "|" + cursor.getInt(3));
        }
        return result;
    }
    boolean complete(long id) { ContentValues values = new ContentValues(); values.put("done", 1); return getWritableDatabase().update("records", values, "id=? AND kind='task'", new String[]{String.valueOf(id)}) > 0; }
    boolean remove(long id) { return getWritableDatabase().delete("records", "id=?", new String[]{String.valueOf(id)}) > 0; }
}
