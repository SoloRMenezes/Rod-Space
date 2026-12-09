window.__rodSpaceMacApp = window.__rodSpaceMacApp ||
  (location.hostname === '127.0.0.1' && location.port === '47322');
window.offlineDownloads = new Map();
window.offlineOnly = !navigator.onLine;

let offlineWorker;
let offlineBusy = null;
let offlineProgress = 0;
let offlineStatusTimer;
const offlineQueue = new Map();
const offlineIconPaths = {
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/>',
  check: '<path d="m20 6-11 11-5-5"/>',
  clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  refresh: '<path d="M20 7v5h-5"/><path d="M4 17v-5h5"/><path d="M5.6 9a7 7 0 0 1 11.6-2L20 12M4 12l2.8 5a7 7 0 0 0 11.6-2"/>',
  loader: '<path d="M12 2v4"/><path d="M12 18v4"/><path d="m4.93 4.93 2.83 2.83"/><path d="m16.24 16.24 2.83 2.83"/><path d="M2 12h4"/><path d="M18 12h4"/><path d="m4.93 19.07 2.83-2.83"/><path d="m16.24 7.76 2.83-2.83"/>'
};
function offlineIcon(name) { return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${offlineIconPaths[name]}</svg>`; }

function sortedOfflineQueue() {
  return [...offlineQueue.values()].sort((a, b) => {
    if (a.action !== b.action) return a.action === 'offload' ? -1 : 1;
    return (OFFLINE_CATALOG[a.id]?.bytes || 0) - (OFFLINE_CATALOG[b.id]?.bytes || 0);
  });
}

window.offlineCardHTML = id => {
  const game = OFFLINE_CATALOG[id];
  if (!game) return '';
  const saved = offlineDownloads.get(id);
  const busy = offlineBusy?.id === id;
  const canCancel = busy && offlineBusy.action === 'download';
  const queue = sortedOfflineQueue();
  const queuedIndex = queue.findIndex(item => item.id === id);
  const queued = queuedIndex >= 0;
  const label = busy
    ? `${offlineBusy.action === 'offload' ? 'Removing' : `Downloading ${offlineProgress}%`}…`
    : queued ? `Queued #${queuedIndex + 1}` : saved ? 'Remove offline copy' : 'Download game';
  const disabled = !offlineWorker || busy;
  const hint = queued ? 'Click to remove from the queue' : saved ? 'Remove offline copy' : 'Add to download queue';
  const needsUpdate = saved && saved.version !== game.version && !queued && !busy;
  const icon = busy ? 'loader' : queued ? 'clock' : needsUpdate ? 'refresh' : saved ? 'check' : 'download';
  const action = needsUpdate ? 'Update game' : label;
  const actionAttribute = needsUpdate ? `data-offline-update="${id}"` : `data-offline-id="${id}"`;
  return `<span class="rs-download-controls"><button type="button" class="rs-card-download${saved ? ' is-saved' : ''}${busy ? ' is-busy' : ''}" ${actionAttribute} data-offline-game="${id}" data-offline-icon="${icon}" ${disabled ? 'disabled' : ''} title="${needsUpdate ? action : hint}" aria-label="${action}" aria-pressed="${Boolean(saved)}">${offlineIcon(icon)}</button><button type="button" class="rs-download-cancel" data-offline-cancel="${id}" aria-label="Cancel ${game.name} download" title="Cancel download" ${canCancel || queued ? '' : 'hidden'}>×</button></span>`;
};

function bulkIds(button) {
  return button.dataset.offlineAll === 'party'
    ? (window.partyOfflineIds || [])
    : Object.keys(OFFLINE_CATALOG);
}

function refreshOfflineBulkButtons() {
  document.querySelectorAll('[data-offline-all]').forEach(button => {
    const ids = bulkIds(button).filter(id => OFFLINE_CATALOG[id]);
    const remaining = ids.filter(id => !offlineDownloads.has(id) || offlineDownloads.get(id).version !== OFFLINE_CATALOG[id].version).length;
    button.disabled = !offlineWorker || !remaining;
    button.textContent = remaining ? `↓ Download all (${remaining})` : '✓ All downloaded';
  });
}

