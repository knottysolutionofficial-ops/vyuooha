const LEADS = 'vyuooha-crm-leads-v11';
const SERVICE_NUMBERS = 'vyuooha-crm-old-tattoo-numbers';
const ATTENDANCE = 'vyuooha-crm-attendance-v1';
const RATINGS = 'vyuooha-crm-ratings-v1';
const TARGETS = 'vyuooha-crm-target-v3';
const PRICES = 'vyuooha-crm-prices-v1';
const NOTICES = 'vyuooha-crm-notices-';

/** Deletes everything entered in this browser: leads with their bills and payments, attendance, leave
    requests, payslips, ratings and notifications. Logins always stay. Shifts, week offs, salaries,
    attendance rules, prices, targets and first service numbers go only when `settingsToo` is true. */
export function startFresh(settingsToo: boolean) {
  // An empty list, not a missing one: without a list, development starts with the fake leads again
  localStorage.setItem(LEADS, '[]');
  localStorage.removeItem(RATINGS);
  Object.keys(localStorage)
    .filter((key) => key.startsWith(NOTICES))
    .forEach((key) => localStorage.removeItem(key));

  if (settingsToo) {
    [ATTENDANCE, TARGETS, PRICES].forEach((key) => localStorage.removeItem(key));
    localStorage.setItem(SERVICE_NUMBERS, '{}');
  } else {
    const { terms, rules } = JSON.parse(localStorage.getItem(ATTENDANCE) ?? '{}') as {
      terms?: unknown;
      rules?: unknown;
    };
    localStorage.setItem(ATTENDANCE, JSON.stringify({ terms, rules }));
  }
  // Earlier versions kept these in the tab
  sessionStorage.removeItem(LEADS);
  sessionStorage.removeItem(SERVICE_NUMBERS);

  // Browsers tell only the other tabs, so this tab is told here. No key means: read everything again
  window.dispatchEvent(new StorageEvent('storage', { key: null }));
}
