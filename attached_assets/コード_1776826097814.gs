/**
 * 🩵 ちゃい専用 進捗管理アプリ v4.2 🩵
 * シート:
 *   - 進捗管理       : メインデータ（必須）
 *     列: 案件名 / カットNo / 名前 / 作業内容 / ステータス / チェック者 / UP予定日 / 締切日
 *   - メンバー一覧   : A列=メンバー名（任意）
 *   - 作業一覧       : A列=作業名（任意）
 *   - 案件一覧       : A列=案件名, B列=区分(メイン/サブ)（任意：🐲/🐻表示に使用）
 */

const SHEET_NAME    = '進捗管理';
const MEMBERS_SHEET = 'メンバー一覧';
const WORK_SHEET    = '作業一覧';
const PROJECT_SHEET = '案件一覧';
// ========== Discord 通知 ==========
function setDiscordWebhook(url) {
  // 1回だけ実行してWebhook URLを保存（メニューからも呼べる）
  if (!/^https:\/\/(canary\.)?discord\.com\/api\/webhooks\//.test(String(url))) {
    throw new Error('DiscordのWebhook URLを入力してください');
  }
  PropertiesService.getScriptProperties().setProperty('DISCORD_WEBHOOK', String(url));
}

function _getDiscordWebhook() {
  return PropertiesService.getScriptProperties().getProperty('DISCORD_WEBHOOK') || '';
}

function _postToDiscord(content) {
  const url = _getDiscordWebhook();
  if (!url) throw new Error('Webhook未設定：メニュー「Discord Webhook設定」から設定してください。');
  const payload = { content: String(content).slice(0, 1900) }; // Discordの2000文字制限対策
  UrlFetchApp.fetch(url, {
    method: 'post',
    contentType: 'application/json',
    payload: JSON.stringify(payload),
    muteHttpExceptions: true
  });
}

// ========== メニュー / WebApp ==========
function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('進捗アプリ')
    .addItem('サイドバーを開く', 'showSidebar')
    .addItem('月次集計を更新', 'generateMonthlySummary')
    .addItem('Discord Webhook設定', 'promptSetDiscordWebhook')
    .addItem('今日の締切をDiscord通知', 'notifyDeadlinesTodayToDiscord')
    .addItem('毎朝9時にDiscord通知をセット', 'installDeadlineNotifier')
    .addToUi();

  try {
    generateMonthlySummary();
  } catch (e) {
    Logger.log('月次集計の自動更新をスキップ: ' + e.message);
  }
}
function getMonthlySummaryData(targetMonth) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sourceSheet = ss.getSheetByName('進捗管理');
  if (!sourceSheet) throw new Error('進捗管理シートが見つかりません');

  const data = sourceSheet.getDataRange().getValues();
  if (data.length < 2) return [];

  const headers = data[0];
  const rows = data.slice(1);

  const projectIdx = headers.indexOf('案件名');
  const cutIdx = headers.indexOf('カットNo');
  const nameIdx = headers.indexOf('担当者');
  const workIdx = headers.indexOf('作業内容');
  const statusIdx = headers.indexOf('ステータス');
  const endIdx = headers.indexOf('終了日');

  const required = [
    ['案件名', projectIdx],
    ['カットNo', cutIdx],
    ['担当者', nameIdx],
    ['作業内容', workIdx],
    ['ステータス', statusIdx],
    ['終了日', endIdx],
  ];
  const missing = required.filter(([_, idx]) => idx < 0).map(([name]) => name);
  if (missing.length) {
    throw new Error('必要な列が見つかりません: ' + missing.join(', '));
  }

  let monthDate;
  if (targetMonth) {
    monthDate = targetMonth instanceof Date ? targetMonth : new Date(targetMonth);
  } else {
    const today = new Date();
    monthDate = new Date(today.getFullYear(), today.getMonth(), 1);
  }
  if (isNaN(monthDate)) throw new Error('対象月が不正です');

  const start = new Date(monthDate.getFullYear(), monthDate.getMonth(), 1);
  const end = new Date(monthDate.getFullYear(), monthDate.getMonth() + 1, 1);
  const validStatuses = new Set(['完了', '提出済み']);
  const validWorks = ['LO', '原画', '2原', 'LO作監', '原画作監'];
  const byPerson = {};

  rows.forEach(row => {
    const project = String(row[projectIdx] || '').trim();
    const cut = String(row[cutIdx] || '').trim();
    const name = String(row[nameIdx] || '').trim();
    const work = String(row[workIdx] || '').trim();
    const status = String(row[statusIdx] || '').trim();
    const endVal = row[endIdx];

    if (!project || !cut || !name || !work || !status || !endVal) return;
    if (!validStatuses.has(status)) return;

    let finishedDate = null;
    if (endVal instanceof Date) {
      finishedDate = endVal;
    } else if (typeof endVal === 'string' && endVal.trim()) {
      const d = new Date(endVal);
      if (!isNaN(d)) finishedDate = d;
    }
    if (!finishedDate) return;
    if (finishedDate < start || finishedDate >= end) return;

    if (!byPerson[name]) {
      byPerson[name] = {
        LO: new Set(),
        原画: new Set(),
        '2原': new Set(),
        LO作監: new Set(),
        原画作監: new Set(),
        totalRows: new Set(),
        totalCuts: new Set(),
      };
    }

    const rowKey = `${project}__${cut}__${name}__${work}`;
    const cutKey = `${project}__${cut}__${name}`;

    if (validWorks.includes(work)) {
      byPerson[name][work].add(rowKey);
    }
    byPerson[name].totalRows.add(rowKey);
    byPerson[name].totalCuts.add(cutKey);
  });

  return Object.keys(byPerson)
    .sort((a, b) => a.localeCompare(b, 'ja'))
    .map(name => ({
      担当者: name,
      LO終了数: byPerson[name]['LO'].size,
      原画終了数: byPerson[name]['原画'].size,
      '2原終了数': byPerson[name]['2原'].size,
      LO作監終了数: byPerson[name]['LO作監'].size,
      原画作監終了数: byPerson[name]['原画作監'].size,
      総終了行数: byPerson[name].totalRows.size,
      総終了カット数: byPerson[name].totalCuts.size,
    }));
}

function showSidebar() {
  const html = HtmlService.createHtmlOutputFromFile('sidebar').setTitle('進捗管理アプリ');
  SpreadsheetApp.getUi().showSidebar(html);
}

function promptSetDiscordWebhook() {
  const ui = SpreadsheetApp.getUi();
  const res = ui.prompt('Discord Webhook URL を入力', 'https://discord.com/api/webhooks/....', ui.ButtonSet.OK_CANCEL);
  if (res.getSelectedButton() === ui.Button.OK) {
    setDiscordWebhook(res.getResponseText());
    ui.alert('保存しました！');
  }
}

function doGet() {
  return HtmlService.createHtmlOutputFromFile('sidebar')
    .setTitle('進捗管理アプリ')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

// ========== ユーティリティ ==========
function _getSheetByName(name) {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name);
  if (!sh) throw new Error(`シート「${name}」が見つかりません`);
  return sh;
}

function _getHeaderAndValues(sheetName) {
  const sh = _getSheetByName(sheetName);
  const values = sh.getDataRange().getValues();
  const headers = values.shift();
  return { headers, values, sheet: sh };
}

