const checkButton = document.querySelector('#check-device-info');
const laptopOs = document.querySelector('#laptop-os');
const nodeVersion = document.querySelector('#node-version');
const adbStatus = document.querySelector('#adb-status');
const deviceStatus = document.querySelector('#device-status');
const deviceMessage = document.querySelector('#device-message');
const deviceDetails = document.querySelector('#device-details');
const lastChecked = document.querySelector('#last-checked');
const requestNote = document.querySelector('#request-note');

function setStatus(element, state, label) {
  element.textContent = label;
  element.className = `status status--${state}`;
}

function formatCheckTime(isoTime) {
  return new Date(isoTime).toLocaleString();
}

function showInfo(info) {
  laptopOs.textContent = info.laptop.operatingSystem;
  nodeVersion.textContent = info.laptop.nodeJs;
  setStatus(adbStatus, info.laptop.adb.state, info.laptop.adb.label);
  setStatus(deviceStatus, info.androidNode.state, info.androidNode.label);
  deviceMessage.textContent = info.androidNode.message;

  if (info.androidNode.storage) {
    document.querySelector('#device-model').textContent = info.androidNode.model;
    document.querySelector('#android-version').textContent = info.androidNode.androidVersion;
    document.querySelector('#storage-total').textContent = info.androidNode.storage.total;
    document.querySelector('#storage-free').textContent = info.androidNode.storage.free;
    deviceDetails.hidden = false;
  } else {
    deviceDetails.hidden = true;
  }

  lastChecked.textContent = formatCheckTime(info.lastChecked);
}

checkButton.addEventListener('click', async () => {
  checkButton.disabled = true;
  setStatus(deviceStatus, 'neutral', 'Checking');
  deviceMessage.textContent = 'Checking the Android mobile node now.';
  requestNote.textContent = '';

  try {
    const response = await fetch('/api/device-info', { cache: 'no-store' });
    if (!response.ok) throw new Error('Device information request failed');
    showInfo(await response.json());
  } catch {
    setStatus(adbStatus, 'error', 'Error');
    setStatus(deviceStatus, 'error', 'Error');
    deviceMessage.textContent = 'The device information could not be checked. Try again.';
    requestNote.textContent = 'No device action was performed.';
  } finally {
    checkButton.disabled = false;
  }
});
