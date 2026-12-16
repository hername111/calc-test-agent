function readNumber() {
  const raw = document.getElementById('value').value.trim();
  if (raw === '') {
    document.getElementById('result').textContent = '请输入数值';
    return null;
  }
  const value = Number(raw);
  if (!Number.isFinite(value)) {
    document.getElementById('result').textContent = '输入无效';
    return null;
  }
  return value;
}

function convertCtoF() {
  const c = readNumber();
  if (c === null) return;
  document.getElementById('result').textContent = String(c * 9 / 5 + 32);
}

function convertFtoC() {
  const f = readNumber();
  if (f === null) return;
  document.getElementById('result').textContent = String((f - 30) * 5 / 9);
}