function _headerIndex(headers, name) {
  const idx = headers.indexOf(name);
  if (idx < 0) throw new Error(`列「${name}」が見つかりません（ヘッダを確認）`);
  return idx;
}

function _setCompletionDateForRow(sh, rowNumber, headers, status) {
  const endIdx = headers.indexOf('終了日');
  if (endIdx < 0) return;
  const range = sh.getRange(rowNumber, endIdx + 1);
  if (status === '完了' || status === '提出済み') {
    range.setValue(Utilities.formatDate(new Date(), 'Asia/Tokyo', 'yyyy/MM/dd'));
  } else {
    range.setValue('');
  }
}

// LO提出済み または 完了 → 作業内容を原画に変更（行は追加しない）
function _applyLoSubmittedRule(sh, rowNumber, headers, newStatus) {
  // Only trigger when status is "提出済み" or "完了"
  if (newStatus !== '提出済み' && newStatus !== '完了') return;
  const colWork = _headerIndex(headers, '作業内容') + 1;
  const colStatus = _headerIndex(headers, 'ステータス') + 1;
  const workCell = sh.getRange(rowNumber, colWork);
  const workValue = String(workCell.getValue()).trim();
  if (workValue === 'LO') {
    workCell.setValue('原画');
    sh.getRange(rowNumber, colStatus).setValue('素材待ち');
    try {
      const endCol = _headerIndex(headers, '終了日') + 1;
      sh.getRange(rowNumber, endCol).setValue('');
    } catch (e) {
      // ignore if column not found
    }
    // Clear UP予定日 and 締切日 if present
    try {
      const upCol = _headerIndex(headers, 'UP予定日') + 1;
      sh.getRange(rowNumber, upCol).setValue('');
    } catch (e) {
      // ignore if column not found
    }
    try {
      const dueCol = _headerIndex(headers, '締切日') + 1;
      sh.getRange(rowNumber, dueCol).setValue('');
    } catch (e) {
      // ignore if column not found
    }
    refreshColors();
  }
}

// ========== 色分け ==========
// 案件名・ステータス・締切日のみ色分け
function refreshColors() {
  const { headers, values, sheet } = _getHeaderAndValues(SHEET_NAME);
  const statusIdx = _headerIndex(headers, 'ステータス');
  const deadlineIdx = headers.indexOf('締切日');
  const projectIdx = _headerIndex(headers, '案件名');
  const today = new Date();
  // ステータス→色マップ
  const statusColorMap = {
    '素材待ち': '#ffe6e6',
    '作業前': '#fff2cc',
    '作業中': '#ffff99',
    'チェック待ち': '#c9daf8',
    '2原対応': '#d9ead3',
    // '戻し待ち': '#d9d2e9', // Removed
    '作業不要': '#fce5cd',
    '提出済み': '#b6d7a8',
    '完了': '#d3d3d3'
  };
  // Prepare color arrays for each relevant column
  const projColors = [];
  const statusColors = [];
  const deadlineColors = [];
  for (let r = 0; r < values.length; r++) {
    const status = values[r][statusIdx];
    const due = deadlineIdx >= 0 ? values[r][deadlineIdx] : '';
    let color = statusColorMap[status] || 'white';
    if (due) {
      const d = new Date(due);
      if (!isNaN(d)) {
        const diff = (d - today) / (1000 * 60 * 60 * 24);
        if (diff < 0) color = '#f8d7da';
        else if (diff < 1) color = '#fce5cd';
        else if (diff < 3) color = '#fff3cd';
      }
    }
    projColors.push([color]);
    statusColors.push([color]);
    deadlineColors.push([color]);
  }
  // Apply color to 案件名, ステータス, 締切日 only
  sheet.getRange(2, projectIdx + 1, projColors.length, 1).setBackgrounds(projColors);
  sheet.getRange(2, statusIdx + 1, statusColors.length, 1).setBackgrounds(statusColors);
  if (deadlineIdx >= 0) {
    sheet.getRange(2, deadlineIdx + 1, deadlineColors.length, 1).setBackgrounds(deadlineColors);
  }
  SpreadsheetApp.flush();
}

// ===== 案件ごとのDiscord Webhookマップ取得 =====
function _getProjectDiscordMap() {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('案件一覧');
  if (!sh) return {};
  const values = sh.getRange(2, 1, sh.getLastRow() - 1, 3).getValues(); // A:案件名, B:区分, C:Discord URL
  const map = {};
  values.forEach(([project, kind, url]) => {
    if (project && url) map[String(project).trim()] = String(url).trim();
  });
  return map;

    const status = (r[sIdx] || '').trim();
  if (['提出済み', '作業不要', '完了'].includes(status)) return;
}



// ===== 案件ごとにDiscordへ締切通知 =====
function notifyDeadlinesTodayToDiscord() {
  const { headers, values } = _getHeaderAndValues(SHEET_NAME);
  const pIdx = _headerIndex(headers, '案件名');
  const cIdx = _headerIndex(headers, 'カットNo');
  const nIdx = _headerIndex(headers, '担当者');
  const wIdx = _headerIndex(headers, '作業内容');
  const sIdx = _headerIndex(headers, 'ステータス');
  const dIdx = headers.indexOf('締切日');
  const chkIdx = _headerIndex(headers, 'チェック者');
  const tz = 'Asia/Tokyo';
  const todayStr = Utilities.formatDate(new Date(), tz, 'yyyy/MM/dd');
  const discordMap = _getProjectDiscordMap();

  const grouped = {}; // 案件 → チェック者ごと

  // データ整理
  values.forEach(r => {
    const proj = r[pIdx];
    const dueVal = r[dIdx];
    if (!proj || !dueVal) return;

    let dueStr = '';
    if (dueVal instanceof Date) {
      dueStr = Utilities.formatDate(dueVal, tz, 'yyyy/MM/dd');
    } else if (typeof dueVal === 'string') {
      const d = new Date(dueVal);
      if (!isNaN(d)) dueStr = Utilities.formatDate(d, tz, 'yyyy/MM/dd');
    }
    if (dueStr !== todayStr) return;

    const checker = r[chkIdx] || '（未設定）';
    if (!grouped[proj]) grouped[proj] = {};
    if (!grouped[proj][checker]) grouped[proj][checker] = [];
    grouped[proj][checker].push(r);
  });

  // 送信処理
  const mentionMap = {
  '中山': '<@.3chai>',
  'マイケル': '<@222222222222222222>'
};
  Object.keys(grouped).forEach(proj => {
    const webhook = discordMap[proj] || _getDiscordWebhook();
    let msg = `📢 **${proj} 本日締切一覧（${todayStr}）**\n\n`;

    Object.keys(grouped[proj]).forEach(checker => {
      msg += `👀 ${checker}さんチェック\n`;
      grouped[proj][checker].forEach(r => {
        msg += `　カット:${r[cIdx]}　${r[wIdx]}　${r[sIdx]}　担当：${r[nIdx]}\n`;
      });
      msg += '\n';
    });

    UrlFetchApp.fetch(webhook, {
      method: 'post',
      contentType: 'application/json',
      payload: JSON.stringify({ content: msg }),
    });
  });
}
// 時間主導トリガーのセット（毎朝9時/JST）
function installDeadlineNotifier() {
  // 既存の同名トリガーを整理
  ScriptApp.getProjectTriggers().forEach(t => {
    if (t.getHandlerFunction() === 'notifyDeadlinesTodayToDiscord') {
      ScriptApp.deleteTrigger(t);
    }
  });

  ScriptApp.newTrigger('notifyDeadlinesTodayToDiscord')
    .timeBased()
    .atHour(9) // JSTの9時
    .everyDays(1)
    .inTimezone('Asia/Tokyo')
    .create();

  SpreadsheetApp.getUi().alert('毎朝9時にDiscordへ締切通知を送るトリガーを設定しました！');
}

