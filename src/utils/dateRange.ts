export function getLastMonthDateRange(referenceDate = new Date()) {
  const endYear = referenceDate.getFullYear();
  const endMonth = referenceDate.getMonth();
  const endDay = referenceDate.getDate();
  const lastDayOfPreviousMonth = new Date(endYear, endMonth, 0).getDate();
  const startDate = new Date(
    endYear,
    endMonth - 1,
    Math.min(endDay, lastDayOfPreviousMonth)
  );
  const endDate = new Date(endYear, endMonth, endDay);

  const toDateInputValue = (date: Date) =>
    `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

  return {
    startDate: toDateInputValue(startDate),
    endDate: toDateInputValue(endDate),
  };
}
