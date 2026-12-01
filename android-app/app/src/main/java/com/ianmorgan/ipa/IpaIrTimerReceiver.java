package com.ianmorgan.ipa;

import android.app.AlarmManager;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

// IR timer (idea 54): turn a device off after N minutes. MainActivity sets
// an AlarmManager alarm that fires this receiver; the receiver sends the
// device's power signal once (power toggles the device, so the timer is
// "turn off after N minutes" only when the device is on — the Remote
// screen says so plainly).
public final class IpaIrTimerReceiver extends BroadcastReceiver {
    static final String ACTION_IR_OFF = "com.ianmorgan.ipa.IR_OFF";

    @Override public void onReceive(Context context, Intent intent) {
        if (intent == null || !ACTION_IR_OFF.equals(intent.getAction())) return;
        String device = intent.getStringExtra("device");
        if (device == null) return;
        int[] pattern;
        if ("ac".equals(device)) pattern = IpaIr.acPower();
        else if ("decoder".equals(device)) pattern = IpaIr.decoderPower();
        else if ("fan".equals(device)) pattern = IpaIr.fanPower();
        else pattern = IpaIr.tvPower();
        IpaIr.transmit(context, pattern);
    }

    static void scheduleOff(Context context, String device, long whenMillis) {
        AlarmManager manager = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (manager == null) return;
        Intent intent = new Intent(context, IpaIrTimerReceiver.class);
        intent.setAction(ACTION_IR_OFF);
        intent.putExtra("device", device);
        android.app.PendingIntent operation = android.app.PendingIntent.getBroadcast(context, device.hashCode(), intent, android.app.PendingIntent.FLAG_UPDATE_CURRENT | android.app.PendingIntent.FLAG_IMMUTABLE);
        manager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, whenMillis, operation);
    }
}
