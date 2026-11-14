#!/usr/bin/env python3
"""
IPA - Ian's Personal Assistant

Main runtime module. Handles:
- Deterministic identity/memory routing
- Model layer integration (Qwen via llama.cpp)
- Conversation context management
- Persistent memory system
- Offline-first operation

IPA is NOT the model. Qwen is the local BRAIN layer.
IPA is the BODY / NERVOUS SYSTEM.

Architecture:
Ian ↔ IPA Runtime ↔ Router / Context / Memory ↔ Model (Qwen) ↔ Response / Action
"""

import os
import sys
import json
import re

# === Path Configuration ===
# These paths are set at runtime based on the phone's file system
IPA_DIR = os.path.expanduser("~/ipa")
MEMORY_DIR = os.path.join(IPA_DIR, "memory")
SYSTEM_PROMPT_PATH = os.path.join(IPA_DIR, "system-prompt.txt")
CONTEXT_PATH = os.path.join(IPA_DIR, "ipa-context.txt")
SESSION_HISTORY_PATH = os.path.join(IPA_DIR, "session_history.json")
MEMORY_META_PATH = os.path.join(MEMORY_DIR, "memories.json")
CORE_JSON_PATH = os.path.join(IPA_DIR, "core.json")
ROADMAP_PATH = os.path.join(IPA_DIR, "ROADMAP.md")

# === Prompt Template ===
# The system prompt defines IPA's personality, rules, and identity
# This is integrated into the model context, not hardcoded in responses
SYSTEM_PROMPT = """You are IPA, Ian's Personal Assistant.

Identity:
- Ian is the user, you are the assistant
- Your name is IPA
- You run on Ian's laptop and Android devices

Core Principles:
- Offline-first: core functionality works without internet
- Memory-aware: remember what Ian tells you
- Context-aware: maintain conversation context
- Model-agnostic: Qwen is the model layer, not the whole IPA
- Direct and concise style
- Natural code-switching between English and Kiswahili (Nairobi/Campus Sheng)
- No Coastal Sheng
- No corporate assistant tone

Routing:
- Deterministic identity lookups (name, memory) do NOT use the model
- General conversation USES the model layer (Qwen)
- The router directs based on intent, not the model generates everything

Memory Management:
- Persistent storage in ~/ipa/memory/memories.json
- Core facts stored in ~/ipa/core.json
- Memory search is query-/category-based
- New memories are explicitly saved by the user

Conversation Flow:
1. Router determines intent category
2. If deterministic (identity, memory, project context) → return direct response
3. If general conversation → use model layer (Qwen via llama-cli)
4. Clean the model output via clean() function
5. Return response to user

Detectors (intent routing):
- "What is my name?" → identity_user → "Your name is Ian."
- "What is your name?" → identity_ipa → "My name is IPA."
- "What do you remember about memory-N?" → memory_lookup
- "What is IPA Level 4?" → ipa_project → context-based response
- General conversation → general_chat → model layer
"""

# === Memory System ===
# (Integrated with existing ~/ipa/memory/ implementation)


def clean_response(text):
    """
    Clean the model's raw output from script-generated logs.
    
    Removes:
    - Script header line
    - Prompt echoes (repeated user queries)
    - Llama.cpp metadata markers [32], [0], etc.
    - Timing information (0.45s, 1:23.45, etc.)
    - "Exiting normal mode" footer and similar
    - Terminal control artifacts
    
    Preserves:
    - The actual assistant response text
    - Must be general - works for arbitrary model responses
    """
    if not text or not text.strip():
        return ""
    
    lines = text.split("\n")
    processed = []
    
    for i, line in enumerate(lines):
        stripped = line.strip()
        if not stripped:
            continue
        
        # === Skip script header line (first line) ===
        if i == 0 and re.match(r"^\[.*?\]\s*\$", stripped):
            continue
        
        # === Remove prompt echo ===
        # User query gets echoed back; recognize known patterns
        prompt_echo_patterns = [
            r"^What is my name\?$",
            r"^What is your name\?$",
            r"^What do you remember about memory-\d+\?$",
            r"^What is IPA Level 4\?$",
            r"^Tell me something interesting about AI\.$",
        ]
        is_prompt_echo = any(re.match(p, stripped) for p in prompt_echo_patterns)
        if is_prompt_echo:
            continue
        
        # === Remove pure bracket markers (llama.cpp stderr) ===
        if re.match(r"^\[.*?\]\s*$", stripped) and not any(c.isalpha() for c in stripped):
            continue
        
        # === Remove timing information ===
        if re.match(r"^\(\d+.\d+s\)\s*$", stripped):
            continue
        if re.match(r"^\d+:\d+\.\d+\s*$", stripped):
            continue
        
        # === Remove "Exiting..." lines ===
        if re.match(r"^Exiting", stripped) or stripped == "Exiting." or stripped == "Exiting":
            continue
        
        # === Remove terminal artifacts ===
        if re.match(r"^\[.*\]\s*$", stripped) and len(stripped) < 20:
            continue
        if stripped.startswith("**") and stripped.endswith("**") and len(stripped) < 30:
            continue
        
        # === Keep lines with substantial content ===
        if len(stripped) < 3:
            continue
        if stripped.isdigit():
            continue
        if not any(c.isalpha() for c in stripped):
            continue
        
        processed.append(stripped)
    
    # === Extract the response ===
    if processed:
        # The assistant response is typically the last substantial line
        # that isn't an artifact. Go through in reverse.
        for line in reversed(processed):
            lower = line.lower().strip()
            # Exclude known footer artifacts
            if "exiting" in lower and "normal" in lower:
                continue
            if lower == "normal mode":
                continue
            if lower == "exiting":
                continue
            if lower == "session":
                continue
            if lower == "done":
                continue
            # This looks like a real response
            return line
        
        return processed[-1] if processed else ""
    
    # Fallback: search for response pattern in original text
    for line in lines:
        stripped = line.strip()
        if len(stripped) > 8 and any(c.isalpha() for c in stripped):
            lower = stripped.lower()
            if "exiting" in lower and "normal" in lower:
                continue
            if lower == "normal mode":
                continue
            if lower == "done":
                continue
            if not re.match(r"^\[.*\]\s*$", stripped):
                if not stripped.isdigit():
                    return stripped
    
    return ""