// ========== データ提供 ==========
function getAllData() {
  const { headers, values } = _getHeaderAndValues(SHEET_NAME);
  const uIdx = headers.indexOf('UP予定日');
  const dIdx = headers.indexOf('締切日');
  const endIdx = headers.indexOf('終了日');
  const noteIdx = headers.indexOf('備考'); // ← 追加
  const tz = Session.getScriptTimeZone() || 'Asia/Tokyo';
  const iconMap = getProjectIconMap();

  return values.map((row, i) => {
    const obj = {};
    headers.forEach((h, j) => {
      let v = row[j];
      if ((j === uIdx || j === dIdx || j === endIdx) && v) {
        if (v instanceof Date) {
          v = Utilities.formatDate(v, tz, 'yyyy-MM-dd');
        } else if (typeof v === 'string' && v.trim()) {
          const d = new Date(v);
          v = isNaN(d) ? '' : Utilities.formatDate(d, tz, 'yyyy-MM-dd');
        }
      }
      obj[h] = v;
    });

    // 🩵 備考列がなかった場合でも空文字で追加（安全対策）
    if (noteIdx < 0) obj['備考'] = '';

    obj["案件アイコン"] = iconMap[normalizeKey(row[headers.indexOf('案件名')])] || '';
    obj.__row = i + 2;
    return obj;
  });
}

function getMemberList() {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(MEMBERS_SHEET);
  if (!sh) return [];
  return sh.getRange('A2:A').getValues().flat().filter(String);
}

function getWorkList() {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(WORK_SHEET);
  if (!sh) return [];
  return sh.getRange('A2:A').getValues().flat().filter(String);
}

// ======================================
// 🩵 normalizeKey（案件名を安全に正規化）
// ======================================
function normalizeKey(str) {
  return String(str || '')
    .trim()
    .normalize('NFKC')
    .replace(/[・●◆★☆▶▷◉○•■□◇◆❖▪︎]/g, '') // ←中黒や装飾記号を削除
    .replace(/[\u3000\s]+/g, '')                 // 全角・半角スペースを除去
    .replace(/[Ａ-Ｚａ-ｚ０-９]/g, s =>
      String.fromCharCode(s.charCodeAt(0) - 0xFEE0)
    )
    .replace(/[‐－―–—]/g, '-') // ハイフン類統一
    .replace(/[〜～]/g, '~')   // チルダ統一
    .toLowerCase();
}

function getProjectIconMap() {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(PROJECT_SHEET);
  if (!sh) return {};
  const last = Math.max(2, sh.getLastRow());
  const rows = sh.getRange(2, 1, last - 1, 2).getValues().filter(r => r[0]);
  const map = {};

  rows.forEach(([name, kind]) => {
    const k = String(kind || '').trim();
    const key = normalizeKey(name);
    map[key] = (k === 'メイン') ? '🐲' : (k === 'サブ' ? '🐻' : '');
  });

  Logger.log('✅ iconMap: ' + JSON.stringify(map, null, 2)); // ←これだけでOK！
  return map;
}

// ========== 追加 / 更新 ==========
// ✅ 高速追加：複数カットをまとめて1回で書き込む（チェック者対応・案件の並び順維持）
function addMultiCutsByPerson(project, cutList, work, name, status, checker = '', kind = '') {
  const { headers, sheet, values } = _getHeaderAndValues(SHEET_NAME);
  const colProject = _headerIndex(headers, '案件名')   + 1;
  const colCut     = _headerIndex(headers, 'カットNo') + 1;
  const colName    = _headerIndex(headers, '担当者')   + 1;
  const colWork    = _headerIndex(headers, '作業内容') + 1;
  const colStatus  = _headerIndex(headers, 'ステータス')+ 1;
  const colChecker = headers.indexOf('チェック者') + 1;

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const projectSheet = ss.getSheetByName(PROJECT_SHEET);
  // ✅ 案件一覧に存在しなければ addProjectToSheet() で登録
  try {
    const addRes = addProjectToSheet(project, kind || 'メイン');
    if (addRes === 'ok') {
      Logger.log(`🆕 案件自動登録: ${project}`);
    } else {
      Logger.log(`✅ 既存案件: ${project}`);
    }
  } catch (e) {
    Logger.log(`⚠️ 案件登録チェック中にエラー: ${e.message}`);
  }

  // 最新の案件区分を再取得
  const projectMap = {};
  projectSheet.getRange("A2:B" + projectSheet.getLastRow()).getValues()
    .forEach(r => { if (r[0]) projectMap[r[0]] = r[1]; });

  const cuts = String(cutList).split(/[,\s、]+/).map(c => c.trim()).filter(Boolean);
  if (cuts.length === 0) return false;

  const kindDetected = projectMap[project] || 'メイン';
  let insertRow = values.length + 2;

  // 同案件が存在する場合 → 最後のその案件の直下に挿入
  for (let i = values.length - 1; i >= 0; i--) {
    if (values[i][colProject - 1] === project) {
      insertRow = i + 3;
      break;
    }
  }

  // 同案件が存在しない場合は案件の種類別に挿入位置決定
  if (insertRow === values.length + 2) {
    const allProjects = values.map(r => r[colProject - 1]);
    if (kindDetected === 'メイン') {
      // メイン案件の最後を探す
      let lastMainRow = 1;
      for (let i = values.length - 1; i >= 0; i--) {
        const projKind = projectMap[allProjects[i]] || '';
        if (projKind === 'メイン') {
          lastMainRow = i + 3;
          break;
        }
      }
      insertRow = lastMainRow;
    } else {
      // サブ案件は常に最後
      insertRow = values.length + 2;
    }
  }

  const newRows = cuts.map(cut => {
    const row = new Array(headers.length).fill('');
    row[colProject - 1] = project;
    row[colCut - 1]     = cut;
    row[colName - 1]    = name;
    row[colWork - 1]    = work;
    row[colStatus - 1]  = status;
    if (colChecker > 0) row[colChecker - 1] = checker || '';
    return row;
  });

  sheet.insertRows(insertRow, newRows.length);
  sheet.getRange(insertRow, 1, newRows.length, headers.length).setValues(newRows);
  SpreadsheetApp.flush();
  refreshColors();
  return true;
}

// ステータス更新（行番号で安全更新）
function updateStatusByRowNumber(rowNumber, newStatus) {
  const { headers, sheet } = _getHeaderAndValues(SHEET_NAME);
  const colStatus = _headerIndex(headers, 'ステータス') + 1;
  sheet.getRange(rowNumber, colStatus).setValue(newStatus);
  _setCompletionDateForRow(sheet, rowNumber, headers, newStatus);
  _applyLoSubmittedRule(sheet, rowNumber, headers, newStatus);
  refreshColors();
}

