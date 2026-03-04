
/**
 * ID自動採番
 * タスク名(G/H/I列)が入力済みでID(B列)が空の行に、自動でIDを振る。
 * id-detection(C-F列)とROW(A列)も自動設定。
 *
 * GASエディタに追加後、Main.gs の onOpen() 内に以下を追加:
 *   menu.addItem('ID自動採番', 'autoAssignAllIds');
 *
 * また、onEditCell() 内に以下を追加:
 *   autoAssignIdOnEdit_(e);
 */

/**
 * メニューから実行: 全行スキャンしてID未設定行を自動採番
 */
function autoAssignAllIds() {
  const ss = getGSS_();
  const sheet = ss.getSheetByName('Schedule');
  if (!sheet) return;

  const lastRow = sheet.getLastRow();
  if (lastRow < ROW_TASK_DATA) return;

  const numRows = lastRow - ROW_TASK_DATA + 1;
  const data = sheet.getRange(ROW_TASK_DATA, 1, numRows, COL_TASK_CHILD).getDisplayValues();

  let changed = false;
  for (let i = 0; i < data.length; i++) {
    const row = ROW_TASK_DATA + i;
    const id = data[i][COL_ID - 1];
    if (id) continue;

    const nameG = data[i][COL_TASK_MILESTONE - 1];
    const nameH = data[i][COL_TASK_PARENT - 1];
    const nameI = data[i][COL_TASK_CHILD - 1];
    if (!nameG && !nameH && !nameI) continue;

    const newId = calcNewId_(data, i);
    if (!newId) continue;

    data[i][COL_ID - 1] = newId;
    sheet.getRange(row, COL_ID).setValue(newId);

    const parts = newId.split('-').map(Number);
    while (parts.length < 4) parts.push(0);
    sheet.getRange(row, COL_ID + 1, 1, 4).setValues([parts]);

    sheet.getRange(row, 1).setValue(row);
    changed = true;
  }

  if (changed) SpreadsheetApp.flush();
  SpreadsheetApp.getActive().toast(
    changed ? 'ID自動採番が完了しました' : 'ID未設定の行はありませんでした',
    'ID採番', 3
  );
}

/**
 * onEditCell から呼び出す: 編集された行のIDを自動採番
 */
function autoAssignIdOnEdit_(e) {
  if (!e || !e.range) return;
  const col = e.range.getColumn();
  if (col < COL_TASK_MILESTONE || col > COL_TASK_CHILD) return;

  const sheet = e.range.getSheet();
  if (sheet.getName() !== 'Schedule') return;

  const row = e.range.getRow();
  if (row < ROW_TASK_DATA) return;

  const id = sheet.getRange(row, COL_ID).getDisplayValue();
  if (id) return;

  const lastRow = sheet.getLastRow();
  const numRows = lastRow - ROW_TASK_DATA + 1;
  const data = sheet.getRange(ROW_TASK_DATA, 1, numRows, COL_TASK_CHILD).getDisplayValues();
  const idx = row - ROW_TASK_DATA;

  const newId = calcNewId_(data, idx);
  if (!newId) return;

  sheet.getRange(row, COL_ID).setValue(newId);

  const parts = newId.split('-').map(Number);
  while (parts.length < 4) parts.push(0);
  sheet.getRange(row, COL_ID + 1, 1, 4).setValues([parts]);
  sheet.getRange(row, 1).setValue(row);
}

/**
 * data配列のidx行目に対する新しいIDを算出
 */
function calcNewId_(data, idx) {
  const nameG = data[idx][COL_TASK_MILESTONE - 1];
  const nameH = data[idx][COL_TASK_PARENT - 1];
  const nameI = data[idx][COL_TASK_CHILD - 1];

  let level;
  if (nameI) level = 2;
  else if (nameH) level = 1;
  else if (nameG) level = 0;
  else return '';

  const allIds = data.map(r => r[COL_ID - 1]).filter(Boolean);

  if (level === 0) {
    let maxProj = 0;
    allIds.forEach(id => {
      const p = id.split('-');
      if (p.length === 1) maxProj = Math.max(maxProj, parseInt(p[0]) || 0);
    });
    return String(maxProj + 1);
  }

  if (level === 1) {
    let parentProj = '';
    for (let i = idx - 1; i >= 0; i--) {
      const prev = data[i][COL_ID - 1];
      if (prev && prev.indexOf('-') === -1) { parentProj = prev; break; }
    }
    if (!parentProj) return '';

    let maxChild = 0;
    allIds.forEach(id => {
      const p = id.split('-');
      if (p.length >= 2 && p[0] === parentProj)
        maxChild = Math.max(maxChild, parseInt(p[1]) || 0);
    });
    return parentProj + '-' + (maxChild + 1);
  }

  if (level === 2) {
    let parentChild = '';
    for (let i = idx - 1; i >= 0; i--) {
      const prev = data[i][COL_ID - 1];
      if (!prev) continue;
      const p = prev.split('-');
      if (p.length === 2) { parentChild = prev; break; }
      if (p.length === 1) break;
    }
    if (!parentChild) return '';

    const pp = parentChild.split('-');
    let maxSub = 0;
    allIds.forEach(id => {
      const p = id.split('-');
      if (p.length === 3 && p[0] === pp[0] && p[1] === pp[1])
        maxSub = Math.max(maxSub, parseInt(p[2]) || 0);
    });
    return parentChild + '-' + (maxSub + 1);
  }

  return '';
}
