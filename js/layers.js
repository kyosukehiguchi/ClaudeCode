/**
 * 災害情報マップ - マップレイヤー管理モジュール
 *
 * 災害種別ごとのマーカー・レイヤー生成を担当
 */

const DisasterLayers = (() => {
  // レイヤーグループ管理
  const layerGroups = {};

  /**
   * SVGアイコンを生成（Leaflet DivIcon用）
   */
  function createDivIcon(category, size = 28, extraClass = '') {
    const colors = {
      earthquake: CONFIG.categories.earthquake.color,
      tsunami: CONFIG.categories.tsunami.color,
      flood: CONFIG.categories.flood.color,
      landslide: CONFIG.categories.landslide.color,
      avalanche: CONFIG.categories.avalanche.color,
      road: CONFIG.categories.road.color,
      weather: CONFIG.categories.weather.color,
    };

    const symbols = {
      earthquake: `<svg viewBox="0 0 24 24" width="${size}" height="${size}"><circle cx="12" cy="12" r="10" fill="${colors.earthquake}" opacity="0.9" stroke="#fff" stroke-width="1.5"/><path d="M6 12 L9 8 L11 14 L13 6 L15 16 L18 12" fill="none" stroke="#fff" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
      tsunami: `<svg viewBox="0 0 24 24" width="${size}" height="${size}"><circle cx="12" cy="12" r="10" fill="${colors.tsunami}" opacity="0.9" stroke="#fff" stroke-width="1.5"/><path d="M4 14 Q7 10 10 14 Q13 18 16 14 Q19 10 22 14" fill="none" stroke="#fff" stroke-width="1.5" stroke-linecap="round"/><path d="M4 10 Q7 6 10 10 Q13 14 16 10 Q19 6 22 10" fill="none" stroke="#fff" stroke-width="1.5" stroke-linecap="round"/></svg>`,
      flood: `<svg viewBox="0 0 24 24" width="${size}" height="${size}"><circle cx="12" cy="12" r="10" fill="${colors.flood}" opacity="0.9" stroke="#fff" stroke-width="1.5"/><path d="M4 16 Q8 12 12 16 Q16 20 20 16" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"/><path d="M12 4 L12 12 M10 10 L12 12 L14 10" fill="none" stroke="#fff" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
      landslide: `<svg viewBox="0 0 24 24" width="${size}" height="${size}"><circle cx="12" cy="12" r="10" fill="${colors.landslide}" opacity="0.9" stroke="#fff" stroke-width="1.5"/><path d="M6 18 L12 6 L18 18 Z" fill="none" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/><circle cx="12" cy="10" r="1" fill="#fff"/><line x1="12" y1="12" x2="12" y2="15" stroke="#fff" stroke-width="1.5"/></svg>`,
      avalanche: `<svg viewBox="0 0 24 24" width="${size}" height="${size}"><circle cx="12" cy="12" r="10" fill="${colors.avalanche}" opacity="0.9" stroke="#fff" stroke-width="1.5"/><path d="M8 6 L16 6 L20 18 L4 18 Z" fill="none" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/><circle cx="10" cy="14" r="1.5" fill="#fff" opacity="0.6"/><circle cx="14" cy="12" r="1" fill="#fff" opacity="0.6"/><circle cx="12" cy="16" r="1" fill="#fff" opacity="0.6"/></svg>`,
      road: `<svg viewBox="0 0 24 24" width="${size}" height="${size}"><circle cx="12" cy="12" r="10" fill="${colors.road}" opacity="0.9" stroke="#fff" stroke-width="1.5"/><line x1="6" y1="6" x2="18" y2="18" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/><line x1="18" y1="6" x2="6" y2="18" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/></svg>`,
      weather: `<svg viewBox="0 0 24 24" width="${size}" height="${size}"><circle cx="12" cy="12" r="10" fill="${colors.weather}" opacity="0.9" stroke="#fff" stroke-width="1.5"/><path d="M12 5 L12 8 M12 16 L12 19 M5 12 L8 12 M16 12 L19 12" stroke="#fff" stroke-width="1.5" stroke-linecap="round"/><circle cx="12" cy="12" r="3" fill="none" stroke="#fff" stroke-width="1.5"/></svg>`,
    };

    return L.divIcon({
      html: symbols[category] || symbols.weather,
      className: `disaster-icon ${extraClass}`,
      iconSize: [size, size],
      iconAnchor: [size / 2, size / 2],
      popupAnchor: [0, -size / 2],
    });
  }

  /**
   * 地震マーカー用のCircleMarker半径を計算（マグニチュード基準）
   */
  function earthquakeRadius(magnitude) {
    if (!magnitude || magnitude < 1) return 6;
    return Math.min(4 + magnitude * 2.5, 30);
  }

  /**
   * 地震マーカー用の色を取得（震度基準）
   */
  function earthquakeColor(intensity) {
    const scale = CONFIG.intensityScale[intensity];
    return scale ? scale.color : '#999';
  }

  /**
   * ポップアップHTMLを生成
   */
  function createPopupHTML(item) {
    const catConfig = CONFIG.categories[item.category];
    const catLabel = catConfig ? catConfig.label : item.category;
    const catColor = catConfig ? catConfig.color : '#999';
    const timeStr = item.time ? item.time.toLocaleString('ja-JP') : '不明';

    return `
      <div class="popup-title">${escapeHTML(item.title)}</div>
      <div class="popup-category" style="background:${catColor}22;color:${catColor}">${catLabel}</div>
      <div class="popup-info">
        ${item.description ? `<div>${escapeHTML(item.description)}</div>` : ''}
        <div>発表時刻: ${timeStr}</div>
        <div>情報源: ${escapeHTML(item.source || '不明')}</div>
      </div>
      <a class="popup-link" onclick="DisasterApp.showDetail('${item.id}')">詳細を表示 &rarr;</a>
    `;
  }

  /**
   * HTMLエスケープ
   */
  function escapeHTML(str) {
    if (!str) return '';
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  /**
   * 地震レイヤーを生成
   */
  function createEarthquakeLayer(earthquakes) {
    const group = L.markerClusterGroup({
      maxClusterRadius: 40,
      iconCreateFunction: (cluster) => {
        const count = cluster.getChildCount();
        return L.divIcon({
          html: `<div style="background:${CONFIG.categories.earthquake.color};color:#fff;width:36px;height:36px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:13px;border:2px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,0.3)">${count}</div>`,
          className: '',
          iconSize: [36, 36],
        });
      },
    });

    earthquakes.forEach((eq) => {
      if (eq.lat == null || eq.lng == null) return;

      const radius = earthquakeRadius(eq.magnitude);
      const color = earthquakeColor(eq.intensity);

      const marker = L.circleMarker([eq.lat, eq.lng], {
        radius,
        fillColor: color,
        color: '#fff',
        weight: 2,
        opacity: 0.9,
        fillOpacity: 0.7,
      });

      marker.bindPopup(createPopupHTML(eq), { maxWidth: 300 });
      marker.disasterData = eq;
      group.addLayer(marker);
    });

    return group;
  }

  /**
   * 津波レイヤーを生成
   */
  function createTsunamiLayer(tsunamis) {
    const group = L.layerGroup();

    tsunamis.forEach((ts) => {
      if (ts.lat == null || ts.lng == null) return;

      const marker = L.marker([ts.lat, ts.lng], {
        icon: createDivIcon('tsunami', 32),
      });

      marker.bindPopup(createPopupHTML(ts), { maxWidth: 300 });
      marker.disasterData = ts;
      group.addLayer(marker);
    });

    return group;
  }

  /**
   * 洪水レイヤーを生成
   */
  function createFloodLayer(floods) {
    const group = L.layerGroup();

    floods.forEach((fl) => {
      if (fl.lat == null || fl.lng == null) return;

      const marker = L.marker([fl.lat, fl.lng], {
        icon: createDivIcon('flood', 28),
      });

      marker.bindPopup(createPopupHTML(fl), { maxWidth: 300 });
      marker.disasterData = fl;
      group.addLayer(marker);
    });

    return group;
  }

  /**
   * 土砂災害レイヤーを生成
   */
  function createLandslideLayer(landslides) {
    const group = L.layerGroup();

    landslides.forEach((ls) => {
      if (ls.lat == null || ls.lng == null) return;

      const marker = L.marker([ls.lat, ls.lng], {
        icon: createDivIcon('landslide', 28),
      });

      marker.bindPopup(createPopupHTML(ls), { maxWidth: 300 });
      marker.disasterData = ls;
      group.addLayer(marker);
    });

    return group;
  }

  /**
   * 雪崩レイヤーを生成
   */
  function createAvalancheLayer(avalanches) {
    const group = L.layerGroup();

    avalanches.forEach((av) => {
      if (av.lat == null || av.lng == null) return;

      const marker = L.marker([av.lat, av.lng], {
        icon: createDivIcon('avalanche', 28),
      });

      marker.bindPopup(createPopupHTML(av), { maxWidth: 300 });
      marker.disasterData = av;
      group.addLayer(marker);
    });

    return group;
  }

  /**
   * 道路情報レイヤーを生成
   */
  function createRoadLayer(roads) {
    const group = L.layerGroup();

    roads.forEach((rd) => {
      if (rd.lat == null || rd.lng == null) return;

      const marker = L.marker([rd.lat, rd.lng], {
        icon: createDivIcon('road', 26),
      });

      marker.bindPopup(createPopupHTML(rd), { maxWidth: 300 });
      marker.disasterData = rd;
      group.addLayer(marker);
    });

    return group;
  }

  /**
   * 気象警報レイヤーを生成
   */
  function createWeatherLayer(warnings) {
    const group = L.layerGroup();

    warnings.forEach((w) => {
      if (w.lat == null || w.lng == null) return;

      // 警報レベルに応じたスタイル
      const radius = w.level === 3 ? 25000 : w.level === 2 ? 18000 : 12000;
      const color = w.level === 3 ? '#9c27b0' : w.level === 2 ? '#ef5350' : '#ffee58';
      const fillOpacity = w.level === 3 ? 0.25 : w.level === 2 ? 0.15 : 0.1;

      const circle = L.circle([w.lat, w.lng], {
        radius,
        fillColor: color,
        color,
        weight: 1.5,
        opacity: 0.6,
        fillOpacity,
      });

      circle.bindPopup(createPopupHTML(w), { maxWidth: 300 });
      circle.disasterData = w;
      group.addLayer(circle);

      // ラベルマーカー
      const labelMarker = L.marker([w.lat, w.lng], {
        icon: createDivIcon('weather', 24),
      });
      labelMarker.disasterData = w;
      group.addLayer(labelMarker);
    });

    return group;
  }

  /**
   * すべてのレイヤーを生成して返す
   */
  function createAllLayers(data) {
    return {
      earthquake: createEarthquakeLayer(data.earthquakes || []),
      tsunami: createTsunamiLayer(data.tsunami || []),
      flood: createFloodLayer(data.floods || []),
      landslide: createLandslideLayer(data.landslides || []),
      avalanche: createAvalancheLayer(data.avalanches || []),
      road: createRoadLayer(data.roads || []),
      weather: createWeatherLayer(data.weatherWarnings?.warnings || []),
    };
  }

  return {
    createAllLayers,
    createDivIcon,
    createPopupHTML,
    escapeHTML,
  };
})();
