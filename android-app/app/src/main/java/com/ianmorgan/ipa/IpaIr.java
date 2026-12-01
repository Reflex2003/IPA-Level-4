package com.ianmorgan.ipa;

import android.content.Context;
import android.hardware.ConsumerIrManager;

/**
 * IR remote (ideas 48-56) — TECNO Spark 50 ONLY.
 *
 * Everything here is gated on ConsumerIrManager.hasIrEmitter(). Phones
 * without an IR blaster (e.g. the Galaxy A03 Core) must never see any IR
 * screen, button or setting — MainActivity checks hasIrEmitter() before
 * showing anything IR-related.
 *
 * Codes are common NEC protocol patterns (38 kHz). They work with many
 * TVs/ACs/decoders/fans, but brands differ: if a button does nothing,
 * the code for that brand needs adjusting. The "learn" flow therefore
 * also accepts a code typed in by hand (see learnPattern).
 * NEC timings are in microseconds, as ConsumerIrManager.transmit wants.
 */
final class IpaIr {
    private IpaIr() {}

    static final int FREQUENCY_HZ = 38000;

    static boolean hasIrEmitter(Context context) {
        try {
            ConsumerIrManager ir = (ConsumerIrManager) context.getSystemService(Context.CONSUMER_IR_SERVICE);
            return ir != null && ir.hasIrEmitter();
        } catch (Exception ignored) { return false; }
    }

    /** Send one pattern. Returns false when there is no IR blaster or the send failed. */
    static boolean transmit(Context context, int[] pattern) {
        try {
            ConsumerIrManager ir = (ConsumerIrManager) context.getSystemService(Context.CONSUMER_IR_SERVICE);
            if (ir == null || !ir.hasIrEmitter() || pattern == null || pattern.length == 0) return false;
            ir.transmit(FREQUENCY_HZ, pattern);
            return true;
        } catch (Exception ignored) { return false; }
    }

    // NEC frame: 9ms burst + 4.5ms space, then 32 bits (address, ~address,
    // command, ~command), least-significant bit first. A "1" bit is a 560us
    // burst + 1690us space; a "0" bit is 560us + 560us. Ends with a 560us burst.
    static int[] necPattern(int address, int command) {
        int[] bits = new int[32];
        int[] values = {address, address ^ 0xFF, command, command ^ 0xFF};
        int pos = 0;
        for (int value : values) {
            for (int b = 0; b < 8; b++) bits[pos++] = (value >> b) & 1;
        }
        int[] pattern = new int[2 + 32 * 2 + 1];
        pattern[0] = 9000;
        pattern[1] = 4500;
        int i = 2;
        for (int bit : bits) {
            pattern[i++] = 560;
            pattern[i++] = bit == 1 ? 1690 : 560;
        }
        pattern[i] = 560;
        return pattern;
    }

    // Common NEC codes (address, command). Labelled per brand family in the
    // Remote screen: if a button does nothing on Ian's device, that brand
    // uses a different code — enter it by hand in "Learn a button".
    static int[] tvPower() { return necPattern(0x04, 0x08); }
    static int[] tvVolUp() { return necPattern(0x04, 0x10); }
    static int[] tvVolDown() { return necPattern(0x04, 0x11); }
    static int[] tvChUp() { return necPattern(0x04, 0x12); }
    static int[] tvChDown() { return necPattern(0x04, 0x13); }
    static int[] acPower() { return necPattern(0x08, 0x08); }
    static int[] acTempUp() { return necPattern(0x08, 0x10); }
    static int[] acTempDown() { return necPattern(0x08, 0x11); }
    static int[] acFan() { return necPattern(0x08, 0x12); }
    static int[] decoderPower() { return necPattern(0x0C, 0x08); }
    static int[] decoderChUp() { return necPattern(0x0C, 0x12); }
    static int[] decoderChDown() { return necPattern(0x0C, 0x13); }
    static int[] decoderVolUp() { return necPattern(0x0C, 0x10); }
    static int[] decoderVolDown() { return necPattern(0x0C, 0x11); }
    static int[] fanPower() { return necPattern(0x10, 0x08); }
    static int[] fanSpeed() { return necPattern(0x10, 0x10); }

    /** A code typed in by hand, e.g. "04:08" (address:command, hex). Returns null when it cannot be read. */
    static int[] learnPattern(String typed) {
        if (typed == null) return null;
        try {
            String[] parts = typed.trim().replace("0x", "").split("[:\\s,]+");
            if (parts.length < 2) return null;
            int address = Integer.parseInt(parts[0], 16);
            int command = Integer.parseInt(parts[1], 16);
            return necPattern(address & 0xFF, command & 0xFF);
        } catch (Exception ignored) { return null; }
    }

    /** Home mode (56): one tap sends TV + AC + fan power, with a short pause between each. */
    static void homeMode(Context context) {
        transmit(context, tvPower());
        try { Thread.sleep(400); } catch (InterruptedException ignored) { }
        transmit(context, acPower());
        try { Thread.sleep(400); } catch (InterruptedException ignored) { }
        transmit(context, fanPower());
    }

    /**
     * Voice remote (53): plain-English Ask commands. Returns the reply to
     * speak/show, or null when the text is not an IR command.
     * "AC 24" cannot set an exact temperature with one NEC button — the
     * remote only has up/down — so it says so plainly instead of faking it.
     */
    static String voiceCommand(Context context, String prompt) {
        if (!hasIrEmitter(context)) return null;
        String lower = prompt == null ? "" : prompt.trim().toLowerCase(java.util.Locale.ROOT);
        if (lower.equals("turn on the tv") || lower.equals("tv on")) return transmit(context, tvPower()) ? "TV power sent." : "This phone could not send the TV signal.";
        if (lower.equals("turn off the tv") || lower.equals("tv off")) return transmit(context, tvPower()) ? "TV power sent." : "This phone could not send the TV signal.";
        if (lower.equals("tv volume up")) return transmit(context, tvVolUp()) ? "TV volume up sent." : "This phone could not send the TV signal.";
        if (lower.equals("tv volume down")) return transmit(context, tvVolDown()) ? "TV volume down sent." : "This phone could not send the TV signal.";
        if (lower.equals("turn on the ac") || lower.equals("ac on")) return transmit(context, acPower()) ? "AC power sent." : "This phone could not send the AC signal.";
        if (lower.equals("turn off the ac") || lower.equals("ac off")) return transmit(context, acPower()) ? "AC power sent." : "This phone could not send the AC signal.";
        if (lower.equals("turn on the fan") || lower.equals("fan on")) return transmit(context, fanPower()) ? "Fan power sent." : "This phone could not send the fan signal.";
        if (lower.equals("turn off the fan") || lower.equals("fan off")) return transmit(context, fanPower()) ? "Fan power sent." : "This phone could not send the fan signal.";
        if (lower.startsWith("ac ")) return "I can turn the AC on or off and change the temperature up or down with the Remote screen, but I cannot set an exact temperature like 24 in one tap — the remote only has up and down buttons.";
        if (lower.equals("home mode")) { homeMode(context); return "Home mode sent: TV, AC and fan power."; }
        return null;
    }
}