function offlineRefresh() {
  document.querySelectorAll('[data-offline-game]').forEach(button => {
    const id = button.dataset.offlineGame;
    const saved = offlineDownloads.get(id);
    const busy = offlineBusy?.id === id;
    const queued = offlineQueue.has(id);
    const canCancel = busy && offlineBusy.action === 'download';
    const cancelButton = button.parentElement?.querySelector(`[data-offline-cancel="${id}"]`);
    if (cancelButton) {
      cancelButton.hidden = !canCancel && !queued;
      cancelButton.disabled = !offlineWorker || Boolean(offlineBusy?.cancelRequested);
      cancelButton.title = busy ? 'Cancel active download' : 'Remove from download queue';
    }
    const game = OFFLINE_CATALOG[id];
    if (!game) return;
    if (cancelButton) cancelButton.setAttribute('aria-label', `${busy ? 'Cancel' : 'Remove'} ${game.name} download`);
    const needsUpdate = saved && saved.version !== game.version && !queued && !busy;
    const icon = busy ? 'loader' : queued ? 'clock' : needsUpdate ? 'refresh' : saved ? 'check' : 'download';
    const label = busy ? `${offlineBusy.action === 'offload' ? 'Removing' : `Downloading ${offlineProgress}%`}…` : queued ? 'Queued' : needsUpdate ? 'Update game' : saved ? 'Remove offline copy' : 'Download game';
    button.classList.toggle('is-saved', Boolean(saved));
    button.classList.toggle('is-busy', Boolean(busy));
    button.setAttribute('aria-label', label);
    button.setAttribute('aria-pressed', String(Boolean(saved)));
    button.title = queued ? 'Click to remove from the queue' : saved ? 'Remove offline copy' : 'Add to queue';
    if (needsUpdate) button.dataset.offlineUpdate = id; else delete button.dataset.offlineUpdate;
    button.dataset.offlineId = id;
    button.disabled = !offlineWorker || Boolean(busy);
    if (button.dataset.offlineIcon !== icon) {
      button.dataset.offlineIcon = icon;
      button.innerHTML = offlineIcon(icon);
    }
  });
  if (offlineOnly) window.refreshOfflineCards?.();
  refreshOfflineBulkButtons();
}

function offlineCall(action, id, onProgress) {
  return new Promise((resolve, reject) => {
    const channel = new MessageChannel();
    channel.port1.onmessage = ({data}) => {
    if (data.progress !== undefined) { onProgress?.(data.progress); return; }
      channel.port1.close();
      if (data.error) reject(Error(data.error));
      else resolve(data.cancelled ? {cancelled: true, items: data.items} : data.items);
    };
    offlineWorker.postMessage({action, id}, [channel.port2]);
  });
}

function updateOfflineStatus(message) {
  clearTimeout(offlineStatusTimer);
  const waiting = offlineQueue.size;
  document.getElementById('offline-status').textContent = message + (waiting ? ` · ${waiting} queued` : '');
}

function showOfflineResult(message) {
  updateOfflineStatus(message);
  offlineStatusTimer = setTimeout(() => {
    if (!offlineBusy && !offlineQueue.size) document.getElementById('offline-status').textContent = '';
  }, 5000);
}

async function processOfflineQueue() {
  if (offlineBusy || !offlineWorker) return;
  const next = sortedOfflineQueue()[0];
  if (!next) return;
  offlineQueue.delete(next.id);
  offlineBusy = next;
  offlineProgress = 0;
  offlineRefresh();
  updateOfflineStatus(next.action === 'offload' ? `Removing ${OFFLINE_CATALOG[next.id].name}…` : `Downloading ${OFFLINE_CATALOG[next.id].name}…`);
  try {
    const result = await offlineCall(next.action, next.id, progress => {
      offlineProgress = progress;
      updateOfflineStatus(`Downloading ${OFFLINE_CATALOG[next.id].name} · ${progress}%`);
      offlineRefresh();
    });
    offlineDownloads = new Map((result?.items || result).map(item => [item.id, item]));
    if (next.action === 'download') navigator.storage?.persist?.().catch(() => {});
    window.dispatchEvent(new Event('rodspace-offline-updated'));
    if (result?.cancelled) {
      showOfflineResult(`${OFFLINE_CATALOG[next.id].name} download cancelled.`);
      return;
    }
    showOfflineResult(next.action === 'offload'
      ? `${OFFLINE_CATALOG[next.id].name} removed from offline games.`
      : `✓ ${OFFLINE_CATALOG[next.id].name} downloaded for offline play.`);
  } catch (error) {
    showOfflineResult(`Download failed: ${error.message}`);
  } finally {
    offlineBusy = null;
    offlineProgress = 0;
    offlineRefresh();
    processOfflineQueue();
  }
}

