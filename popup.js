const API_URL = 'http://localhost:11434/api/generate';
// Increase timeout to ~5 minutes to allow long-running API calls
const TIMEOUT_MS = 300000;

function $(id) { return document.getElementById(id); }

function setStatus(text, isError = false) {
  const el = $('statusMsg');
  el.textContent = text || '';
  el.className = isError ? 'status error' : 'status';
}

function extractTextFromJson(json) {
  if (!json) return null;
  if (typeof json.response === 'string') return json.response;
  if (json.choices && Array.isArray(json.choices)) {
    // Try to extract from common fields
    const parts = json.choices.map(c => c.text || c.content || (c.message && (c.message.content || c.message.text))).filter(Boolean);
    if (parts.length) return parts.join('\n');
  }
  // Fallbacks: some APIs put result in 'result' or 'data'
  if (typeof json.result === 'string') return json.result;
  if (typeof json.data === 'string') return json.data;
  return null;
}

async function translate() {
  const input = $('inputSource').value.trim();
  if (!input) {
    setStatus('翻訳元を入力してください', true);
    return;
  }

  $('btnTranslate').disabled = true;
  setStatus('翻訳中...');
  $('outputResult').value = '';

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const body = {
      model: 'mitmul/plamo-2-translate',
      prompt: input,
      stream: false
    };

    const res = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal
    });

    clearTimeout(timeout);

    if (!res.ok) {
      const txt = await res.text().catch(() => '');
      setStatus(`サーバーエラー: ${res.status}` , true);
      console.error('Server error:', res.status, txt);
      return;
    }

    let json = null;
    try {
      json = await res.json();
    } catch (e) {
      const txt = await res.text().catch(() => '');
      setStatus('レスポンスの解析に失敗しました', true);
      $('outputResult').value = txt;
      console.error('Parse error, raw text:', txt);
      return;
    }

    const translation = extractTextFromJson(json);
    if (translation) {
      // Trim trailing newlines/spaces from API response
      const cleaned = String(translation).trim();
      $('outputResult').value = cleaned;
      setStatus('翻訳完了');
      // Save to history
      try { await saveHistory(input, cleaned); } catch (e) { console.warn('History save failed', e); }
    } else {
      setStatus('翻訳結果が見つかりませんでした', true);
      console.warn('Unexpected response format:', json);
      $('outputResult').value = JSON.stringify(json, null, 2);
    }

  } catch (err) {
    if (err.name === 'AbortError') {
      setStatus('タイムアウトしました', true);
    } else {
      setStatus('通信に失敗しました', true);
      console.error('Network error:', err);
    }
  } finally {
    $('btnTranslate').disabled = false;
  }
}

async function copyResult() {
  const text = $('outputResult').value;
  if (!text) {
    setStatus('コピーするテキストがありません', true);
    return;
  }

  try {
    await navigator.clipboard.writeText(text);
    setStatus('クリップボードにコピーしました');
  } catch (e) {
    // Fallback
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
      setStatus('クリップボードにコピーしました');
    } catch (ee) {
      setStatus('コピーに失敗しました', true);
    }
    document.body.removeChild(ta);
  }
}

// History functions using chrome.storage.local
function getHistory() {
  return new Promise((resolve) => {
    try {
      chrome.storage.local.get({ history: [] }, (res) => {
        resolve(res.history || []);
      });
    } catch (e) {
      resolve([]);
    }
  });
}

function setHistory(arr) {
  return new Promise((resolve) => {
    try {
      chrome.storage.local.set({ history: arr }, () => resolve());
    } catch (e) {
      resolve();
    }
  });
}

async function saveHistory(source, translation) {
  const history = await getHistory();
  history.unshift({ source, translation, ts: Date.now() });
  // cap
  if (history.length > 50) history.length = 50;
  await setHistory(history);
  renderHistory();
}

function formatTs(ts) {
  const d = new Date(ts);
  return d.toLocaleString();
}

async function renderHistory() {
  const list = await getHistory();
  const container = $('historyList');
  container.innerHTML = '';
  if (!list.length) {
    container.textContent = '履歴はありません';
    return;
  }
  list.forEach((item, idx) => {
    const el = document.createElement('div');
    el.className = 'history-item';
    const left = document.createElement('div');
    left.style.flex = '1';
    const src = document.createElement('div');
    src.textContent = item.source.length > 200 ? item.source.slice(0,200) + '…' : item.source;
    const meta = document.createElement('div');
    meta.className = 'meta';
    meta.textContent = formatTs(item.ts);
    left.appendChild(src);
    left.appendChild(meta);

    const right = document.createElement('div');
    const btnUse = document.createElement('button');
    btnUse.textContent = '再利用';
    btnUse.addEventListener('click', () => {
      $('inputSource').value = item.source;
      $('outputResult').value = item.translation;
      setStatus('履歴をセットしました');
    });
    right.appendChild(btnUse);

    el.appendChild(left);
    el.appendChild(right);
    container.appendChild(el);
  });
}

async function clearHistory() {
  await setHistory([]);
  renderHistory();
  setStatus('履歴をクリアしました');
}

document.addEventListener('DOMContentLoaded', () => {
  $('btnTranslate').addEventListener('click', translate);
  $('btnCopy').addEventListener('click', copyResult);
  const btnClear = $('btnClearHistory');
  if (btnClear) btnClear.addEventListener('click', clearHistory);
  renderHistory();
  setStatus('準備完了');
});