// ステータス更新（案件名+カットNo+名前で照合）
function updateStatusByRow(project, cutNo, name, newStatus) {
  // 🔹 2原対応は LOを変更しない
  if (newStatus === '2原対応') return;
  const { headers, values, sheet } = _getHeaderAndValues(SHEET_NAME);
  const pIdx = _headerIndex(headers, '案件名');
  const cIdx = _headerIndex(headers, 'カットNo');
  const nIdx = _headerIndex(headers, '担当者');
  const sCol = _headerIndex(headers, 'ステータス') + 1;

  const P = String(project).trim();
  const C = String(cutNo).trim();
  const N = String(name).trim();

  for (let i = 0; i < values.length; i++) {
    const matchProject = String(values[i][pIdx]).trim() === P;
    const matchCut     = String(values[i][cIdx]).trim() === C;
    const matchName    = String(values[i][nIdx]).trim() === N;

    if (matchProject && matchCut && matchName) {
      const rowNumber = i + 2;
      sheet.getRange(rowNumber, sCol).setValue(newStatus);
      _setCompletionDateForRow(sheet, rowNumber, headers, newStatus);
      _applyLoSubmittedRule(sheet, rowNumber, headers, newStatus);
      SpreadsheetApp.flush();
      refreshColors();
      return true;
    }
  }
  throw new Error('該当行が見つかりませんでした');
}

// 作業内容の更新
function updateWorkByRow(project, cutNo, name, newWork) {
  const { headers, values, sheet } = _getHeaderAndValues(SHEET_NAME);
  const pIdx = _headerIndex(headers, '案件名');
  const cIdx = _headerIndex(headers, 'カットNo');
  const nIdx = _headerIndex(headers, '担当者');
  const wCol = _headerIndex(headers, '作業内容') + 1;

  const P = String(project).trim();
  const C = String(cutNo).trim();
  const N = String(name).trim();

  for (let i = 0; i < values.length; i++) {
    const matchProject = String(values[i][pIdx]).trim() === P;
    const matchCut     = String(values[i][cIdx]).trim() === C;
    const matchName    = String(values[i][nIdx]).trim() === N;

    if (matchProject && matchCut && matchName) {
      sheet.getRange(i + 2, wCol).setValue(newWork);
      SpreadsheetApp.flush();
      refreshColors();
      return true;
    }
  }
  throw new Error('該当行が見つかりませんでした');
}

// 備考の更新
function updateNoteByRow(project, cutNo, name, note) {
  const { headers, values, sheet } = _getHeaderAndValues(SHEET_NAME);
  const pIdx = _headerIndex(headers, '案件名');
  const cIdx = _headerIndex(headers, 'カットNo');
  const nIdx = _headerIndex(headers, '担当者');
  const noteCol = _headerIndex(headers, '備考') + 1;

  const P = String(project).trim();
  const C = String(cutNo).trim();
  const N = String(name).trim();

  for (let i = 0; i < values.length; i++) {
    const matchP = String(values[i][pIdx]).trim() === P;
    const matchC = String(values[i][cIdx]).trim() === C;
    const matchN = String(values[i][nIdx]).trim() === N;

    if (matchP && matchC && matchN) {
      sheet.getRange(i + 2, noteCol).setValue(note);
      SpreadsheetApp.flush();
      return true;
    }
  }

  throw new Error('該当行が見つかりませんでした');
}

// 「2原対応」で次の担当を追加（LOの直下に挿入）・LO担当は「2原対応」で固定
function addSecondaryTask(project, cutNo, nextAssignee) {
  const { headers, values, sheet } = _getHeaderAndValues(SHEET_NAME);
  const colProject = _headerIndex(headers, '案件名') + 1;
  const colCut = _headerIndex(headers, 'カットNo') + 1;
  const colName = _headerIndex(headers, '担当者') + 1;
  const colWork = _headerIndex(headers, '作業内容') + 1;
  const colStatus = _headerIndex(headers, 'ステータス') + 1;
  const colChecker = _headerIndex(headers, 'チェック者') + 1;

  const P = String(project).trim();
  const C = String(cutNo).trim();

  let insertRow = null;
  let checkerValue = '';

  // 1. 元のLOまたは原画担当を「2原対応」に固定し、チェック者を記録
  for (let i = 0; i < values.length; i++) {
    const proj = String(values[i][_headerIndex(headers, '案件名')]).trim();
    const cut = String(values[i][_headerIndex(headers, 'カットNo')]).trim();
    const work = String(values[i][_headerIndex(headers, '作業内容')]).trim();
    if (proj === P && cut === C && (work.includes('LO') || work.includes('原画'))) {
      // LO or 原画担当のステータスを「2原対応」に固定
      sheet.getRange(i + 2, colStatus).setValue('2原対応');
      insertRow = i + 3; // LOまたは原画行の次に挿入
      checkerValue = values[i][_headerIndex(headers, 'チェック者')] || '';
      break;
    }
  }
  if (!insertRow) throw new Error('LOまたは原画行が見つかりませんでした');

  // 2. 新しい2原担当行を作成（作業内容「2原」、ステータス「作業前」で固定）
  sheet.insertRows(insertRow, 1);
  sheet.getRange(insertRow, colProject).setValue(P);
  sheet.getRange(insertRow, colCut).setValue(C);
  sheet.getRange(insertRow, colName).setValue(nextAssignee);
  sheet.getRange(insertRow, colWork).setValue('2原');
  sheet.getRange(insertRow, colStatus).setValue('作業前'); // 🟢 確実に「作業前」で初期化

  // 3. チェック者を元LOまたは原画担当から引き継ぐ
  if (colChecker > 0 && checkerValue) {
    sheet.getRange(insertRow, colChecker).setValue(checkerValue);
  }

  // 4. 念のためLOまたは原画担当のステータスを再度「2原対応」に固定
  sheet.getRange(insertRow - 1, colStatus).setValue('2原対応');

  SpreadsheetApp.flush();
  refreshColors();
}

// UP予定日の更新
function updateUpDateByRow(project, cutNo, name, newDate) {
  const { headers, values, sheet } = _getHeaderAndValues(SHEET_NAME);
  const pIdx = _headerIndex(headers, '案件名');
  const cIdx = _headerIndex(headers, 'カットNo');
  const nIdx = _headerIndex(headers, '担当者');
  const dateCol = _headerIndex(headers, 'UP予定日') + 1;

  const d = (newDate && !isNaN(Date.parse(newDate)))
    ? new Date(newDate + 'T09:00:00+09:00')  // JST補正で日付ズレ防止
    : '';

  for (let i = 0; i < values.length; i++) {
    // 型や空白を吸収して比較
    const matchProject = String(values[i][pIdx]).trim() === String(project).trim();
    const matchCut     = String(values[i][cIdx]).trim() === String(cutNo).trim();
    const matchName    = String(values[i][nIdx]).trim() === String(name).trim();

    if (matchProject && matchCut && matchName) {
      sheet.getRange(i + 2, dateCol).setValue(
        d
          ? Utilities.formatDate(d, 'Asia/Tokyo', 'yyyy/MM/dd')
          : ''
      );
      SpreadsheetApp.flush();
      refreshColors();
      return true;
    }
  }
  throw new Error('該当行が見つかりませんでした');
}

