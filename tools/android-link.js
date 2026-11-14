const { defaultRunAdb } = require('../src/services/status-service');
const { createAndroidTunnelService } = require('../src/services/android-tunnel-service');

const command = process.argv[2];
const port = Number.parseInt(process.env.IPA_PORT || '3114', 10);
const service = createAndroidTunnelService({ runAdb: defaultRunAdb, port });

(async () => {
  if (command !== 'link' && command !== 'unlink') {
    console.error('Use: npm run android:link  or  npm run android:unlink');
    console.error('Optional: set IPA_ADB_SERIAL to target a specific device when multiple are connected.');
    process.exitCode = 2;
    return;
  }
  try {
    const result = await service[command](process.env.IPA_ADB_SERIAL);
    console.log(result.message);
  } catch (error) {
    console.error(error.message || 'Android tunnel operation failed safely.');
    console.error('If multiple phones are connected, keep the intended one selected or set IPA_ADB_SERIAL.');
    process.exitCode = 1;
  }
})();
