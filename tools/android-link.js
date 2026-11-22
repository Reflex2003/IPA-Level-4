const { defaultRunAdb } = require('../src/services/status-service');
const { createAndroidTunnelService } = require('../src/services/android-tunnel-service');

const command = process.argv[2];
const port = Number.parseInt(process.env.IPA_PORT || '3114', 10);
const service = createAndroidTunnelService({ runAdb: defaultRunAdb, port });

(async () => {
  if (!['link', 'unlink', 'ollama-link', 'ollama-unlink'].includes(command)) {
    console.error('Use: npm run android:link, android:unlink, android:ollama:link, or android:ollama:unlink');
    console.error('Optional: set IPA_ADB_SERIAL to target a specific device when multiple are connected.');
    process.exitCode = 2;
    return;
  }
  try {
    const operation = { 'ollama-link': 'linkOllama', 'ollama-unlink': 'unlinkOllama' }[command] || command;
    const result = await service[operation](process.env.IPA_ADB_SERIAL);
    console.log(result.message);
  } catch (error) {
    console.error(error.message || 'Android tunnel operation failed safely.');
    console.error('If multiple phones are connected, keep the intended one selected or set IPA_ADB_SERIAL.');
    process.exitCode = 1;
  }
})();
