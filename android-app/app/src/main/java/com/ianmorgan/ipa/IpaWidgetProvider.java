package com.ianmorgan.ipa;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.widget.RemoteViews;

import java.util.List;

// Home-screen widget (item 25 + item 57 lock-screen widget): "Talk to IPA"
// plus the first task of the day, without opening the app. Tapping Talk
// opens Ask and starts listening; tapping anywhere else opens IPA. Verified
// 2026-12-01: the widget already shows the first task and Talk to IPA, so
// nothing was changed here — it is lock-screen-friendly (same small layout,
// no scrolling, no private detail beyond the first task) and whether Android
// lets it sit on the lock screen depends on the phone, not on IPA. The widget
// listening; tapping anywhere else opens IPA. The widget only reads the
// tasks already saved on this phone — it never sends anything anywhere.
public final class IpaWidgetProvider extends AppWidgetProvider {
    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        String firstTask = firstOpenTask(context);
        for (int id : ids) {
            RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_ipa);
            views.setTextViewText(R.id.widget_first_task, firstTask);
            Intent talk = new Intent(context, MainActivity.class);
            talk.setAction("com.ianmorgan.ipa.TALK");
            PendingIntent talkPending = PendingIntent.getActivity(context, 0, talk, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            views.setOnClickPendingIntent(R.id.widget_talk, talkPending);
            Intent open = new Intent(context, MainActivity.class);
            PendingIntent openPending = PendingIntent.getActivity(context, 1, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            views.setOnClickPendingIntent(R.id.widget_body, openPending);
            manager.updateAppWidget(id, views);
        }
    }

    // First task that is not done yet, newest first. Tasks are stored as
    // id|title|body|done|remind_at.
    private static String firstOpenTask(Context context) {
        try {
            LocalStore store = new LocalStore(context);
            try {
                List<String> tasks = store.listTasks();
                for (String row : tasks) {
                    String[] parts = row.split("\\|", -1);
                    if (parts.length >= 4 && "0".equals(parts[3]) && parts[1] != null && !parts[1].isBlank()) {
                        return "First task: " + parts[1];
                    }
                }
            } finally {
                store.close();
            }
        } catch (Exception ignored) {
            // Widget must never crash the home screen: fall through.
        }
        return "No tasks yet — open IPA to add one.";
    }
}
