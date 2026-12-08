package com.sjtu.wananxiaoji;

import android.content.Context;
import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.InvalidKeyException;
import java.security.Key;
import java.security.KeyStore;
import java.security.UnrecoverableKeyException;

import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

final class SecureStore {

    private static final String KEYSTORE_PROVIDER = "AndroidKeyStore";
    private static final String KEY_ALIAS = "wanan-connections";
    private static final String PREFS_NAME = "wanan-secrets";
    private static final String TRANSFORMATION = "AES/GCM/NoPadding";
    private static final int KEY_SIZE_BITS = 256;
    private static final int GCM_TAG_BITS = 128;
    private static final int MIN_IV_BYTES = 12;
    private static final int MIN_CIPHER_BYTES = 16;

    private final SharedPreferences prefs;

    SecureStore(Context context) {
        Context appContext = context.getApplicationContext();
        this.prefs = appContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
    }

    synchronized String get(String key) {
        if (key == null || key.isEmpty()) {
            return "";
        }
        String stored = prefs.getString(key, null);
        if (stored == null || stored.isEmpty()) {
            return "";
        }
        int dot = stored.indexOf('.');
        if (dot <= 0 || dot >= stored.length() - 1 || stored.indexOf('.', dot + 1) >= 0) {
            prefs.edit().remove(key).apply();
            return "";
        }
        try {
            byte[] iv = Base64.decode(stored.substring(0, dot), Base64.NO_WRAP);
            byte[] ciphertext = Base64.decode(stored.substring(dot + 1), Base64.NO_WRAP);
            if (iv.length < MIN_IV_BYTES || ciphertext.length < MIN_CIPHER_BYTES) {
                prefs.edit().remove(key).apply();
                return "";
            }
            SecretKey secretKey = loadExistingKey();
            if (secretKey == null) {
                prefs.edit().remove(key).apply();
                return "";
            }
            Cipher cipher = Cipher.getInstance(TRANSFORMATION);
            cipher.init(Cipher.DECRYPT_MODE, secretKey, new GCMParameterSpec(GCM_TAG_BITS, iv));
            byte[] plain = cipher.doFinal(ciphertext);
            return new String(plain, StandardCharsets.UTF_8);
        } catch (GeneralSecurityException | IOException | RuntimeException e) {
            prefs.edit().remove(key).apply();
            return "";
        }
    }

    synchronized void put(String key, String value) {
        if (key == null || key.isEmpty()) {
            return;
        }
        if (value == null || value.isEmpty()) {
            remove(key);
            return;
        }
        byte[] plain = value.getBytes(StandardCharsets.UTF_8);
        try {
            encryptAndStore(key, plain, false);
        } catch (GeneralSecurityException | IOException e) {
            if (e instanceof InvalidKeyException || e instanceof UnrecoverableKeyException) {
                try {
                    encryptAndStore(key, plain, true);
                    return;
                } catch (GeneralSecurityException | IOException retryError) {
                    throw new IllegalStateException("Failed to encrypt value after key reset", retryError);
                }
            }
            throw new IllegalStateException("Failed to encrypt value", e);
        }
    }

    synchronized void remove(String key) {
        if (key == null || key.isEmpty()) {
            return;
        }
        prefs.edit().remove(key).apply();
    }

    private void encryptAndStore(String key, byte[] plain, boolean recreateKey)
            throws GeneralSecurityException, IOException {
        if (recreateKey) {
            deleteKeyQuietly();
        }
        SecretKey secretKey = getOrCreateKey();
        Cipher cipher = Cipher.getInstance(TRANSFORMATION);
        cipher.init(Cipher.ENCRYPT_MODE, secretKey);
        byte[] iv = cipher.getIV();
        if (iv == null || iv.length < MIN_IV_BYTES) {
            throw new GeneralSecurityException("Unexpected GCM IV length");
        }
        byte[] encrypted = cipher.doFinal(plain);
        String encoded = Base64.encodeToString(iv, Base64.NO_WRAP)
                + "."
                + Base64.encodeToString(encrypted, Base64.NO_WRAP);
        prefs.edit().putString(key, encoded).apply();
    }

    private SecretKey loadExistingKey() throws GeneralSecurityException, IOException {
        KeyStore ks = KeyStore.getInstance(KEYSTORE_PROVIDER);
        ks.load(null);
        if (!ks.containsAlias(KEY_ALIAS)) {
            return null;
        }
        Key key = ks.getKey(KEY_ALIAS, null);
        return (key instanceof SecretKey) ? (SecretKey) key : null;
    }

    private SecretKey getOrCreateKey() throws GeneralSecurityException, IOException {
        SecretKey existing = loadExistingKey();
        if (existing != null) {
            return existing;
        }
        KeyGenerator generator = KeyGenerator.getInstance(
                KeyProperties.KEY_ALGORITHM_AES,
                KEYSTORE_PROVIDER);
        KeyGenParameterSpec spec = new KeyGenParameterSpec.Builder(
                KEY_ALIAS,
                KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setKeySize(KEY_SIZE_BITS)
                .setRandomizedEncryptionRequired(true)
                .build();
        generator.init(spec);
        return generator.generateKey();
    }

    private void deleteKeyQuietly() {
        try {
            KeyStore ks = KeyStore.getInstance(KEYSTORE_PROVIDER);
            ks.load(null);
            if (ks.containsAlias(KEY_ALIAS)) {
                ks.deleteEntry(KEY_ALIAS);
            }
        } catch (GeneralSecurityException | IOException | RuntimeException ignored) {
            // Best-effort cleanup of invalidated keystore alias
        }
    }
}