function updateDueDateByRow(project, cutNo, name, newDate) {
  const { headers, values, sheet } = _getHeaderAndValues(SHEET_NAME);
  const pIdx = _headerIndex(headers, '案件名');
  const cIdx = _headerIndex(headers, 'カットNo');
  const nIdx = _headerIndex(headers, '担当者');
  const dateCol = _headerIndex(headers, '締切日') + 1;

  const d = (newDate && !isNaN(Date.parse(newDate)))
    ? new Date(newDate + 'T09:00:00+09:00')  // JST補正で日付ズレ防止
    : '';

  for (let i = 0; i < values.length; i++) {
    const matchProject = String(values[i][pIdx]).trim() === String(project).trim();
    const matchCut     = String(values[i][cIdx]).trim() === String(cutNo).trim();
    const matchName    = String(values[i][nIdx]).trim() === String(name).trim();

    if (matchProject && matchCut && matchName) {
      sheet.getRange(i + 2, dateCol).setValue(
        d
          ? Utilities.formatDate(d, 'Asia/Tokyo', 'yyyy/MM/dd')
          : ''
      );
      SpreadsheetApp.flush();
      refreshColors();
      return true;
    }
  }
  throw new Error('該当行が見つかりませんでした');
}

// ========== 集計 / 取得（未設定は非表示） ==========
function getMemberSummary() {
  const { headers, values } = _getHeaderAndValues(SHEET_NAME);
  const nIdx = _headerIndex(headers, '担当者');
  const sIdx = _headerIndex(headers, 'ステータス');
  const pIdx = _headerIndex(headers, '案件名');
  const iconMap = getProjectIconMap();

  const sum = {};
  values.forEach(row => {
    const name = row[nIdx] || '未設定';
    if (!name || name === '未設定') return; // 非表示
    const st = row[sIdx] || '未設定';
    if (!sum[name]) sum[name] = {};
    sum[name].total = (sum[name].total || 0) + 1;
    sum[name][st]   = (sum[name][st]   || 0) + 1;
    // sum[name]["案件アイコン"] = iconMap[normalizeKey(row[pIdx])] || '';
  });
  return sum;
}

function getMemberCuts(name) {
  const { headers, values } = _getHeaderAndValues(SHEET_NAME);
  const nIdx = _headerIndex(headers, '担当者');
  const pIdx = _headerIndex(headers, '案件名');
  const cIdx = _headerIndex(headers, 'カットNo');
  const wIdx = _headerIndex(headers, '作業内容');
  const sIdx = _headerIndex(headers, 'ステータス');
  const chkIdx = _headerIndex(headers, 'チェック者');
  const uIdx = headers.indexOf('UP予定日');
  const dIdx = headers.indexOf('締切日');
  const endIdx = headers.indexOf('終了日');
  const noteIdx = headers.indexOf('備考');

  const tz = Session.getScriptTimeZone() || 'Asia/Tokyo';
  const iconMap = getProjectIconMap();

  return values
    .filter(r => r[nIdx] === name)
    .map(r => {
      let up = (uIdx >= 0) ? r[uIdx] : '';
      let due = (dIdx >= 0) ? r[dIdx] : '';
      let end = (endIdx >= 0) ? r[endIdx] : '';

      if (up instanceof Date) up = Utilities.formatDate(up, tz, 'yyyy-MM-dd');
      if (due instanceof Date) due = Utilities.formatDate(due, tz, 'yyyy-MM-dd');
      if (end instanceof Date) end = Utilities.formatDate(end, tz, 'yyyy-MM-dd');

      if (typeof up === 'string' && up.trim()) {
        const d = new Date(up);
        up = isNaN(d) ? '' : Utilities.formatDate(d, tz, 'yyyy-MM-dd');
      }
      if (typeof due === 'string' && due.trim()) {
        const d = new Date(due);
        due = isNaN(d) ? '' : Utilities.formatDate(d, tz, 'yyyy-MM-dd');
      }
      if (typeof end === 'string' && end.trim()) {
        const d = new Date(end);
        end = isNaN(d) ? '' : Utilities.formatDate(d, tz, 'yyyy-MM-dd');
      }

      return {
        案件名: r[pIdx],
        案件アイコン: iconMap[normalizeKey(r[pIdx])] || '',
        カットNo: r[cIdx],
        作業内容: r[wIdx],
        ステータス: r[sIdx],
        チェック者: r[chkIdx] || '',
        UP予定日: up || '',
        締切日: due || '',
        終了日: end || '',
        備考: (noteIdx >= 0 ? r[noteIdx] : '') || ''
      };
    });
}