window.offlineDownloadAll = ids => {
  if (!offlineWorker) {
    showOfflineResult('Offline downloads are still getting ready. Try again in a moment.');
    return;
  }
  if (!navigator.onLine) {
    showOfflineResult('Connect to the internet to download games.');
    return;
  }
  const pending = (ids || Object.keys(OFFLINE_CATALOG)).filter(id =>
    OFFLINE_CATALOG[id] && (!offlineDownloads.has(id) || offlineDownloads.get(id).version !== OFFLINE_CATALOG[id].version)
  );
  if (!pending.length) {
    showOfflineResult('All of these games are already downloaded.');
    return;
  }
  pending.forEach(id => offlineQueue.set(id, {id, action: 'download'}));
  offlineRefresh();
  updateOfflineStatus(`${pending.length} game${pending.length === 1 ? '' : 's'} added to the download queue.`);
  processOfflineQueue();
};

function offlineAction(id, update = false) {
  if (!offlineWorker || !OFFLINE_CATALOG[id] || offlineBusy?.id === id) return;
  if (offlineQueue.has(id)) {
    offlineQueue.delete(id);
    offlineRefresh();
    updateOfflineStatus(offlineBusy ? `${offlineBusy.action === 'offload' ? 'Removing' : 'Downloading'} ${OFFLINE_CATALOG[offlineBusy.id].name}…` : '');
    return;
  }
  const action = offlineDownloads.has(id) && !update ? 'offload' : 'download';
  if (action === 'offload' && !window.confirm(`Remove ${OFFLINE_CATALOG[id].name} from offline downloads?`)) return;
  if (action === 'download' && !navigator.onLine) {
    document.getElementById('offline-status').textContent = 'Connect to the internet to download a game.';
    return;
  }
  offlineQueue.set(id, {id, action});
  offlineRefresh();
  processOfflineQueue();
}

async function cancelOfflineDownload(id) {
  const game = OFFLINE_CATALOG[id];
  if (!game) return;
  const active = offlineBusy?.id === id && offlineBusy.action === 'download';
  if (!active && !offlineQueue.has(id)) return;
  if (!window.confirm(`${active ? 'Cancel downloading' : 'Remove'} ${game.name}${active ? '?' : ' from the download queue?'}`)) return;
  if (active) {
    offlineBusy.cancelRequested = true;
    offlineRefresh();
    updateOfflineStatus(`Cancelling ${game.name} download…`);
    try { await offlineCall('cancel', id); } catch {}
  } else {
    offlineQueue.delete(id);
    offlineRefresh();
    updateOfflineStatus(offlineBusy ? `${offlineBusy.action === 'offload' ? 'Removing' : 'Downloading'} ${OFFLINE_CATALOG[offlineBusy.id].name}…` : '');
  }
}

document.addEventListener('click', event => {
  const cancel = event.target.closest('[data-offline-cancel]');
  if (cancel) {
    event.preventDefault();
    event.stopPropagation();
    cancelOfflineDownload(cancel.dataset.offlineCancel);
    return;
  }
  const button = event.target.closest('[data-offline-id],[data-offline-update],[data-offline-all]');
  if (!button) return;
  event.preventDefault();
  event.stopPropagation();
  if (button.dataset.offlineAll !== undefined) {
    window.offlineDownloadAll(bulkIds(button));
    return;
  }
  offlineAction(button.dataset.offlineId || button.dataset.offlineUpdate, Boolean(button.dataset.offlineUpdate));
});

window.addEventListener('offline', () => {
  offlineOnly = true;
  offlineRefresh();
  document.getElementById('offline-status').textContent = '';
});
window.addEventListener('online', () => {
  offlineOnly = false;
  document.getElementById('offline-status').textContent = '';
  processOfflineQueue();
});

(async () => {
  try {
    if (!('serviceWorker' in navigator)) throw Error('Offline downloads are not supported in this browser.');
    let registration = await navigator.serviceWorker.getRegistration('./');
    if (!registration?.active) {
      await navigator.serviceWorker.register('./sw.js');
      registration = await navigator.serviceWorker.ready;
    } else {
      await registration.update().catch(() => {});
      const updatingWorker = registration.installing || registration.waiting;
      if (updatingWorker && updatingWorker.state !== 'activated') {
        await new Promise(resolve => {
          const finish = () => {
            if (updatingWorker.state === 'activated' || updatingWorker.state === 'redundant') resolve();
          };
          updatingWorker.addEventListener('statechange', finish);
          finish();
        });
      }
    }
    offlineWorker = registration.active || navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      offlineWorker = navigator.serviceWorker.controller;
      processOfflineQueue();
    });
    offlineDownloads = new Map((await offlineCall('status')).map(item => [item.id, item]));
    document.getElementById('offline-status').textContent = '';
    offlineRefresh();
  } catch (error) {
    document.getElementById('offline-status').textContent = error.message;
  }
})();
