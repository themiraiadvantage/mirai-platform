export function markupKobo(amount: bigint, percent: bigint): bigint {
  if (amount < 0n) throw new RangeError("Amount must be non-negative");
  return (amount * percent + 50n) / 100n;
}

export function transactionTotalKobo(cost: bigint): bigint {
  return cost + markupKobo(cost, 18n);
}

export function monthlySchedule(total: bigint, count: number, firstDue: Date) {
  if (!Number.isInteger(count) || count < 1 || total < BigInt(count))
    throw new RangeError("Invalid installment schedule");
  const share = total / BigInt(count);
  return Array.from({ length: count }, (_, index) => {
    const dueAt = new Date(firstDue);
    dueAt.setUTCDate(1);
    dueAt.setUTCMonth(dueAt.getUTCMonth() + index);
    const lastDay = new Date(Date.UTC(dueAt.getUTCFullYear(), dueAt.getUTCMonth() + 1, 0)).getUTCDate();
    dueAt.setUTCDate(Math.min(firstDue.getUTCDate(), lastDay));
    return { number: index + 1, dueAt, amountKobo: share + (index === count - 1 ? total % BigInt(count) : 0n) };
  });
}
