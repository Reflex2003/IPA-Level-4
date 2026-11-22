# Model Providers

IPA uses one Model Manager for local and cloud providers. Model records contain provider/model names, endpoints, capability metadata, task preferences, and availability, but never API-key values. On Windows, keys entered in Intelligence → Models are saved separately with Windows DPAPI. `OPENAI_API_KEY` and `GEMINI_API_KEY` can supply server-side fallback keys. Keys are never returned to the browser.

## Ollama

On the laptop, install and start Ollama, then add a model with provider **Ollama**. The default endpoint is `http://127.0.0.1:11434`. Use **Discover provider models**, choose the exact Ollama model identifier, save, then use **Test connection**.

For Qwen3:4b on a phone over USB, start Ollama on the phone with its local API on port 11434, connect the USB cable, and approve Android debugging if prompted. In **Intelligence → Models**, choose **Connect phone Ollama over USB**. IPA forwards the phone-local API to laptop localhost and fills in `http://127.0.0.1:11435`; enter the exact model identifier, save, and test the connection. Use **Disconnect phone Ollama** when finished. This is separate from the reverse tunnel used for the phone's browser. The helper commands `npm run android:ollama:link` and `npm run android:ollama:unlink` are also available. Alternatively, use a private-LAN endpoint with the explicit trust option; plain HTTP is unencrypted, so do not expose it to public Wi-Fi or the Internet.

## OpenAI and Gemini

Choose the provider, enter its provider model ID, and paste the API key into the password field. The key is saved server-side and then cleared from the form. Use **Test connection** before selecting it in chat. OpenAI calls use the Responses API. Gemini can optionally use Google Search grounding. Model selection alone does not send content; each cloud message requires checking the remote-consent box.

## Routing and limitations

IPA prefers an available local Ollama model. Per-task model routes can select a preferred configured model. Cloud selection is rejected unless remote processing is explicitly allowed for that request. Optional fallback stays within the selected local/cloud provider class. Personal memory is excluded by default; an off-by-default per-message control can add relevant non-sensitive saved entries. Image input, streaming, embeddings, and model-requested tool execution are not implemented; the UI labels these checkboxes as metadata and does not execute requested functions or OS actions.

Troubleshooting: confirm the provider is enabled, check endpoint reachability from the laptop, verify the model ID exactly, check the API key locally without pasting it into chat, and use **Test connection**. Error text is intentionally sanitized. For phone Ollama, also verify Android networking/binding and Windows firewall access for the laptop.
