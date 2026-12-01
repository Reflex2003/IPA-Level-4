package com.ianmorgan.ipa;

import android.content.Context;
import android.content.SharedPreferences;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.pdf.PdfDocument;
import java.io.OutputStream;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.Date;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * Batch 4 helpers (items 28-37): habit learning, offline translation,
 * voice notes, study timer, money tracker, health log, emergency help,
 * guest mode, chat history and the monthly PDF report.
 *
 * Pure logic plus small Android helpers — no views are built here, so
 * MainActivity stays the only place that touches the screen. Money and
 * health records reuse the normal LocalStore kinds "money" and "health":
 * title = what it is, body = the number (money: "+500" in or "-200" out;
 * health: "7" hours, "2" glasses, "30" minutes).
 */
final class IpaBatch4 {
    private IpaBatch4() {}

    // ------------------------------------------------------------------
    // 28. IPA learns habits: which model Ian uses at which time of day.
    // Counted once a day per model, so a long chat does not skew it.
    // A suggestion is only ever shown — IPA never switches models alone.
    // ------------------------------------------------------------------
    static String timeBucket() {
        int hour = Calendar.getInstance().get(Calendar.HOUR_OF_DAY);
        if (hour < 12) return "morning";
        if (hour < 17) return "afternoon";
        if (hour < 21) return "evening";
        return "night";
    }

