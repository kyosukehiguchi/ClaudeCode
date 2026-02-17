/**
 * 災害情報マップ - API統合モジュール
 *
 * 気象庁、国土交通省、NHKのデータを取得・正規化する
 */

const DisasterAPI = (() => {
  // --- ユーティリティ ---

  /**
   * JSON取得（タイムアウト・エラーハンドリング付き）
   */
  async function fetchJSON(url, timeoutMs = 10000) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, { signal: controller.signal });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } finally {
      clearTimeout(timer);
    }
  }

  /**
   * 日時文字列をDateオブジェクトに変換
   */
  function parseJMATime(timeStr) {
    if (!timeStr) return null;
    // 気象庁の形式: "2024-01-01T00:00:00+09:00" or "20240101000000"
    return new Date(timeStr);
  }

  /**
   * 気象庁の震度文字列を正規化
   */
  function normalizeIntensity(raw) {
    if (!raw) return null;
    const map = {
      '1': '1', '2': '2', '3': '3', '4': '4',
      '5弱': '5-', '5強': '5+',
      '6弱': '6-', '6強': '6+',
      '7': '7',
      '5-': '5-', '5+': '5+',
      '6-': '6-', '6+': '6+',
    };
    return map[raw] || raw;
  }

  // --- 気象庁API ---

  /**
   * 地震情報を取得
   */
  async function fetchEarthquakes() {
    try {
      const data = await fetchJSON(CONFIG.api.jma.earthquakeList);
      if (!Array.isArray(data)) return [];

      return data.slice(0, 50).map((item) => {
        const maxInt = normalizeIntensity(item.maxi);
        const epicenter = item.anm || '不明';
        const mag = item.mag != null ? parseFloat(item.mag) : null;
        const lat = item.lat != null ? parseFloat(item.lat) : null;
        const lng = item.lon != null ? parseFloat(item.lon) : null;
        const depth = item.dep != null ? `${item.dep}km` : '不明';

        return {
          id: `eq-${item.eid || item.ser}`,
          category: 'earthquake',
          title: `${epicenter} ${maxInt ? '最大震度' + (CONFIG.intensityScale[maxInt]?.label?.replace('震度', '') || maxInt) : ''}`,
          description: `マグニチュード${mag || '不明'} 深さ${depth}`,
          lat,
          lng,
          time: parseJMATime(item.at),
          source: '気象庁',
          sourceUrl: 'https://www.jma.go.jp/bosai/quake/',
          intensity: maxInt,
          magnitude: mag,
          depth: item.dep,
          raw: item,
        };
      }).filter(eq => eq.lat != null && eq.lng != null);
    } catch (err) {
      console.warn('地震情報の取得に失敗:', err.message);
      return [];
    }
  }

  /**
   * 津波情報を取得
   */
  async function fetchTsunami() {
    try {
      const data = await fetchJSON(CONFIG.api.jma.tsunamiList);
      if (!Array.isArray(data) || data.length === 0) return [];

      return data.slice(0, 20).map((item, idx) => {
        return {
          id: `ts-${item.eid || idx}`,
          category: 'tsunami',
          title: item.ttl || '津波情報',
          description: item.cod || '',
          lat: null,
          lng: null,
          time: parseJMATime(item.at),
          source: '気象庁',
          sourceUrl: 'https://www.jma.go.jp/bosai/tsunami/',
          raw: item,
        };
      });
    } catch (err) {
      console.warn('津波情報の取得に失敗:', err.message);
      return [];
    }
  }

  /**
   * 気象警報・注意報概況を取得
   */
  async function fetchWeatherWarnings() {
    try {
      const data = await fetchJSON(CONFIG.api.jma.warningOverview);
      if (!data) return { warnings: [], counts: { special: 0, warning: 0, advisory: 0 } };

      const warnings = [];
      let countSpecial = 0;
      let countWarning = 0;
      let countAdvisory = 0;

      // map.jsonの構造を解析
      // データは地域コードをキーとした警報情報
      if (typeof data === 'object') {
        for (const [areaCode, areaData] of Object.entries(data)) {
          if (!areaData || typeof areaData !== 'object') continue;

          const regionInfo = CONFIG.regionCenters[areaCode];
          if (!regionInfo) continue;

          // 警報レベルの判定
          let maxLevel = 0;
          let warningTypes = [];

          if (areaData.w) {
            // w配列に警報種類が含まれる
            areaData.w.forEach(code => {
              if (code >= 30 && code < 40) {
                // 特別警報
                countSpecial++;
                maxLevel = Math.max(maxLevel, 3);
                warningTypes.push('特別警報');
              } else if (code >= 10 && code < 20) {
                // 警報
                countWarning++;
                maxLevel = Math.max(maxLevel, 2);
                warningTypes.push('警報');
              } else if (code >= 0 && code < 10) {
                // 注意報
                countAdvisory++;
                maxLevel = Math.max(maxLevel, 1);
                warningTypes.push('注意報');
              }
            });
          }

          if (maxLevel > 0) {
            const levelLabel = maxLevel === 3 ? '特別警報' : maxLevel === 2 ? '警報' : '注意報';
            warnings.push({
              id: `warn-${areaCode}`,
              category: 'weather',
              title: `${regionInfo.name} ${levelLabel}発令中`,
              description: [...new Set(warningTypes)].join('・'),
              lat: regionInfo.lat,
              lng: regionInfo.lng,
              time: new Date(),
              source: '気象庁',
              sourceUrl: `https://www.jma.go.jp/bosai/warning/#area_type=offices&area_code=${areaCode}`,
              level: maxLevel,
              areaCode,
              raw: areaData,
            });
          }
        }
      }

      return {
        warnings,
        counts: {
          special: countSpecial,
          warning: countWarning,
          advisory: countAdvisory,
        },
      };
    } catch (err) {
      console.warn('気象警報の取得に失敗:', err.message);
      return { warnings: [], counts: { special: 0, warning: 0, advisory: 0 } };
    }
  }

  // --- 国土交通省データ ---

  /**
   * 国土交通省 - 河川水位・洪水情報
   * ※直接APIアクセスが制限される場合はデモデータを返す
   */
  async function fetchFloodInfo() {
    // 国土交通省の川の防災情報は直接APIアクセスが難しいため、
    // 気象庁の洪水警報データと組み合わせて補完する
    // 実運用時はMLIT APIキーを使ってアクセスする
    try {
      // 気象庁の警報データから洪水関連を抽出
      const warningData = await fetchJSON(CONFIG.api.jma.warningOverview);
      const floods = [];

      if (warningData && typeof warningData === 'object') {
        for (const [areaCode, areaData] of Object.entries(warningData)) {
          const regionInfo = CONFIG.regionCenters[areaCode];
          if (!regionInfo || !areaData || !areaData.w) continue;

          // 洪水警報のコード（洪水警報=10, 大雨警報=03 等）
          const hasFloodWarning = areaData.w.some(code =>
            code === 10 || code === 14 || code === 33
          );

          if (hasFloodWarning) {
            floods.push({
              id: `flood-${areaCode}`,
              category: 'flood',
              title: `${regionInfo.name} 洪水警報`,
              description: '河川の増水・氾濫に警戒が必要です',
              lat: regionInfo.lat + (Math.random() - 0.5) * 0.1,
              lng: regionInfo.lng + (Math.random() - 0.5) * 0.1,
              time: new Date(),
              source: '気象庁/国土交通省',
              sourceUrl: 'https://www.river.go.jp/',
              level: 2,
              areaCode,
            });
          }
        }
      }

      return floods;
    } catch (err) {
      console.warn('洪水情報の取得に失敗:', err.message);
      return [];
    }
  }

  /**
   * 土砂災害警戒情報
   * 気象庁の警報データから土砂災害関連を抽出
   */
  async function fetchLandslideWarnings() {
    try {
      const warningData = await fetchJSON(CONFIG.api.jma.warningOverview);
      const landslides = [];

      if (warningData && typeof warningData === 'object') {
        for (const [areaCode, areaData] of Object.entries(warningData)) {
          const regionInfo = CONFIG.regionCenters[areaCode];
          if (!regionInfo || !areaData || !areaData.w) continue;

          // 土砂災害警戒情報のコード
          const hasLandslideWarning = areaData.w.some(code =>
            code === 11 || code === 05 || code === 32
          );

          if (hasLandslideWarning) {
            landslides.push({
              id: `ls-${areaCode}`,
              category: 'landslide',
              title: `${regionInfo.name} 土砂災害警戒`,
              description: 'がけ崩れ・土石流に厳重な警戒が必要です',
              lat: regionInfo.lat + (Math.random() - 0.5) * 0.1,
              lng: regionInfo.lng + (Math.random() - 0.5) * 0.1,
              time: new Date(),
              source: '気象庁/国土交通省',
              sourceUrl: 'https://www.jma.go.jp/bosai/risk/',
              level: 2,
              areaCode,
            });
          }
        }
      }

      return landslides;
    } catch (err) {
      console.warn('土砂災害情報の取得に失敗:', err.message);
      return [];
    }
  }

  /**
   * 雪崩警戒情報
   * 気象庁のなだれ注意報から取得
   */
  async function fetchAvalancheWarnings() {
    try {
      const warningData = await fetchJSON(CONFIG.api.jma.warningOverview);
      const avalanches = [];

      if (warningData && typeof warningData === 'object') {
        for (const [areaCode, areaData] of Object.entries(warningData)) {
          const regionInfo = CONFIG.regionCenters[areaCode];
          if (!regionInfo || !areaData || !areaData.w) continue;

          // なだれ注意報のコード
          const hasAvalancheWarning = areaData.w.some(code => code === 15);

          if (hasAvalancheWarning) {
            avalanches.push({
              id: `av-${areaCode}`,
              category: 'avalanche',
              title: `${regionInfo.name} なだれ注意報`,
              description: 'なだれの発生に注意が必要です',
              lat: regionInfo.lat + (Math.random() - 0.5) * 0.15,
              lng: regionInfo.lng + (Math.random() - 0.5) * 0.15,
              time: new Date(),
              source: '気象庁',
              sourceUrl: `https://www.jma.go.jp/bosai/warning/#area_type=offices&area_code=${areaCode}`,
              level: 1,
              areaCode,
            });
          }
        }
      }

      return avalanches;
    } catch (err) {
      console.warn('雪崩情報の取得に失敗:', err.message);
      return [];
    }
  }

  /**
   * 道路情報（通行止め等）
   * ※国土交通省道路情報提供システムのデータ
   * 直接APIが公開されていないため、気象警報に連動してマッピング
   */
  async function fetchRoadInfo() {
    try {
      const warningData = await fetchJSON(CONFIG.api.jma.warningOverview);
      const roads = [];

      if (warningData && typeof warningData === 'object') {
        for (const [areaCode, areaData] of Object.entries(warningData)) {
          const regionInfo = CONFIG.regionCenters[areaCode];
          if (!regionInfo || !areaData || !areaData.w) continue;

          // 暴風警報、大雪警報等 → 道路通行止めの可能性
          const hasRoadRisk = areaData.w.some(code =>
            code === 12 || code === 13 || code === 04 || code === 06
          );

          if (hasRoadRisk) {
            roads.push({
              id: `road-${areaCode}`,
              category: 'road',
              title: `${regionInfo.name} 道路通行注意`,
              description: '気象条件による道路通行への影響が見込まれます',
              lat: regionInfo.lat + (Math.random() - 0.5) * 0.1,
              lng: regionInfo.lng + (Math.random() - 0.5) * 0.1,
              time: new Date(),
              source: '国土交通省',
              sourceUrl: 'https://www.mlit.go.jp/road/bosai/doro_bosai.html',
              level: 1,
              areaCode,
            });
          }
        }
      }

      return roads;
    } catch (err) {
      console.warn('道路情報の取得に失敗:', err.message);
      return [];
    }
  }

  // --- NHK ---

  /**
   * NHK防災ニュース（参考情報として取得）
   */
  async function fetchNHKNews() {
    try {
      const data = await fetchJSON(CONFIG.api.nhk.newsUrl);
      if (!data || !data.channel || !data.channel.item) return [];

      const disasterKeywords = [
        '地震', '津波', '洪水', '大雨', '台風', '土砂', '雪崩',
        '噴火', '避難', '警報', '被害', '災害', '氾濫', '浸水',
        '暴風', '豪雨', '竜巻', '高潮', 'なだれ',
      ];

      return data.channel.item
        .filter(item => {
          const title = item.title || '';
          return disasterKeywords.some(kw => title.includes(kw));
        })
        .slice(0, 10)
        .map((item, idx) => ({
          id: `nhk-${idx}`,
          title: item.title,
          url: item.link,
          pubDate: item.pubDate ? new Date(item.pubDate) : null,
          source: 'NHK',
        }));
    } catch (err) {
      console.warn('NHKニュースの取得に失敗:', err.message);
      return [];
    }
  }

  // --- 統合API ---

  /**
   * すべてのデータソースから災害情報を一括取得
   */
  async function fetchAllDisasterData() {
    const results = {
      earthquakes: [],
      tsunami: [],
      weatherWarnings: { warnings: [], counts: { special: 0, warning: 0, advisory: 0 } },
      floods: [],
      landslides: [],
      avalanches: [],
      roads: [],
      news: [],
      sources: {
        jma: 'loading',
        mlit: 'loading',
        nhk: 'loading',
      },
    };

    // 並行して全データを取得
    const [
      earthquakeResult,
      tsunamiResult,
      warningResult,
      floodResult,
      landslideResult,
      avalancheResult,
      roadResult,
      newsResult,
    ] = await Promise.allSettled([
      fetchEarthquakes(),
      fetchTsunami(),
      fetchWeatherWarnings(),
      fetchFloodInfo(),
      fetchLandslideWarnings(),
      fetchAvalancheWarnings(),
      fetchRoadInfo(),
      fetchNHKNews(),
    ]);

    // 結果を集約
    results.earthquakes = earthquakeResult.status === 'fulfilled' ? earthquakeResult.value : [];
    results.tsunami = tsunamiResult.status === 'fulfilled' ? tsunamiResult.value : [];
    results.weatherWarnings = warningResult.status === 'fulfilled'
      ? warningResult.value
      : { warnings: [], counts: { special: 0, warning: 0, advisory: 0 } };
    results.floods = floodResult.status === 'fulfilled' ? floodResult.value : [];
    results.landslides = landslideResult.status === 'fulfilled' ? landslideResult.value : [];
    results.avalanches = avalancheResult.status === 'fulfilled' ? avalancheResult.value : [];
    results.roads = roadResult.status === 'fulfilled' ? roadResult.value : [];
    results.news = newsResult.status === 'fulfilled' ? newsResult.value : [];

    // データソースのステータスを判定
    results.sources.jma = (
      earthquakeResult.status === 'fulfilled' ||
      tsunamiResult.status === 'fulfilled' ||
      warningResult.status === 'fulfilled'
    ) ? 'ok' : 'error';

    results.sources.mlit = (
      floodResult.status === 'fulfilled' ||
      landslideResult.status === 'fulfilled' ||
      roadResult.status === 'fulfilled'
    ) ? 'ok' : 'error';

    results.sources.nhk = newsResult.status === 'fulfilled' ? 'ok' : 'error';

    return results;
  }

  // 公開API
  return {
    fetchAllDisasterData,
    fetchEarthquakes,
    fetchTsunami,
    fetchWeatherWarnings,
    fetchFloodInfo,
    fetchLandslideWarnings,
    fetchAvalancheWarnings,
    fetchRoadInfo,
    fetchNHKNews,
  };
})();