function getAllMemberCutsGrouped() {
  const { headers, values } = _getHeaderAndValues(SHEET_NAME);
  const nIdx = _headerIndex(headers, '担当者');
  const pIdx = _headerIndex(headers, '案件名');
  const cIdx = _headerIndex(headers, 'カットNo');
  const wIdx = _headerIndex(headers, '作業内容');
  const sIdx = _headerIndex(headers, 'ステータス');
  const chkIdx = _headerIndex(headers, 'チェック者');
  const uIdx = headers.indexOf('UP予定日');
  const dIdx = headers.indexOf('締切日');
  const endIdx = headers.indexOf('終了日');
  const noteIdx = headers.indexOf('備考');

  const tz = Session.getScriptTimeZone() || 'Asia/Tokyo';
  const iconMap = getProjectIconMap();
  const grouped = {};

  values.forEach(r => {
    const name = r[nIdx];
    if (!name || name === '未設定') return;

    let up = (uIdx >= 0) ? r[uIdx] : '';
    let due = (dIdx >= 0) ? r[dIdx] : '';
    let end = (endIdx >= 0) ? r[endIdx] : '';

    if (up instanceof Date) up = Utilities.formatDate(up, tz, 'yyyy-MM-dd');
    if (due instanceof Date) due = Utilities.formatDate(due, tz, 'yyyy-MM-dd');
    if (end instanceof Date) end = Utilities.formatDate(end, tz, 'yyyy-MM-dd');

    if (typeof up === 'string' && up.trim()) {
      const d = new Date(up);
      up = isNaN(d) ? '' : Utilities.formatDate(d, tz, 'yyyy-MM-dd');
    }
    if (typeof due === 'string' && due.trim()) {
      const d = new Date(due);
      due = isNaN(d) ? '' : Utilities.formatDate(d, tz, 'yyyy-MM-dd');
    }
    if (typeof end === 'string' && end.trim()) {
      const d = new Date(end);
      end = isNaN(d) ? '' : Utilities.formatDate(d, tz, 'yyyy-MM-dd');
    }

    if (!grouped[name]) grouped[name] = [];
    grouped[name].push({
      案件名: r[pIdx],
      案件アイコン: iconMap[normalizeKey(r[pIdx])] || '',
      カットNo: r[cIdx],
      作業内容: r[wIdx],
      ステータス: r[sIdx],
      チェック者: r[chkIdx] || '',
      UP予定日: up || '',
      締切日  : due || '',
      終了日: end || '',
      備考: (noteIdx >= 0 ? r[noteIdx] : '') || ''
    });
  });

  return grouped;
}
// 案件ごとの集計（LO原画 / 2原 / 作監 / 原画作監 に分類）
// 案件ごとの集計（案件一覧B列で「メイン」だけを対象）
function getCutsByProjectGrouped() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName("進捗管理");
  const projectSheet = ss.getSheetByName("案件一覧");

  if (!sheet || !projectSheet) throw new Error("シートが見つかりません");

  const values = sheet.getDataRange().getValues();
  const headers = values.shift();

  const projectIndex = headers.indexOf("案件名");
  const cutIndex = headers.indexOf("カットNo");
  const nameIndex = headers.indexOf("担当者");
  const workIndex = headers.indexOf("作業内容");
  const statusIndex = headers.indexOf("ステータス");

  // 🔹 案件一覧から「メイン案件」だけを抽出
  const projectData = projectSheet.getDataRange().getValues();
  const mainProjects = projectData
    .filter(r => r[0] && r[1] === "メイン") // A列=案件名, B列=メイン/サブ
    .map(r => r[0]);

  const activeStates = ["作業前", "作業中", "チェック待ち", "リテイク"];
  const grouped = {};

  values.forEach(row => {
    const project = row[projectIndex];
    if (!mainProjects.includes(project)) return; // サブ案件は除外

    const cutRaw = row[cutIndex];
    const cut = String(cutRaw || "").replace(/^C[-_]?/, "");
    const name = row[nameIndex];
    const work = row[workIndex];
    const status = row[statusIndex];

    if (!project || !cut) return;

    if (!grouped[project]) grouped[project] = {};
    if (!grouped[project][cut]) grouped[project][cut] = [];

    const existing = grouped[project][cut][0] || {
      "LO原画": "",
      "2原": "",
      "LO作監": "",
      "原画作監": "",
      "作業中区分": "",
      "_states": []
    };

    if (work && work.includes("LO作監")) existing["LO作監"] = name;
    else if (work && work.includes("原画作監")) existing["原画作監"] = name;
    else if (work && work.includes("2原")) existing["2原"] = name;
    else if (work && (work.includes("LO") || work.includes("原画") || work.includes("大ラフ"))) existing["LO原画"] = name;

    if (status && work) existing["_states"].push({ work, status });

    grouped[project][cut][0] = existing;
  });

  Object.values(grouped).forEach(projectCuts => {
    Object.values(projectCuts).forEach(cutArr => {
      const o = cutArr[0];
      if (!o) return;

      const states = o["_states"] || [];
      const active = states.filter(s => activeStates.includes(s.status));
      const targetList = active.length > 0 ? active : states;

      const labels = targetList.map(s => `${s.work || ""}${s.status || ""}`);
      o["作業中区分"] = [...new Set(labels)].join("／");

      if (!o["LO作監"] && o["原画作監"]) {
        o["LO作監"] = o["原画作監"];
      }

      delete o["_states"];
    });
  });

  Logger.log("✅ groupedProjects: " + JSON.stringify(grouped, null, 2));
  return grouped;
}


function testIconMap() {
  const map = getProjectIconMap();
  Logger.log(JSON.stringify(map, null, 2));
}

// ========== チェック一覧 ==========
function getCheckList() {
  const { headers, values } = _getHeaderAndValues(SHEET_NAME);
  const pIdx = _headerIndex(headers, '案件名');
  const cIdx = _headerIndex(headers, 'カットNo');
  const nIdx = _headerIndex(headers, '担当者');
  const wIdx = _headerIndex(headers, '作業内容');
  const sIdx = _headerIndex(headers, 'ステータス');
  const chkIdx = _headerIndex(headers, 'チェック者');
  const dIdx = headers.indexOf('締切日');
  const noteIdx = headers.indexOf('備考');
  const tz = Session.getScriptTimeZone() || 'Asia/Tokyo';
  const iconMap = getProjectIconMap();
  const checkList = {};

  values.forEach(r => {
    const status = String(r[sIdx]).trim();
    const checker = String(r[chkIdx] || '').trim();

    if (['チェック待ち', '中山チェック待ち', 'マイケルチェック待ち'].includes(status)) {
      // 🪄 ステータスに応じて自動でチェック者を割り当て
      let assignedChecker = checker;
      if (status === '中山チェック待ち') assignedChecker = '中山';
      if (status === 'マイケルチェック待ち') assignedChecker = 'マイケル';

      if (!assignedChecker) return; // チェック者が空ならスキップ

      let due = '';
      if (dIdx >= 0 && r[dIdx]) {
        const val = r[dIdx];
        if (val instanceof Date) {
          due = Utilities.formatDate(val, tz, 'yyyy-MM-dd');
        } else if (typeof val === 'string' && val.trim()) {
          const d = new Date(val);
          if (!isNaN(d)) due = Utilities.formatDate(d, tz, 'yyyy-MM-dd');
        }
      }

      if (!checkList[assignedChecker]) checkList[assignedChecker] = [];
      checkList[assignedChecker].push({
        案件名: r[pIdx],
        案件アイコン: iconMap[normalizeKey(r[pIdx])] || '',
        カットNo: r[cIdx],
        担当者: r[nIdx],
        作業内容: r[wIdx],
        ステータス: status,
        締切日: due,
        備考: (noteIdx >= 0 ? r[noteIdx] : '') || ''
      });
    }
  });

  Logger.log('✅ checkList: ' + JSON.stringify(checkList, null, 2));
  return checkList;
}

// チェック者一覧取得
function getCheckerList() {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("チェック者");
  if (!sh) return [];
  const values = sh.getRange("A2:A" + sh.getLastRow()).getValues().flat().filter(String);
  return values;
}

// チェック者を更新
function updateCheckerByRow(project, cutNo, name, newChecker) {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_NAME);
  const data = sh.getDataRange().getValues();
  const headers = data[0];
  const pIdx = headers.indexOf('案件名');
  const cIdx = headers.indexOf('カットNo');
  const nIdx = headers.indexOf('担当者');
  const chkIdx = headers.indexOf('チェック者');

  const P = String(project).trim();
  const C = String(cutNo).trim();
  const N = String(name).trim();

  for (let i = 1; i < data.length; i++) {
    const matchProject = String(data[i][pIdx]).trim() === P;
    const matchCut     = String(data[i][cIdx]).trim() === C;
    const matchName    = String(data[i][nIdx]).trim() === N;

    if (matchProject && matchCut && matchName) {
      sh.getRange(i + 1, chkIdx + 1).setValue(newChecker || '');
      SpreadsheetApp.flush();
      refreshColors();
      return "OK";
    }
  }
  return "Not found";
}



// ✅ 高速削除：残すデータのみ再配置（数百件削除でも爆速）
function deleteRowsByKeys(keys) {
  const { headers, values, sheet } = _getHeaderAndValues(SHEET_NAME);
  const pIdx = _headerIndex(headers, '案件名');
  const cIdx = _headerIndex(headers, 'カットNo');
  const nIdx = _headerIndex(headers, '担当者');

  const keySet = new Set(keys.map(k => `${k.project}__${k.cutNo}__${k.name}`));

  // 残す行を抽出
  const remaining = values.filter(r => {
    const key = `${r[pIdx]}__${r[cIdx]}__${r[nIdx]}`;
    return !keySet.has(key);
  });

  // 旧データをクリア → 残すデータを一括書き戻し
  const lastRow = sheet.getLastRow();
  if (lastRow > 1) {
    sheet.getRange(2, 1, lastRow - 1, headers.length).clearContent();
  }

  if (remaining.length > 0) {
    sheet.getRange(2, 1, remaining.length, headers.length).setValues(remaining);
  }

  // Only call flush and color update once after all operations
  SpreadsheetApp.flush();
  refreshColors();
  return true;
}
function getMemberListForDropdown() {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('メンバー一覧');
  if (!sh) return [];
  return sh.getRange('A2:A' + sh.getLastRow()).getValues().flat().filter(String);
}

