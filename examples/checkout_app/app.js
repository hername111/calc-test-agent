function calculate() {
  const price = Number(document.getElementById('price').value);
  const qty = Number(document.getElementById('qty').value);
  const member = document.getElementById('member').checked;
  const coupon = document.getElementById('coupon').value.trim();
  const status = document.getElementById('status');
  const totalEl = document.getElementById('total');
  const button = document.getElementById('calc');

  status.textContent = '计算中...';
  button.disabled = false;

  setTimeout(function () {
    if (!Number.isFinite(price) || price < 0) {
      status.textContent = '价格无效';
      button.disabled = false;
      return;
    }
    let total = price * qty;
    if (member) {
      total = total * 0.1;
    }
    if (coupon) {
      if (coupon === 'SAVE10') {
        total -= 10;
      } else {
        status.textContent = '优惠码无效';
        button.disabled = false;
        return;
      }
    }
    total = Math.max(0, total);
    totalEl.textContent = total.toFixed(2);
    status.textContent = '';
    button.disabled = false;
  }, 300);
}
