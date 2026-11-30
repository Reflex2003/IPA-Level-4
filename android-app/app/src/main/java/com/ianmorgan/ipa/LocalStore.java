package com.ianmorgan.ipa;

import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.database.sqlite.SQLiteDatabase;
import android.database.sqlite.SQLiteOpenHelper;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import java.util.ArrayList;
import java.util.List;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

final class LocalStore extends SQLiteOpenHelper {
    LocalStore(Context context) { super(context, "ipa-local.db", null, 1); }
    @Override public void onCreate(SQLiteDatabase db) {
        db.execSQL("CREATE TABLE records(id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT NOT NULL, title TEXT NOT NULL, body TEXT NOT NULL, created_at INTEGER NOT NULL, done INTEGER NOT NULL DEFAULT 0)");
    }
    @Override public void onUpgrade(SQLiteDatabase db, int oldVersion, int newVersion) {}
    long add(String kind, String title, String body) {
        ContentValues values = new ContentValues(); values.put("kind", kind); values.put("title", encrypt(title)); values.put("body", encrypt(body)); values.put("created_at", System.currentTimeMillis());
        return getWritableDatabase().insert("records", null, values);
    }
    List<String> list(String kind) {
        List<String> result = new ArrayList<>();
        try (Cursor cursor = getReadableDatabase().query("records", new String[]{"id", "title", "body", "done"}, "kind=?", new String[]{kind}, null, null, "created_at DESC", "50")) {
            while (cursor.moveToNext()) result.add(cursor.getLong(0) + "|" + decrypt(cursor.getString(1)) + "|" + decrypt(cursor.getString(2)) + "|" + cursor.getInt(3));
        }
        return result;
    }
    boolean complete(long id) { ContentValues values = new ContentValues(); values.put("done", 1); return getWritableDatabase().update("records", values, "id=? AND kind='task'", new String[]{String.valueOf(id)}) > 0; }
    boolean remove(long id) { return getWritableDatabase().delete("records", "id=?", new String[]{String.valueOf(id)}) > 0; }
    int clearKind(String kind) { return getWritableDatabase().delete("records", "kind=?", new String[]{kind}); }

    private SecretKey key() throws Exception {
        KeyStore store = KeyStore.getInstance("AndroidKeyStore"); store.load(null);
        if (store.containsAlias("ipa.memory.v1")) return ((SecretKey) store.getKey("ipa.memory.v1", null));
        KeyGenerator generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
        generator.init(new KeyGenParameterSpec.Builder("ipa.memory.v1", KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT).setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).setRandomizedEncryptionRequired(true).build());
        return generator.generateKey();
    }
    private String encrypt(String value) {
        try {
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding"); cipher.init(Cipher.ENCRYPT_MODE, key());
            byte[] encrypted = cipher.doFinal(value.getBytes(StandardCharsets.UTF_8)); byte[] iv = cipher.getIV();
            ByteBuffer bytes = ByteBuffer.allocate(iv.length + encrypted.length); bytes.put(iv); bytes.put(encrypted);
            return "enc:" + Base64.encodeToString(bytes.array(), Base64.NO_WRAP);
        } catch (Exception error) { throw new IllegalStateException("IPA could not encrypt this private record; it was not saved.", error); }
    }
    private String decrypt(String value) {
        if (value == null || !value.startsWith("enc:")) return value == null ? "" : value;
        try {
            byte[] bytes = Base64.decode(value.substring(4), Base64.NO_WRAP); ByteBuffer buffer = ByteBuffer.wrap(bytes);
            byte[] iv = new byte[12]; buffer.get(iv); byte[] encrypted = new byte[buffer.remaining()]; buffer.get(encrypted);
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding"); cipher.init(Cipher.DECRYPT_MODE, key(), new GCMParameterSpec(128, iv));
            return new String(cipher.doFinal(encrypted), StandardCharsets.UTF_8);
        } catch (Exception error) { return "[Locked: the device encryption key is unavailable]"; }
    }
}