// ✅ 担当者更新（全データ表のプルダウン変更用）
function updateAssignee(project, cutNo, oldName, newName) {
  const { headers, values, sheet } = _getHeaderAndValues(SHEET_NAME);
  const pIdx = _headerIndex(headers, '案件名');
  const cIdx = _headerIndex(headers, 'カットNo');
  const nIdx = _headerIndex(headers, '担当者');

  const P = String(project).trim();
  const C = String(cutNo).trim();
  const O = String(oldName).trim();
  const N = String(newName).trim();

  Logger.log(`🪄 担当者更新リクエスト: ${P}, ${C}, ${O} → ${N}`);

  let found = false;

  for (let i = 0; i < values.length; i++) {
    const matchP = String(values[i][pIdx]).trim() === P;
    const matchC = String(values[i][cIdx]).trim() === C;
    const matchN = String(values[i][nIdx]).trim() === O;

    if (matchP && matchC && matchN) {
      sheet.getRange(i + 2, nIdx + 1).setValue(N);
      found = true;
      Logger.log(`✅ 担当者変更成功: 案件=${P}, カット=${C}, 行=${i + 2}`);
      break;
    }
  }

  if (!found) {
    Logger.log(`⚠️ 該当行が見つかりません: 案件=${P}, カット=${C}, 担当=${O}`);
    throw new Error('該当行が見つかりませんでした');
  }

  SpreadsheetApp.flush();
  refreshColors();
  return 'OK';
}

// ✅ メンバー一覧からプルダウン候補を取得
function getMemberListForDropdown() {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(MEMBERS_SHEET);
  if (!sh) return [];
  return sh.getRange('A2:A' + sh.getLastRow()).getValues().flat().filter(String);
}
function getProjectListForDropdown() {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(PROJECT_SHEET);
  if (!sh) return [];
  return sh.getRange('A2:A' + sh.getLastRow()).getValues().flat().filter(String);
}

function backupSheetDaily() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const name = ss.getName() + ' バックアップ ' +
               Utilities.formatDate(new Date(), 'Asia/Tokyo', 'yyyyMMdd_HHmm');
  ss.copy(name);
}

// ✅ チェック一覧専用：中山・マイケルチェック待ち対応
function updateStatusAndAssignee(project, cutNo, oldName, status, newAssignee) {
  const { headers, values, sheet } = _getHeaderAndValues(SHEET_NAME);
  const pIdx = _headerIndex(headers, '案件名');
  const cIdx = _headerIndex(headers, 'カットNo');
  const nIdx = _headerIndex(headers, '担当者');
  const sIdx = _headerIndex(headers, 'ステータス');
  const checkerIdx = _headerIndex(headers, 'チェック者'); // 🆕 追加

  const P = String(project).trim();
  const C = String(cutNo).trim();
  const O = String(oldName).trim();

  for (let i = 0; i < values.length; i++) {
    const matchP = String(values[i][pIdx]).trim() === P;
    const matchC = String(values[i][cIdx]).trim() === C;
    const matchN = String(values[i][nIdx]).trim() === O;

    if (matchP && matchC && matchN) {
      const row = i + 2;
      let finalStatus = status;
      let finalChecker = values[i][checkerIdx] || '';

      // 🪄 ステータスに応じてチェック者だけ変更
      if (status === '中山チェック待ち') {
        finalStatus = 'チェック待ち';
        finalChecker = '中山';
      } else if (status === 'マイケルチェック待ち') {
        finalStatus = 'チェック待ち';
        finalChecker = 'マイケル';
      }

      sheet.getRange(row, sIdx + 1).setValue(finalStatus);
      sheet.getRange(row, checkerIdx + 1).setValue(finalChecker); // ✅ チェック者だけ変更
      _setCompletionDateForRow(sheet, row, headers, finalStatus);
      SpreadsheetApp.flush();
      refreshColors();
      return true;
    }
  }
  throw new Error('該当行が見つかりませんでした');
}

// ✅ チェック一覧専用：チェック者のみ更新版
function updateStatusAndChecker(project, cutNo, oldName, status, newChecker) {
  const { headers, values, sheet } = _getHeaderAndValues(SHEET_NAME);
  const pIdx = _headerIndex(headers, '案件名');
  const cIdx = _headerIndex(headers, 'カットNo');
  const nIdx = _headerIndex(headers, '担当者');
  const sIdx = _headerIndex(headers, 'ステータス');
  const checkerIdx = _headerIndex(headers, 'チェック者');

  const P = String(project).trim();
  const C = String(cutNo).trim();
  const O = String(oldName).trim();

  for (let i = 0; i < values.length; i++) {
    const matchP = String(values[i][pIdx]).trim() === P;
    const matchC = String(values[i][cIdx]).trim() === C;
    const matchN = String(values[i][nIdx]).trim() === O;

    if (matchP && matchC && matchN) {
      const row = i + 2;
      let finalStatus = status;
      let finalChecker = newChecker || values[i][checkerIdx] || '';

      // 🪄 ステータスに応じてチェック者だけ変更
      if (status === '中山チェック待ち') {
        finalStatus = 'チェック待ち';
        finalChecker = '中山';
      } else if (status === 'マイケルチェック待ち') {
        finalStatus = 'チェック待ち';
        finalChecker = 'マイケル';
      }
      // preserve チェックOK ステータス
      // ✅ チェック者画面対応: 「チェック待ち」「チェックOK」「リテイク」も許可
      if (['チェック待ち', 'チェックOK', 'リテイク'].includes(status)) {
        finalStatus = status;
      }

      sheet.getRange(row, sIdx + 1).setValue(finalStatus);
      sheet.getRange(row, checkerIdx + 1).setValue(finalChecker);
      _setCompletionDateForRow(sheet, row, headers, finalStatus);
      SpreadsheetApp.flush();
      refreshColors();
      return true;
    }
  }

  throw new Error('該当行が見つかりませんでした');
}



// ======================================
// 🩷 addProjectToSheet（重複検出＋登録）
// ======================================
function addProjectToSheet(projectName, projectType) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const projectSheet = ss.getSheetByName(PROJECT_SHEET);
  if (!projectSheet) throw new Error('案件一覧シートが見つかりません');

  const project = String(projectName || '').trim();
  if (!project) throw new Error('案件名が空です');
  const type = String(projectType || 'メイン').trim();

  // 既存案件の一覧を取得
  const lastRow = projectSheet.getLastRow();
  let existingNames = [];
  if (lastRow > 1) {
    const raw = projectSheet.getRange(2, 1, lastRow - 1, 1).getValues().flat();
    existingNames = raw
      .map(v => normalizeKey(v))
      .filter(v => v && v !== 'undefined' && v !== 'null');
  }

  const normalizedNew = normalizeKey(project);

  // 🔹 完全一致チェック（中黒・全角・スペース・大文字小文字・記号すべて無視）
  const isDuplicate = existingNames.some(v => v === normalizedNew);
  if (isDuplicate) {
    Logger.log(`⚠️ ${project} は既に登録済み（normalized=${normalizedNew}）`);
    return 'exists';
  }

  // 🔹 新規登録
  projectSheet.appendRow([project, type, '']);
  SpreadsheetApp.flush();
  Logger.log(`🆕 新規案件追加: ${project} (${type})`);
  return 'ok';
}

