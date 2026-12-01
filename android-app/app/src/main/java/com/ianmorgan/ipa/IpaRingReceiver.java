package com.ianmorgan.ipa;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.media.Ringtone;
import android.media.RingtoneManager;
import android.net.Uri;

// Idea 73 (Android side): the laptop web can ring this phone. The web sync
// triggers this broadcast; the phone plays its ringtone once so Ian can
// find it. Nothing is sent anywhere by this receiver — it only plays a
// sound on this phone. If the broadcast never arrives, the Settings entry
// says so honestly instead of claiming the phone will ring.
public final class IpaRingReceiver extends BroadcastReceiver {
    static final String ACTION_RING = "com.ianmorgan.ipa.RING";

    @Override public void onReceive(Context context, Intent intent) {
        if (intent == null || !ACTION_RING.equals(intent.getAction())) return;
        try {
            Uri tone = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE);
            Ringtone ringtone = RingtoneManager.getRingtone(context, tone);
            if (ringtone != null) ringtone.play();
        } catch (Exception ignored) { }
    }
}
