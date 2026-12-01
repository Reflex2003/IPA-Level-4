package com.ianmorgan.ipa;

import android.Manifest;
import android.app.AlarmManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;
import androidx.core.app.NotificationCompat;

// Reminders: the alarm clock for tasks. When a task's time comes, Android
// wakes this receiver, which shows a pop-up reminder. If Android has not
// allowed pop-up reminders (Android 13+ needs the notification permission),
// nothing is shown and the reminder stays in Tasks for IPA to show in the
// app instead — never a silent failure. After a reboot, the alarms are set
// again from the saved tasks.
public final class ReminderReceiver extends BroadcastReceiver {
    static final String CHANNEL_ID = "ipa-reminders";
    static final String EXTRA_TASK_ID = "task_id";
    static final String ACTION_REMIND = "com.ianmorgan.ipa.REMIND";

    @Override public void onReceive(Context context, Intent intent) {
        if (intent != null && Intent.ACTION_BOOT_COMPLETED.equals(intent.getAction())) { rescheduleAll(context); return; }
        LocalStore store = new LocalStore(context);
        try {
            long taskId = intent == null ? -1 : intent.getLongExtra(EXTRA_TASK_ID, -1);
            if (taskId >= 0) {
                String record = store.taskById(taskId);
                if (record != null) {
                    String[] parts = record.split("\\|", 5);
                    boolean done = parts.length > 3 && "1".equals(parts[3]);
                    long remindAt = parts.length > 4 ? Long.parseLong(parts[4]) : 0;
                    if (!done && remindAt > 0 && notificationsAllowed(context)) {
                        notifyTask(context, taskId, parts.length > 1 ? parts[1] : "Reminder");
                        store.setRemindAt(taskId, 0);
                    }
                }
            }
            // Sweep any other reminders whose time has passed (for example
            // after a reboot, before the alarms were set again). A reminder
            // is only cleared once it has actually popped up.
            for (String due : store.dueReminders(System.currentTimeMillis())) {
                String[] parts = due.split("\\|", 3);
                long id = Long.parseLong(parts[0]);
                if (notificationsAllowed(context)) {
                    notifyTask(context, id, parts.length > 1 ? parts[1] : "Reminder");
                    store.setRemindAt(id, 0);
                }
            }
        } finally { store.close(); }
    }

    static boolean notificationsAllowed(Context context) {
        if (Build.VERSION.SDK_INT < 33) return true;
        return context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED;
    }

    static void schedule(Context context, long taskId, String title, long whenMillis) {
        AlarmManager manager = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (manager == null) return;
        PendingIntent operation = pendingIntent(context, taskId, title);
        if (Build.VERSION.SDK_INT >= 31 && manager.canScheduleExactAlarms()) manager.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, whenMillis, operation);
        else manager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, whenMillis, operation);
    }

    static void cancel(Context context, long taskId) {
        AlarmManager manager = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (manager != null) manager.cancel(pendingIntent(context, taskId, ""));
    }

    static void rescheduleAll(Context context) {
        LocalStore store = new LocalStore(context);
        try {
            long now = System.currentTimeMillis();
            for (String line : store.listPendingReminders()) {
                String[] parts = line.split("\\|", 3);
                long id = Long.parseLong(parts[0]);
                long when = Long.parseLong(parts[2]);
                if (when > now) schedule(context, id, parts.length > 1 ? parts[1] : "Reminder", when);
            }
        } finally { store.close(); }
    }

    static void notifyTask(Context context, long taskId, String title) {
        ensureChannel(context);
        Intent open = new Intent(context, MainActivity.class);
        open.setAction(Intent.ACTION_MAIN); open.addCategory(Intent.CATEGORY_LAUNCHER);
        open.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent tap = PendingIntent.getActivity(context, 0, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        android.app.Notification notification = new NotificationCompat.Builder(context, CHANNEL_ID)
                .setSmallIcon(android.R.drawable.ic_dialog_info)
                .setContentTitle("IPA reminder")
                .setContentText(title)
                .setContentIntent(tap)
                .setAutoCancel(true)
                .build();
        NotificationManager manager = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (manager != null) manager.notify((int) taskId, notification);
    }

    private static void ensureChannel(Context context) {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager manager = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (manager == null || manager.getNotificationChannel(CHANNEL_ID) != null) return;
        NotificationChannel channel = new NotificationChannel(CHANNEL_ID, "IPA reminders", NotificationManager.IMPORTANCE_DEFAULT);
        channel.setDescription("Reminders you asked IPA to show at a time you picked.");
        manager.createNotificationChannel(channel);
    }

    private static PendingIntent pendingIntent(Context context, long taskId, String title) {
        Intent intent = new Intent(context, ReminderReceiver.class);
        intent.setAction(ACTION_REMIND);
        intent.putExtra(EXTRA_TASK_ID, taskId);
        intent.putExtra("title", title);
        return PendingIntent.getBroadcast(context, (int) taskId, intent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }
}