    static void recordModelUse(SharedPreferences prefs, String provider) {
        if (provider == null || provider.isBlank()) return;
        String today = new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date());
        String lastKey = "habit_last_" + provider;
        if (today.equals(prefs.getString(lastKey, ""))) return;
        String countKey = "habit_" + timeBucket() + "_" + provider;
        prefs.edit()
                .putString(lastKey, today)
                .putInt(countKey, prefs.getInt(countKey, 0) + 1)
                .apply();
    }

    /** The provider Ian uses most at this time of day, or null. Needs at
     * least 2 recorded days and must differ from the current provider. */
    static String suggestProvider(SharedPreferences prefs, String currentProvider) {
        String bucket = timeBucket();
        String best = null;
        int bestCount = 0;
        for (String provider : new String[]{"ollama", "openai", "gemini", "openrouter", "deepseek"}) {
            int count = prefs.getInt("habit_" + bucket + "_" + provider, 0);
            if (count > bestCount) { bestCount = count; best = provider; }
        }
        if (best == null || bestCount < 2 || best.equals(currentProvider)) return null;
        return best;
    }

    static String providerLabel(String provider) {
        if ("openai".equals(provider)) return "OpenAI (online)";
        if ("gemini".equals(provider)) return "Google Gemini (online)";
        if ("openrouter".equals(provider)) return "OpenRouter (online)";
        if ("deepseek".equals(provider)) return "DeepSeek (online)";
        if ("direct".equals(provider)) return "Direct model on this phone (GGUF)";
        return "Ollama (on this phone or laptop)";
    }

    // ------------------------------------------------------------------
    // 29. Offline translation: Swahili <-> English, from a small built-in
    // word list. This is basic word translation, not full AI translation —
    // the screen says so plainly. Unknown words are left as they are.
    // ------------------------------------------------------------------
    private static final String[][] WORDS = {
        {"mimi", "I"}, {"wewe", "you"}, {"yeye", "he/she"},
        {"sisi", "we"}, {"nyinyi", "you"}, {"wao", "they"},
        {"habari", "hello"}, {"mambo", "hello"}, {"asante", "thank you"},
        {"karibu", "welcome"}, {"pole", "sorry"}, {"tafadhali", "please"},
        {"ndiyo", "yes"}, {"hapana", "no"}, {"kweli", "really"},
        {"pesa", "money"}, {"kazi", "work"}, {"shule", "school"},
        {"nyumbani", "home"}, {"rafiki", "friend"}, {"chakula", "food"},
        {"maji", "water"}, {"simu", "phone"}, {"leo", "today"},
        {"kesho", "tomorrow"}, {"jana", "yesterday"}, {"sasa", "now"},
        {"nini", "what"}, {"wapi", "where"}, {"lini", "when"},
        {"nani", "who"}, {"kwannini", "why"}, {"jinsi", "how"},
        {"kubwa", "big"}, {"ndogo", "small"}, {"nzuri", "good"},
        {"mbaya", "bad"}, {"haraka", "fast"}, {"polepole", "slowly"},
        {"soma", "read"}, {"andika", "write"}, {"sikia", "listen"},
        {"angalia", "look"}, {"enda", "go"}, {"kuja", "come"},
        {"lala", "sleep"}, {"amka", "wake up"}, {"kula", "eat"},
        {"kunywa", "drink"}, {"penda", "love"}, {"taka", "want"},
        {"jua", "know"}, {"fanya", "do"}, {"sema", "say"},
        {"mtu", "person"}, {"watu", "people"}, {"mwalimu", "teacher"},
        {"mwanafunzi", "student"}, {"familia", "family"}, {"mama", "mother"},
        {"baba", "father"}, {"ndugu", "sibling"}, {"dada", "sister"},
        {"kaka", "brother"}, {"gari", "car"}, {"basi", "bus"},
        {"duka", "shop"}, {"soko", "market"}, {"hospitali", "hospital"},
        {"mwezi", "month"}, {"wiki", "week"}, {"siku", "day"},
        {"asubuhi", "morning"}, {"mchana", "afternoon"}, {"jioni", "evening"},
        {"usiku", "night"}, {"mvua", "rain"},
        {"baridi", "cold"}, {"joto", "hot"}, {"nguvu", "strength"},
        {"furaha", "happiness"}, {"huzuni", "sadness"}, {"amani", "peace"},
    };
    private static final String[][] PHRASES = {
        {"habari yako", "how are you"}, {"habari gani", "how are you"},
        {"asante sana", "thank you very much"}, {"karibu sana", "you are very welcome"},
        {"naomba", "please / I request"}, {"nina shida", "I have a problem"},
        {"nina kazi", "I have work"}, {"naenda shuleni", "I am going to school"},
        {"sasa hivi", "right now"}, {"kesho asubuhi", "tomorrow morning"},
        {"kwa heri", "goodbye"}, {"tutaonana", "see you later"},
        {"samahani", "excuse me"}, {"nisaidie", "help me"},
        {"bei gani", "how much does it cost"}, {"wapi ni", "where is"},
    };

    /** Returns {translated text, honest note}. swToEn = true means
     * Swahili -> English, false means English -> Swahili. */
    static String[] translate(String text, boolean swToEn) {
        String input = text == null ? "" : text.trim();
        if (input.isEmpty()) return new String[]{"", "Type something first."};
        Map<String, String> dict = new LinkedHashMap<>();
        for (String[] pair : WORDS) dict.put(swToEn ? pair[0] : pair[1].toLowerCase(Locale.ROOT), swToEn ? pair[1] : pair[0]);
        Map<String, String> phrases = new LinkedHashMap<>();
        for (String[] pair : PHRASES) phrases.put(swToEn ? pair[0] : pair[1].toLowerCase(Locale.ROOT), swToEn ? pair[1] : pair[0]);
        String lower = input.toLowerCase(Locale.ROOT);
        String worked = lower;
        for (Map.Entry<String, String> entry : phrases.entrySet()) {
            if (worked.contains(entry.getKey())) worked = worked.replace(entry.getKey(), entry.getValue());
        }
        String[] words = worked.split("\\s+");
        int known = 0;
        StringBuilder out = new StringBuilder();
        for (int i = 0; i < words.length; i++) {
            String word = words[i].replaceAll("^[^a-z']+|[^a-z']+$", "");
            String translated = dict.get(word);
            if (translated != null) known++;
            if (i > 0) out.append(' ');
            out.append(translated != null ? translated : words[i]);
        }
        String note = known == words.length
                ? "Basic offline translation — every word is in IPA's small word list."
                : "Basic offline translation — " + known + " of " + words.length + " words are in IPA's small word list. Words it does not know are left as they are.";
        return new String[]{out.toString(), note};
    }

    // ------------------------------------------------------------------
    // 31. Study timer: 25 minutes of study, 5 minutes of rest, 15 minutes
    // of study. The timer itself lives in MainActivity (CountDownTimer);
    // this only formats the time left.
    // ------------------------------------------------------------------
    static String formatRemaining(long millisLeft) {
        long totalSeconds = Math.max(0, millisLeft / 1000);
        return String.format(Locale.US, "%02d:%02d", totalSeconds / 60, totalSeconds % 60);
    }

    // ------------------------------------------------------------------
    // 32. Money tracker: manual entries only — no bank connection.
    // Records: kind "money", title = what it was, body = "+500" (money in)
    // or "-200" (money out). Returns {in, out, balance}.
    // ------------------------------------------------------------------
    static long[] moneyTotals(List<String> records) {
        long in = 0;
        long out = 0;
        for (String record : records) {
            String[] parts = record.split("\\|", 4);
            if (parts.length < 3) continue;
            try {
                long amount = Long.parseLong(parts[2].trim().replace(",", ""));
                if (amount >= 0) in += amount; else out += -amount;
            } catch (NumberFormatException ignored) { }
        }
        return new long[]{in, out, in - out};
    }

    static String moneySummary(List<String> records) {
        long[] totals = moneyTotals(records);
        return "Money in: " + totals[0] + "  ·  Money out: " + totals[1] + "  ·  Left: " + totals[2]
                + "\n" + records.size() + (records.size() == 1 ? " entry" : " entries")
                + ". Typed in by you — IPA is not connected to any bank.";
    }

    // ------------------------------------------------------------------
    // 33. Health log: manual entries only, no health claims.
    // Records: kind "health", title = Sleep / Water / Exercise,
    // body = the number (hours, glasses, minutes) plus an optional note.
    // ------------------------------------------------------------------
    static String healthSummary(List<String> records) {
        String sleep = "not logged yet";
        String exercise = "not logged yet";
        int water = 0;
        for (String record : records) {
            String[] parts = record.split("\\|", 4);
            if (parts.length < 3) continue;
            String kind = parts[1].trim();
            String value = parts[2].trim().split("\\s+")[0];
            if ("Sleep".equals(kind)) sleep = value + " hours";
            else if ("Exercise".equals(kind)) exercise = value + " minutes";
            else if ("Water".equals(kind)) {
                try { water += Integer.parseInt(value); } catch (NumberFormatException ignored) { }
            }
        }
        return "Latest sleep: " + sleep + "\nWater logged: " + water + " glasses\nLatest exercise: " + exercise
                + "\nTyped in by you. IPA does not give health advice.";
    }

    // ------------------------------------------------------------------
    // 34. Emergency help: the contact is Ian's own choice, saved in
    // Settings. Nothing is ever sent by itself — the button opens a text
    // message Ian can read and send, or the dialer to call.
    // ------------------------------------------------------------------
    static String emergencyText() {
        return "This is Ian. I need help. Please call me as soon as you can.";
    }

    // ------------------------------------------------------------------
    // 35. Guest mode: hides Memory, Tasks and My life from anyone else
    // holding the phone. Turning it off needs the 4-digit code Ian sets
    // in Settings. It hides things — it does not lock the phone.
    // ------------------------------------------------------------------
    static boolean isGuestMode(SharedPreferences prefs) {
        return prefs.getBoolean("guestMode", false);
    }

    static boolean guestCodeSet(SharedPreferences prefs) {
        return !prefs.getString("guestCode", "").isBlank();
    }

    // ------------------------------------------------------------------
    // 36. Chat history: the Ask chat is saved on this phone so Ian can
    // come back and continue where he left off. One "chat" record holds
    // the whole thread, joined with the unit separator. Never crashes
    // the chat if saving fails.
    // ------------------------------------------------------------------
    private static final String CHAT_SEP = "\u001e";

    static void saveChatHistory(LocalStore store, List<String> transcriptLines) {
        try {
            for (String record : store.list("chat")) {
                String[] parts = record.split("\\|", 4);
                store.remove(Long.parseLong(parts[0]));
            }
            if (!transcriptLines.isEmpty()) {
                store.add("chat", "Chat history", String.join(CHAT_SEP, transcriptLines));
            }
        } catch (Exception ignored) { }
    }

    static List<String> loadChatHistory(LocalStore store) {
        List<String> lines = new ArrayList<>();
        try {
            for (String record : store.list("chat")) {
                String[] parts = record.split("\\|", 4);
                if (parts.length < 3 || parts[2].isBlank()) continue;
                for (String line : parts[2].split(CHAT_SEP, -1)) {
                    if (!line.isBlank()) lines.add(line);
                }
            }
        } catch (Exception ignored) { }
        return lines;
    }

    // ------------------------------------------------------------------
    // 37. Monthly report (PDF): memories, tasks, money and health as one
    // simple report. Written with Android's built-in PDF writer — no
    // extra library, no cloud. Latest 50 of each, labelled as such.
    // ------------------------------------------------------------------
    static void writeMonthlyPdf(OutputStream out, List<String> memories, List<String> tasks,
                                List<String> money, List<String> health, String monthLabel) throws Exception {
        PdfDocument pdf = new PdfDocument();
        Paint paint = new Paint();
        Paint titlePaint = new Paint();
        titlePaint.setColor(Color.BLACK);
        titlePaint.setTextSize(20);
        titlePaint.setFakeBoldText(true);
        paint.setColor(Color.BLACK);
        paint.setTextSize(12);
        int pageWidth = 595;
        int pageHeight = 842;
        int margin = 48;
        int y = margin;
        int pageNumber = 1;
        PdfDocument.PageInfo info = new PdfDocument.PageInfo.Builder(pageWidth, pageHeight, pageNumber).create();
        PdfDocument.Page page = pdf.startPage(info);
        Canvas canvas = page.getCanvas();
        canvas.drawText("IPA — Monthly report", margin, y, titlePaint);
        y += 28;
        canvas.drawText(monthLabel, margin, y, paint);
        y += 24;
        canvas.drawText("Made on this phone. Memories, tasks, money and health, as saved by you.", margin, y, paint);
        y += 30;
        String[][] sections = {
            {"Memories (" + memories.size() + ", latest 50)", joinTitles(memories)},
            {"Tasks (" + tasks.size() + ", latest 50)", joinTitles(tasks)},
            {"Money", moneySummary(money)},
            {"Health", healthSummary(health)},
        };
        for (String[] section : sections) {
            if (y > pageHeight - 120) {
                pdf.finishPage(page);
                pageNumber++;
                info = new PdfDocument.PageInfo.Builder(pageWidth, pageHeight, pageNumber).create();
                page = pdf.startPage(info);
                canvas = page.getCanvas();
                y = margin;
            }
            paint.setFakeBoldText(true);
            canvas.drawText(section[0], margin, y, paint);
            paint.setFakeBoldText(false);
            y += 20;
            for (String line : wrapText(section[1], 88)) {
                if (y > pageHeight - 60) {
                    pdf.finishPage(page);
                    pageNumber++;
                    info = new PdfDocument.PageInfo.Builder(pageWidth, pageHeight, pageNumber).create();
                    page = pdf.startPage(info);
                    canvas = page.getCanvas();
                    y = margin;
                }
                canvas.drawText(line, margin, y, paint);
                y += 17;
            }
            y += 14;
        }
        pdf.finishPage(page);
        pdf.writeTo(out);
        pdf.close();
    }

    private static String joinTitles(List<String> records) {
        if (records.isEmpty()) return "Nothing saved.";
        StringBuilder out = new StringBuilder();
        for (String record : records) {
            String[] parts = record.split("\\|", 4);
            if (out.length() > 0) out.append('\n');
            out.append("· ").append(parts.length > 1 ? parts[1] : "Item");
            if (parts.length > 2 && !parts[2].isBlank()) out.append(" — ").append(parts[2]);
        }
        return out.toString();
    }

    private static List<String> wrapText(String text, int width) {
        List<String> lines = new ArrayList<>();
        for (String paragraph : text.split("\n", -1)) {
            String rest = paragraph;
            while (rest.length() > width) {
                int cut = rest.lastIndexOf(' ', width);
                if (cut <= 0) cut = width;
                lines.add(rest.substring(0, cut));
                rest = rest.substring(cut).trim();
            }
            lines.add(rest);
        }
        return lines;
    }
}