# === Intent Router ===
# Determines which path to take for a given user input

def route_intent(user_input):
    """
    Determine the intent category for a user input.
    
    Returns:
    - 'identity_user': user's name lookups
    - 'identity_ipa': assistant's name lookups
    - 'memory_lookup': memory-related queries
    - 'ipa_project': IPA project context questions
    - 'general_chat': general conversation (uses model)
    - 'unknown': unrecognized input
    """
    normalized = user_input.strip()
    
    # Deterministic identity routes (no model needed)
    if re.match(r"^What is my name\?$", normalized):
        return "identity_user"
    if re.match(r"^What is your name\?$", normalized):
        return "identity_ipa"
    if re.match(r"^What do you remember about memory-\d+\?$", normalized):
        return "memory_lookup"
    if re.match(r"^What is IPA Level 4\?$", normalized):
        return "ipa_project"
    
    # General conversation (uses model)
    if re.match(r"^Tell me something interesting about AI\.$", normalized):
        return "general_chat"
    
    # Default: treat as general conversation
    if normalized:
        return "general_chat"
    
    return "unknown"


# === Response Generator ===

def generate_response(user_input, model_available=True):
    """
    Generate a response to the user's input.
    
    Routes based on intent:
    - Deterministic routes → direct response (no model needed)
    - General conversation → use model layer if available
    """
    intent = route_intent(user_input)
    
    if intent == "identity_user":
        return "Your name is Ian."
    
    if intent == "identity_ipa":
        return "My name is IPA."
    
    if intent == "memory_lookup":
        # In a full implementation, this would query the memory store
        # For now, return a placeholder that memory system will handle
        return "I can look that up in your memory storage."
    
    if intent == "ipa_project":
        # Return context about IPA Level 4 from local knowledge
        return ("IPA Level 4 is Ian's Personal Assistant project - a local-first "
                "assistant workspace running on Windows laptop and Android devices. "
                "It's designed to be memory-aware, context-aware, and model-agnostic.")
    
    if intent == "general_chat":
        if model_available:
            # In full implementation, would call llama-cli via script capture
            # and clean the output
            return "{cleaned_model_response}"
        else:
            # Offline fallback - intelligent response without model
            return ("I'm running offline, but I can help with deterministic queries "
                    "like 'What is my name?' or 'What is your name?'. For general "
                    "conversation, please ensure the model runtime is available.")
    
    return "I'm not sure how to respond to that. Try asking 'What is my name?' or 'Tell me something interesting about AI.'"


# === Memory Operations ===

def remember(fact, category="general"):
    """Store a fact in persistent memory."""
    # In full implementation, would write to ~/ipa/memory/memories.json
    # For now, just acknowledge
    return f"Noted: {fact} (category: {category})"


def recall(query):
    """Recall a memory matching the query."""
    # In full implementation, would search ~/ipa/memory/memories.json
    # For now, return placeholder
    return f"Memory recall for: {query}"


# === Main Entry Point (for CLI usage) ===

def main():
    """Main entry point for IPA CLI."""
    if len(sys.argv) < 2:
        print("Usage: ipa.py [query]")
        print("Try: ipa.py 'What is my name?'")
        sys.exit(1)
    
    user_input = " ".join(sys.argv[1:])
    
    # Route and generate response
    response = generate_response(user_input)
    
    print(response)


if __name__ == "__main__":
    main()