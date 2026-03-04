// Dayjs
const dayjs = Dayjs.dayjs;
// dayjsのフォーマット形式
const FORMAT = 'YYYY/MM/DD';

// GSS・シート（遅延初期化：アクセス時に初めてAPI呼び出し）
let _gss, _sheetSchedule, _sheetDayChart, _sheetWeekChart, _sheetHoliday;
function getGSS_() { return _gss || (_gss = SpreadsheetApp.getActiveSpreadsheet()); }
Object.defineProperty(this, 'GSS', { get() { return getGSS_(); } });
Object.defineProperty(this, 'SHEET_SCHEDULE', { get() { return _sheetSchedule || (_sheetSchedule = getGSS_().getSheetByName('Schedule')); } });
Object.defineProperty(this, 'SHEET_DAY_CHART', { get() { return _sheetDayChart || (_sheetDayChart = getGSS_().getSheetByName('Day chart')); } });
Object.defineProperty(this, 'SHEET_WEEK_CHART', { get() { return _sheetWeekChart || (_sheetWeekChart = getGSS_().getSheetByName('Week chart')); } });
Object.defineProperty(this, 'SHEET_HOLIDAY', { get() { return _sheetHoliday || (_sheetHoliday = getGSS_().getSheetByName('Holiday')); } });

/**
 * メニューに「ガントチャート」を表示する
 * ※シートを開いたときに実行
 */
function onOpen() {
  Logger.log('call Main.onOpen');

  // Uiクラスからメニューを作成する
  let ui = SpreadsheetApp.getUi();
  let menu = ui.createMenu('ガントチャート');

  // メニューにアイテムを追加する
  menu.addItem('PJT期間作成', 'onClickPJTPeriod');
  menu.addItem('祝日アップデート', 'onClickHoliday');
  menu.addItem('今日のビュー', 'updateTodayView');
  menu.addItem('ID自動採番', 'autoAssignAllIds');

  // メニューをUiクラスに追加する
  menu.addToUi();

  // 本日にマークをつける
  let schedule = new Schedule();
  schedule.markTodayOnChart();
}

/**
 * 祝日の日付をAPIから取得する
 * ※メニュー > ガントチャート > 祝日アップデート
 */
function onClickHoliday() {
  Logger.log('call Main.onClickHoliday');
  let holiday = new Holiday();
  holiday.getHolidayData();
}

/**
 * PJT期間のガントチャート生成
 * ※メニュー > ガントチャート > PJT期間作成
 * 
 */
function onClickPJTPeriod() {
  Logger.log('call Main.onClickPJTPeriod');
  autoAssignAllIds();

  let schedule = new Schedule();

  // PJT期間入力チェック
  if (!schedule.isValidPeriod()) {
    Browser.msgBox('Projectの開始日と終了日が正しく入力されていません。');
    return;
  }

  // 初期処理
  schedule.setDataValidation();
  // ガントチャートを作成する
  let holidayArray = new Holiday().getArrray();
  schedule.makeDayChart(holidayArray);
  schedule.makeWeekChart();

  // 矢羽を描画する
  let scheduleValues = schedule.getScheduleValues();
  schedule.setFormulaToParentTask(scheduleValues);
  schedule.applyTaskBulk(scheduleValues);

  // 本日にマークをつける
  schedule.markTodayOnChart();

  // 日付更新時の処理を毎日実行するトリガーをセットする
  setEveryDayTrigger('dateUpdatingByTrigger', 0);
  // 編集時トリガーをセットする（シンプルトリガーは権限が低いため、明示的にトリガーをセットする）
  setForSpreadsheetOnEditTrigger(GSS, 'onEditCell');
}

/**
 * 日付更新時の処理
 * - 本日にマークをつける
 * - タスク情報を一括で適用する
 */
function dateUpdatingByTrigger() {
  Logger.log('call Main.dateUpdatingByTrigger');

  // 矢羽を描画する
  let schedule = new Schedule();
  let scheduleValues = schedule.getScheduleValues();
  schedule.setFormulaToParentTask(scheduleValues);
  schedule.applyTaskBulk(scheduleValues);

  // 本日にマークをつける
  schedule.markTodayOnChart();
}

/**
 * 開始予定日、終了予定を矢羽に反映させる
 * ※セル編集後に実行
 */
function onEditCell(e) {
  Logger.log('call Main.onEdit');
  autoAssignIdOnEdit_(e);

  // 編集対象のシートチェック（SHEET_SCHEDULEの初期化を回避するため文字列比較）
  if (e.source.getSheetName() != 'Schedule') return;

  // 編集対象のセルチェック
  let cell = e.range;
  let condition = [COL_PROGRESS, COL_SDATE, COL_EDATE];
  if (condition.includes(cell.getColumn()) && cell.getRow() >= ROW_TASK_DATA) {
    let schedule = new Schedule();
    // 親タスクの数式をセット → flush で再計算を強制 → 全タスク一括反映
    let scheduleValues = schedule.getScheduleValues();
    schedule.setFormulaToParentTask(scheduleValues);
    SpreadsheetApp.flush();
    schedule.applyTaskBulk();
  }
}
