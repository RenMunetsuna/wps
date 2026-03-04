/**
 * 今日のスケジュール + WPSタスク統合ビュー
 * カレンダーの予定を取得し、空き時間にWPSタスクを割り当てるシート
 *
 * GASエディタに追加後、Main.gs の onOpen() 内に以下を追加:
 *   menu.addItem('今日のビュー', 'updateTodayView');
 */

const SHEET_TODAY_NAME = 'Today';
const TODAY_START_HOUR = 10;
const TODAY_END_HOUR = 21;
const TODAY_SLOT_MIN = 30;

function updateTodayView() {
  const ss = getGSS_();
  let sheet = ss.getSheetByName(SHEET_TODAY_NAME);
  if (!sheet) sheet = ss.insertSheet(SHEET_TODAY_NAME, 0);
  sheet.clear();

  const today = new Date();
  const tz = Session.getScriptTimeZone();
  const todayStr = Utilities.formatDate(today, tz, 'yyyy/MM/dd (E)');
  const todayMid = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();

  // ========== 左側: カレンダー ==========
  sheet.getRange('A1').setValue(todayStr).setFontSize(14).setFontWeight('bold');
  sheet.getRange('A1:D1').merge();

  sheet.getRange('A2:D2').setValues([['時間', '予定 / タスク', 'ソース', 'メモ']])
    .setFontWeight('bold').setBackground('#4285f4').setFontColor('#ffffff');

  // カレンダーイベント取得
  const dayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate(), TODAY_START_HOUR, 0);
  const dayEnd   = new Date(today.getFullYear(), today.getMonth(), today.getDate(), TODAY_END_HOUR, 0);
  const allEvents = CalendarApp.getDefaultCalendar().getEvents(dayStart, dayEnd);

  const isIgnored = ev => ev.isAllDayEvent() || (ev.getStartTime() <= dayStart && ev.getEndTime() >= dayEnd);
  const timedEvents = allEvents.filter(ev => !isIgnored(ev));
  const allDayEvents = allEvents.filter(ev => isIgnored(ev));

  if (allDayEvents.length > 0) {
    const allDayNames = allDayEvents.map(ev => ev.getTitle()).join(', ');
    sheet.getRange('A1').setNote('終日: ' + allDayNames);
  }

  // タイムスロット生成
  const totalSlots = (TODAY_END_HOUR - TODAY_START_HOUR) * (60 / TODAY_SLOT_MIN);
  const slotData = [];
  const slotBgs  = [];

  for (let i = 0; i < totalSlots; i++) {
    const s = new Date(dayStart.getTime() + i * TODAY_SLOT_MIN * 60000);
    const e = new Date(s.getTime() + TODAY_SLOT_MIN * 60000);
    const time = Utilities.formatDate(s, tz, 'HH:mm');

    const matched = timedEvents.filter(ev => ev.getStartTime() < e && ev.getEndTime() > s);

    let title = '', src = '空き';
    let bg = ['#ffffff', '#f8f9fa', '#f8f9fa', '#ffffff'];

    if (matched.length > 0) {
      title = matched.map(ev => ev.getTitle()).join(' / ');
      src = 'カレンダー';
      bg = ['#e8f0fe', '#e8f0fe', '#e8f0fe', '#e8f0fe'];
    }

    slotData.push([time, title, src, '']);
    slotBgs.push(bg);
  }

  sheet.getRange(3, 1, slotData.length, 4).setValues(slotData);
  sheet.getRange(3, 1, slotData.length, 4).setBackgrounds(slotBgs);
  sheet.getRange(3, 1, slotData.length, 1).setFontWeight('bold');

  // ========== 右側: アクティブタスク ==========
  const TC = 6; // Column F

  sheet.getRange(1, TC).setValue('アクティブタスク（期限順）')
    .setFontSize(14).setFontWeight('bold');
  sheet.getRange(1, TC, 1, 4).merge();

  sheet.getRange(2, TC, 1, 4)
    .setValues([['プロジェクト', 'タスク名', 'ステータス', '期限']])
    .setFontWeight('bold').setBackground('#fbbc04');

  const schedSheet = ss.getSheetByName('Schedule');
  const tasks = [];

  if (schedSheet && schedSheet.getLastRow() >= ROW_TASK_DATA) {
    const numRows = schedSheet.getLastRow() - ROW_TASK_DATA + 1;
    const dataRange = schedSheet.getRange(ROW_TASK_DATA, 1, numRows, COL_MEMO);
    const rows = dataRange.getDisplayValues();
    const richRows = dataRange.getRichTextValues();
    let currentProject = '';

    for (let ri = 0; ri < rows.length; ri++) {
      const r  = rows[ri];
      const rr = richRows[ri];
      const id     = r[COL_ID - 1];
      const nameG  = r[COL_TASK_MILESTONE - 1];
      const nameH  = r[COL_TASK_PARENT - 1];
      const nameI  = r[COL_TASK_CHILD - 1];
      const status = r[COL_STATUS - 1];
      const prog   = r[COL_PROGRESS - 1];
      const sDate  = r[COL_SDATE - 1];
      const eDate  = r[COL_EDATE - 1];

      if (!id) continue;

      if (id.indexOf('-') === -1) {
        currentProject = nameG || '';
        continue;
      }

      let name = '', nameRtv = null;
      if (nameH) { name = nameH; nameRtv = rr[COL_TASK_PARENT - 1]; }
      else if (nameI) { name = nameI; nameRtv = rr[COL_TASK_CHILD - 1]; }
      else if (nameG) { name = nameG; nameRtv = rr[COL_TASK_MILESTONE - 1]; }
      if (!name) continue;
      if (status === '完了' || Number(prog) >= 100) continue;
      if (!sDate && !eDate) continue;

      let active = true;
      if (sDate && eDate) {
        const s = new Date(sDate).getTime();
        const e = new Date(eDate).getTime();
        if (!isNaN(s) && !isNaN(e)) active = todayMid >= s && todayMid <= e;
      } else if (sDate) {
        const s = new Date(sDate).getTime();
        if (!isNaN(s)) active = todayMid >= s;
      } else if (eDate) {
        const e = new Date(eDate).getTime();
        if (!isNaN(e)) active = todayMid <= e;
      }

      if (!active) continue;

      tasks.push({
        id: id,
        project: currentProject,
        name: name,
        nameRtv: nameRtv,
        status: status,
        eDate: eDate || '',
        eDateMs: eDate ? new Date(eDate).getTime() : Infinity
      });
    }
  }

  // 子タスクがある親は除外（子タスクのみ表示）
  const childPrefixes = new Set();
  tasks.forEach(t => {
    const parts = t.id.split('-');
    if (parts.length === 3) childPrefixes.add(parts[0] + '-' + parts[1]);
  });
  for (let i = tasks.length - 1; i >= 0; i--) {
    const parts = tasks[i].id.split('-');
    if (parts.length === 2 && childPrefixes.has(tasks[i].id))
      tasks.splice(i, 1);
  }

  tasks.sort((a, b) => a.eDateMs - b.eDateMs);

  if (tasks.length > 0) {
    const taskData = tasks.map(t => [t.project, t.name, t.status, t.eDate || '-']);
    sheet.getRange(3, TC, taskData.length, 4).setValues(taskData);

    tasks.forEach((t, i) => {
      const cell = sheet.getRange(3 + i, TC + 1);
      if (t.nameRtv && t.nameRtv.getLinkUrl()) {
        cell.setRichTextValue(t.nameRtv);
        return;
      }
      const blMatch = t.name.match(/^(BNE_CDP-\d+)/);
      const ghMatch = t.name.match(/^#(\d+)/);
      let url = '';
      if (blMatch) url = 'https://xpoint-1.backlog.com/view/' + blMatch[1];
      else if (ghMatch) url = 'https://github.com/Studio-Details/bne-dashboard/issues/' + ghMatch[1];
      if (url) {
        cell.setRichTextValue(
          SpreadsheetApp.newRichTextValue().setText(t.name).setLinkUrl(url).build()
        );
      }
    });
  } else {
    sheet.getRange(3, TC).setValue('（アクティブなタスクなし）');
  }

  sheet.setColumnWidth(1, 70);
  sheet.setColumnWidth(2, 350);
  sheet.setColumnWidth(3, 80);
  sheet.setColumnWidth(4, 150);
  sheet.setColumnWidth(5, 15);
  sheet.setColumnWidth(6, 130);
  sheet.setColumnWidth(7, 380);
  sheet.setColumnWidth(8, 100);
  sheet.setColumnWidth(9, 90);

  SpreadsheetApp.flush();
}