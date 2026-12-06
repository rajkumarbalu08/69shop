// Fake gateway for tests and local runs. Never talks to the network, holds no keys.
export function makeFakeGateway() {
  let n = 0;
  const orders = [];
  const refunds = [];
  return {
    orders, refunds,
    async createOrder({ amount, currency, receipt, notes }) {
      const o = { id: `order_FAKE${++n}`, amount, currency, receipt, notes };
      orders.push(o);
      return o;
    },
    async refund({ paymentId, amount }) {
      const r = { id: `rfnd_FAKE${refunds.length + 1}`, paymentId, amount };
      refunds.push(r);
      return r;
    },
  };
}