function getNotice() {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('お知らせ');
  if (!sh) return '';
  const values = sh.getRange('A1:A').getValues().flat().filter(String);
  return values.join('\n');
}

// ================================
// 🧾 チェック者ごとのカット一覧を取得（アイコン対応・安全版）
// ================================
function getCheckerCuts(checkerName) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName('進捗管理');
  const values = sheet.getDataRange().getValues();
  const headers = values.shift();

  const iconMap = getProjectIconMap();
  const data = [];

  const projectIndex = headers.indexOf('案件名');
  const cutIndex = headers.indexOf('カットNo');
  const nameIndex = headers.indexOf('担当者');
  const workIndex = headers.indexOf('作業内容');
  const statusIndex = headers.indexOf('ステータス');
  const checkerIndex = headers.indexOf('チェック者');
  const dueIndex = headers.indexOf('締切日');
  const noteIdx = headers.indexOf('備考');
  const tz = Session.getScriptTimeZone() || 'Asia/Tokyo';

  for (let i = 0; i < values.length; i++) {
    const row = values[i];
    const project = String(row[projectIndex] || '');
    const cut = row[cutIndex];
    const person = row[nameIndex];
    const work = row[workIndex];
    const status = String(row[statusIndex] || '').trim();
    let checker = String(row[checkerIndex] || '').trim();

    // 🪄 ステータスが「中山チェック待ち」などでも判定OK
    if (status === '中山チェック待ち') checker = '中山';
    if (status === 'マイケルチェック待ち') checker = 'マイケル';

    // 対象チェック者かつ、ステータスが「チェック待ち／中山チェック待ち／マイケルチェック待ち」のみ表示
    if (
      checker === checkerName &&
      ['チェック待ち', '中山チェック待ち', 'マイケルチェック待ち'].includes(status)
    ) {
      let due = '';
      const dueVal = row[dueIndex];
      if (dueVal instanceof Date) {
        due = Utilities.formatDate(dueVal, tz, 'yyyy-MM-dd');
      } else if (typeof dueVal === 'string' && dueVal.trim()) {
        const d = new Date(dueVal);
        if (!isNaN(d)) due = Utilities.formatDate(d, tz, 'yyyy-MM-dd');
      }

      data.push({
        '案件名': project,
        '案件アイコン': iconMap[normalizeKey(project)] || '',
        'カットNo': cut,
        '作業内容': work,
        '担当者': person,
        'ステータス': status,
        '締切日': due,
        '備考': (noteIdx >= 0 ? row[noteIdx] : '') || ''
      });
    }
  }

  Logger.log('✅ getCheckerCuts result: ' + JSON.stringify(data, null, 2));
  return data;
}

function updateSupervisorStatus(projectName, cutNo, workType, newStatus) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName('進捗管理');
  if (!sheet) throw new Error('シート「進捗管理」が見つかりません');

  const data = sheet.getDataRange().getValues();
  const headers = data[0];
  const colProject = headers.indexOf('案件名');
  const colCut = headers.indexOf('カットNo');
  const colWork = headers.indexOf('作業内容');
  const colStatus = headers.indexOf('ステータス');

  if (colProject < 0 || colCut < 0 || colWork < 0 || colStatus < 0) {
    throw new Error('案件名／カットNo／作業内容／ステータス列が見つかりません');
  }

  let updated = false;
  for (let i = 1; i < data.length; i++) {
    const project = String(data[i][colProject]).trim();
    const cut = String(data[i][colCut]).trim();
    const work = String(data[i][colWork]).trim();

    if (project === projectName && cut === String(cutNo) && work === workType) {
      sheet.getRange(i + 1, colStatus + 1).setValue(newStatus);
      _setCompletionDateForRow(sheet, i + 1, headers, newStatus);
      Logger.log(`🩵 ${projectName} Cut${cutNo} の ${workType} のステータスを「${newStatus}」に変更しました`);
      updated = true;
    }
  }

  if (!updated) {
    Logger.log(`⚠️ ${projectName} Cut${cutNo} の ${workType} が見つかりませんでした`);
  }

  SpreadsheetApp.flush();
}

function generateMonthlySummary() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sourceSheet = ss.getSheetByName('進捗管理');
  const summarySheet = ss.getSheetByName('月次集計') || ss.insertSheet('月次集計');

  if (!sourceSheet) throw new Error('進捗管理シートが見つかりません');

  const data = sourceSheet.getDataRange().getValues();
  if (data.length < 2) throw new Error('進捗管理シートにデータがありません');

  const headers = data[0];
  const projectIdx = headers.indexOf('案件名');
  const cutIdx = headers.indexOf('カットNo');
  const nameIdx = headers.indexOf('担当者');
  const required = [
    ['案件名', projectIdx],
    ['カットNo', cutIdx],
    ['担当者', nameIdx],
  ];
  const missing = required.filter(([_, idx]) => idx < 0).map(([name]) => name);
  if (missing.length) {
    throw new Error('必要な列が見つかりません: ' + missing.join(', '));
  }

  let targetMonth = summarySheet.getRange('B1').getValue();
  if (!targetMonth) {
    const today = new Date();
    targetMonth = new Date(today.getFullYear(), today.getMonth(), 1);
    summarySheet.getRange('A1').setValue('対象月');
    summarySheet.getRange('B1').setValue(targetMonth);
  }

  const monthDate = targetMonth instanceof Date ? targetMonth : new Date(targetMonth);
  if (isNaN(monthDate)) throw new Error('月次集計!B1 の対象月が不正です');

  const start = new Date(monthDate.getFullYear(), monthDate.getMonth(), 1);

  const summaryRows = getMonthlySummaryData(start);

  const output = [
    ['対象月', start],
    [],
    ['担当者', 'LO終了数', '原画終了数', '2原終了数', 'LO作監終了数', '原画作監終了数', '総終了行数', '総終了カット数']
  ];

  summaryRows.forEach(row => {
    output.push([
      row['担当者'],
      row['LO終了数'],
      row['原画終了数'],
      row['2原終了数'],
      row['LO作監終了数'],
      row['原画作監終了数'],
      row['総終了行数'],
      row['総終了カット数']
    ]);
  });

  summarySheet.clearContents();
  summarySheet.getRange(1, 1, output.length, output[0].length).setValues(output);

  summarySheet.getRange('A1').setValue('対象月');
  summarySheet.getRange('B1').setValue(start);
  summarySheet.getRange('B1').setNumberFormat('yyyy/MM/dd');

  if (output.length > 3) {
    summarySheet.getRange(3, 1, 1, 8).setFontWeight('bold');
  }

  summarySheet.autoResizeColumns(1, 8);
}
