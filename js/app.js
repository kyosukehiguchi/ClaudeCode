/**
 * 災害情報マップ - メインアプリケーション
 *
 * UIイベント管理、データバインディング、地図操作を統括
 */

const DisasterApp = (() => {
  // 状態管理
  let map = null;
  let layers = {};
  let allDisasterItems = [];
  let currentData = null;
  let refreshTimer = null;

  // --- 初期化 ---

  /**
   * アプリケーション初期化
   */
  async function init() {
    initMap();
    bindEvents();
    await loadData();
    hideLoading();
    startAutoRefresh();
  }

  /**
   * 地図を初期化
   */
  function initMap() {
    map = L.map('map', {
      center: CONFIG.map.center,
      zoom: CONFIG.map.zoom,
      minZoom: CONFIG.map.minZoom,
      maxZoom: CONFIG.map.maxZoom,
      zoomControl: true,
    });

    // 国土地理院タイルをデフォルトに設定（フォールバック付き）
    const gsiLayer = L.tileLayer(CONFIG.tiles.gsi.url, {
      attribution: CONFIG.tiles.gsi.attribution,
      maxZoom: 18,
      errorTileUrl: '',
    });

    const gsiPaleLayer = L.tileLayer(CONFIG.tiles.gsiPale.url, {
      attribution: CONFIG.tiles.gsiPale.attribution,
      maxZoom: 18,
    });

    const osmLayer = L.tileLayer(CONFIG.tiles.osm.url, {
      attribution: CONFIG.tiles.osm.attribution,
      maxZoom: 19,
    });

    // デフォルトレイヤーを追加
    gsiPaleLayer.addTo(map);

    // レイヤー切替コントロール
    const baseLayers = {};
    baseLayers[CONFIG.tiles.gsiPale.name] = gsiPaleLayer;
    baseLayers[CONFIG.tiles.gsi.name] = gsiLayer;
    baseLayers[CONFIG.tiles.osm.name] = osmLayer;

    L.control.layers(baseLayers, null, { position: 'topright' }).addTo(map);
  }

  /**
   * UIイベントをバインド
   */
  function bindEvents() {
    // サイドバートグル
    document.getElementById('btn-toggle-sidebar').addEventListener('click', toggleSidebar);

    // データ更新ボタン
    document.getElementById('btn-refresh').addEventListener('click', () => loadData());

    // 詳細パネル閉じる
    document.getElementById('btn-close-detail').addEventListener('click', hideDetail);

    // フィルターチェックボックス
    document.querySelectorAll('.filter-item input[type="checkbox"]').forEach((cb) => {
      cb.addEventListener('change', () => {
        const layerName = cb.dataset.layer;
        toggleLayer(layerName, cb.checked);
      });
    });
  }

  // --- データ取得・更新 ---

  /**
   * すべてのデータを取得して描画
   */
  async function loadData() {
    setSourceStatus('jma', 'loading');
    setSourceStatus('mlit', 'loading');
    setSourceStatus('nhk', 'loading');

    try {
      currentData = await DisasterAPI.fetchAllDisasterData();

      // データソースのステータスを更新
      setSourceStatus('jma', currentData.sources.jma);
      setSourceStatus('mlit', currentData.sources.mlit);
      setSourceStatus('nhk', currentData.sources.nhk);

      // レイヤーを更新
      updateLayers(currentData);

      // UIを更新
      updateAlertCounts(currentData.weatherWarnings.counts);
      updateDisasterList(currentData);
      updateTime();

    } catch (err) {
      console.error('データ取得エラー:', err);
      setSourceStatus('jma', 'error');
      setSourceStatus('mlit', 'error');
      setSourceStatus('nhk', 'error');
    }
  }

  /**
   * マップレイヤーを更新
   */
  function updateLayers(data) {
    // 既存レイヤーを除去
    Object.values(layers).forEach((layer) => {
      if (map.hasLayer(layer)) map.removeLayer(layer);
    });

    // 新しいレイヤーを生成
    layers = DisasterLayers.createAllLayers(data);

    // チェックボックスの状態に基づいてレイヤーを追加
    document.querySelectorAll('.filter-item input[type="checkbox"]').forEach((cb) => {
      const layerName = cb.dataset.layer;
      if (cb.checked && layers[layerName]) {
        layers[layerName].addTo(map);
      }
    });

    // すべての災害アイテムを一覧にまとめる
    allDisasterItems = [
      ...(data.earthquakes || []),
      ...(data.tsunami || []),
      ...(data.weatherWarnings?.warnings || []),
      ...(data.floods || []),
      ...(data.landslides || []),
      ...(data.avalanches || []),
      ...(data.roads || []),
    ];
  }

  /**
   * 自動更新を開始
   */
  function startAutoRefresh() {
    if (refreshTimer) clearInterval(refreshTimer);
    refreshTimer = setInterval(() => loadData(), CONFIG.refreshInterval);
  }

  // --- UI更新 ---

  /**
   * 警報カウントを更新
   */
  function updateAlertCounts(counts) {
    document.getElementById('count-special').textContent = counts.special || 0;
    document.getElementById('count-warning').textContent = counts.warning || 0;
    document.getElementById('count-advisory').textContent = counts.advisory || 0;
  }

  /**
   * 災害一覧リストを更新
   */
  function updateDisasterList(data) {
    const listEl = document.getElementById('disaster-list');

    // 全アイテムを時刻降順でソート
    const items = [
      ...(data.earthquakes || []),
      ...(data.tsunami || []),
      ...(data.weatherWarnings?.warnings || []),
      ...(data.floods || []),
      ...(data.landslides || []),
      ...(data.avalanches || []),
      ...(data.roads || []),
    ].sort((a, b) => {
      const ta = a.time ? a.time.getTime() : 0;
      const tb = b.time ? b.time.getTime() : 0;
      return tb - ta;
    });

    if (items.length === 0) {
      listEl.innerHTML = '<p class="loading-text">現在、災害情報はありません</p>';
      return;
    }

    listEl.innerHTML = items.slice(0, 50).map((item) => {
      const timeStr = item.time ? formatRelativeTime(item.time) : '';
      const source = item.source || '';
      return `
        <div class="disaster-list-item" data-category="${item.category}" data-id="${item.id}"
             onclick="DisasterApp.onListItemClick('${item.id}')">
          <div class="item-title">${DisasterLayers.escapeHTML(item.title)}</div>
          <div class="item-meta">
            <span>${timeStr}</span>
            <span>${DisasterLayers.escapeHTML(source)}</span>
          </div>
        </div>
      `;
    }).join('');

    // NHKニュースがあれば追加
    if (data.news && data.news.length > 0) {
      const newsSection = document.createElement('div');
      newsSection.style.marginTop = '16px';
      newsSection.style.paddingTop = '12px';
      newsSection.style.borderTop = '1px solid rgba(255,255,255,0.08)';
      newsSection.innerHTML = `
        <h3 style="font-size:12px;color:#4fc3f7;margin-bottom:8px;">NHK 防災関連ニュース</h3>
        ${data.news.map(n => `
          <div class="disaster-list-item" style="border-left-color:#4fc3f7">
            <div class="item-title">${DisasterLayers.escapeHTML(n.title)}</div>
            <div class="item-meta">
              <span>${n.pubDate ? formatRelativeTime(n.pubDate) : ''}</span>
              <span>NHK</span>
            </div>
          </div>
        `).join('')}
      `;
      listEl.appendChild(newsSection);
    }
  }

  /**
   * データソースステータスを更新
   */
  function setSourceStatus(source, status) {
    const el = document.getElementById(`status-${source}`);
    if (!el) return;
    el.className = 'datasource-status';
    if (status === 'ok') el.classList.add('status-ok');
    else if (status === 'error') el.classList.add('status-error');
    else if (status === 'loading') el.classList.add('status-loading');
  }

  /**
   * 更新時刻を表示
   */
  function updateTime() {
    const now = new Date();
    const timeStr = now.toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' });
    document.getElementById('update-time').textContent = timeStr;
  }

  /**
   * 相対時間をフォーマット
   */
  function formatRelativeTime(date) {
    if (!date) return '';
    const now = new Date();
    const diff = now - date;
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);

    if (minutes < 1) return 'たった今';
    if (minutes < 60) return `${minutes}分前`;
    if (hours < 24) return `${hours}時間前`;
    if (days < 7) return `${days}日前`;
    return date.toLocaleDateString('ja-JP');
  }

  // --- ユーザーインタラクション ---

  /**
   * サイドバー表示/非表示
   */
  function toggleSidebar() {
    const sidebar = document.getElementById('sidebar');
    sidebar.classList.toggle('sidebar-open');
    sidebar.classList.toggle('sidebar-closed');
    // 地図のサイズを再計算
    setTimeout(() => map.invalidateSize(), 350);
  }

  /**
   * レイヤー表示/非表示
   */
  function toggleLayer(layerName, visible) {
    if (!layers[layerName]) return;
    if (visible) {
      layers[layerName].addTo(map);
    } else {
      map.removeLayer(layers[layerName]);
    }
  }

  /**
   * 災害リストアイテムクリック時
   */
  function onListItemClick(itemId) {
    const item = allDisasterItems.find(i => i.id === itemId);
    if (!item) return;

    // 地図をパン
    if (item.lat != null && item.lng != null) {
      map.setView([item.lat, item.lng], Math.max(map.getZoom(), 8), { animate: true });
    }

    // 詳細パネルを表示
    showDetail(itemId);
  }

  /**
   * 詳細パネルを表示
   */
  function showDetail(itemId) {
    const item = allDisasterItems.find(i => i.id === itemId);
    if (!item) return;

    const panel = document.getElementById('detail-panel');
    const content = document.getElementById('detail-content');
    const catConfig = CONFIG.categories[item.category];
    const catLabel = catConfig ? catConfig.label : item.category;
    const timeStr = item.time ? item.time.toLocaleString('ja-JP') : '不明';

    let intensityHTML = '';
    if (item.category === 'earthquake' && item.intensity) {
      const intConfig = CONFIG.intensityScale[item.intensity];
      if (intConfig) {
        intensityHTML = `
          <dt>最大震度</dt>
          <dd>
            <span class="intensity-display" style="background:${intConfig.color};color:${intConfig.textColor}">
              ${intConfig.label.replace('震度', '')}
            </span>
          </dd>
        `;
      }
    }

    content.innerHTML = `
      <h3>${DisasterLayers.escapeHTML(item.title)}</h3>
      <span class="detail-category cat-${item.category}">${catLabel}</span>

      <dl class="detail-info-grid">
        <dt>発表時刻</dt>
        <dd>${timeStr}</dd>

        ${intensityHTML}

        ${item.magnitude != null ? `
          <dt>マグニチュード</dt>
          <dd>M${item.magnitude}</dd>
        ` : ''}

        ${item.depth != null ? `
          <dt>深さ</dt>
          <dd>${item.depth}km</dd>
        ` : ''}

        ${item.lat != null ? `
          <dt>位置</dt>
          <dd>北緯${item.lat.toFixed(2)}° 東経${item.lng.toFixed(2)}°</dd>
        ` : ''}

        ${item.level != null ? `
          <dt>警報レベル</dt>
          <dd>${item.level === 3 ? '特別警報' : item.level === 2 ? '警報' : '注意報'}</dd>
        ` : ''}

        <dt>情報源</dt>
        <dd>${DisasterLayers.escapeHTML(item.source || '不明')}</dd>
      </dl>

      ${item.description ? `
        <div class="detail-description">${DisasterLayers.escapeHTML(item.description)}</div>
      ` : ''}

      ${item.sourceUrl ? `
        <div class="detail-source">
          <a href="${item.sourceUrl}" target="_blank" rel="noopener noreferrer">
            情報元を確認する &rarr;
          </a>
        </div>
      ` : ''}
    `;

    panel.classList.remove('hidden');
  }

  /**
   * 詳細パネルを閉じる
   */
  function hideDetail() {
    document.getElementById('detail-panel').classList.add('hidden');
  }

  /**
   * ローディング画面を非表示
   */
  function hideLoading() {
    const overlay = document.getElementById('loading-overlay');
    overlay.classList.add('hidden');
    setTimeout(() => overlay.style.display = 'none', 500);
  }

  // --- 公開API ---
  return {
    init,
    showDetail,
    hideDetail,
    onListItemClick,
    toggleLayer,
  };
})();

// DOMContentLoaded で初期化
document.addEventListener('DOMContentLoaded', () => {
  DisasterApp.init();
});
