import { NextResponse } from 'next/server';
import { resolveRequestUser } from '@/lib/supabase/bearer';
import { enforceRateLimit } from '@/lib/rateLimit';
import { logError } from '@/lib/logger';
import { getRequestId } from '@/lib/requestId';

function isoDateDaysAgo(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return d.toISOString().slice(0, 10);
}

function isoDateDaysFromNow(daysAhead: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  return d.toISOString().slice(0, 10);
}

function currentMonthDay(day: number): string {
  const d = new Date();
  const safeDay = Math.min(day, d.getDate() || 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(safeDay).padStart(2, '0')}`;
}

function prevMonthDay(monthsBack: number, day: number): string {
  const d = new Date();
  d.setMonth(d.getMonth() - monthsBack);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export async function POST(req: Request) {
  if (process.env.NODE_ENV === 'production') {
    return NextResponse.json(
      { error: 'Demo data is only available in development builds.' },
      { status: 403 }
    );
  }

  const { supabase, user } = await resolveRequestUser(req);
  if (!user) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });

  const limited = await enforceRateLimit(`account:seed-demo:${user.id}`, 10, 60 * 60_000);
  if (limited) return limited;

  try {
    // 1. Ensure starter accounts exist
    const { data: existingAccounts, error: accErr } = await supabase
      .from('accounts')
      .select('id, name, type')
      .eq('user_id', user.id);
    if (accErr) throw accErr;

    const accountMap = new Map<string, string>(
      (existingAccounts ?? []).map((a) => [a.name.toLowerCase(), a.id])
    );

    const neededAccounts = [
      { name: 'HDFC Savings', type: 'Savings', opening_balance: 185000, currency: 'INR' },
      { name: 'ICICI Credit Card', type: 'Credit Card', opening_balance: 0, currency: 'INR' },
      { name: 'Zerodha Demat', type: 'Trading / Demat', opening_balance: 45000, currency: 'INR' },
      { name: 'Cash', type: 'Cash', opening_balance: 8500, currency: 'INR' },
    ];

    const accountsToCreate = neededAccounts.filter((a) => !accountMap.has(a.name.toLowerCase()));
    if (accountsToCreate.length > 0) {
      const { data: insertedAcc, error: insAccErr } = await supabase
        .from('accounts')
        .insert(accountsToCreate.map((a) => ({ ...a, user_id: user.id })))
        .select('id, name');
      if (insAccErr) throw insAccErr;
      for (const a of insertedAcc ?? []) {
        accountMap.set(a.name.toLowerCase(), a.id);
      }
    }

    const hdfcId = accountMap.get('hdfc savings') ?? Array.from(accountMap.values())[0]!;
    const cardId = accountMap.get('icici credit card') ?? hdfcId;
    const zerodhaId = accountMap.get('zerodha demat') ?? hdfcId;
    const cashId = accountMap.get('cash') ?? hdfcId;

    // 2. Ensure categories exist
    const { data: existingCategories, error: catErr } = await supabase
      .from('categories')
      .select('id, name, type')
      .eq('user_id', user.id);
    if (catErr) throw catErr;

    const categoryMap = new Map<string, string>(
      (existingCategories ?? []).map((c) => [`${c.name.toLowerCase()}|${c.type}`, c.id])
    );

    const neededCategories = [
      { name: 'Salary', type: 'Income' },
      { name: 'Dividend', type: 'Income' },
      { name: 'Food & Dining', type: 'Expense' },
      { name: 'Rent', type: 'Expense' },
      { name: 'Utilities', type: 'Expense' },
      { name: 'Transport', type: 'Expense' },
      { name: 'Shopping', type: 'Expense' },
      { name: 'Entertainment', type: 'Expense' },
      { name: 'Healthcare', type: 'Expense' },
    ] as const;

    const catsToCreate = neededCategories.filter(
      (c) => !categoryMap.has(`${c.name.toLowerCase()}|${c.type}`)
    );
    if (catsToCreate.length > 0) {
      const { data: insertedCats, error: insCatErr } = await supabase
        .from('categories')
        .insert(catsToCreate.map((c) => ({ ...c, user_id: user.id })))
        .select('id, name, type');
      if (insCatErr) throw insCatErr;
      for (const c of insertedCats ?? []) {
        categoryMap.set(`${c.name.toLowerCase()}|${c.type}`, c.id);
      }
    }

    const cat = (name: string, type: 'Income' | 'Expense') =>
      categoryMap.get(`${name.toLowerCase()}|${type}`) ?? null;

    // 3. Transactions across current month & past 2 months
    const transactions = [
      { date: currentMonthDay(1), type: 'Income', category_id: cat('Salary', 'Income'), amount: 145000, from_account_id: hdfcId, notes: 'Monthly salary credit' },
      { date: currentMonthDay(2), type: 'Expense', category_id: cat('Rent', 'Expense'), amount: 28000, from_account_id: hdfcId, notes: 'Apartment rent' },
      { date: currentMonthDay(3), type: 'Expense', category_id: cat('Utilities', 'Expense'), amount: 4250, from_account_id: hdfcId, notes: 'BESCOM electricity & fiber' },
      { date: currentMonthDay(4), type: 'Expense', category_id: cat('Food & Dining', 'Expense'), amount: 1850, from_account_id: cardId, notes: 'Swiggy Instamart groceries' },
      { date: currentMonthDay(5), type: 'Expense', category_id: cat('Transport', 'Expense'), amount: 2400, from_account_id: cardId, notes: 'Fuel & Metro card top-up' },
      { date: currentMonthDay(6), type: 'Expense', category_id: cat('Shopping', 'Expense'), amount: 6499, from_account_id: cardId, notes: 'Running shoes & apparel' },
      { date: currentMonthDay(7), type: 'Expense', category_id: cat('Entertainment', 'Expense'), amount: 1299, from_account_id: cardId, notes: 'Streaming & weekend movie' },
      { date: currentMonthDay(8), type: 'Transfer', category_id: null, amount: 35000, from_account_id: hdfcId, to_account_id: zerodhaId, notes: 'Monthly investment funding' },
      { date: currentMonthDay(9), type: 'Expense', category_id: cat('Food & Dining', 'Expense'), amount: 980, from_account_id: cashId, notes: 'Cafe & snacks' },
      { date: prevMonthDay(1, 1), type: 'Income', category_id: cat('Salary', 'Income'), amount: 145000, from_account_id: hdfcId, notes: 'Monthly salary credit' },
      { date: prevMonthDay(1, 3), type: 'Expense', category_id: cat('Rent', 'Expense'), amount: 28000, from_account_id: hdfcId, notes: 'Apartment rent' },
      { date: prevMonthDay(1, 12), type: 'Expense', category_id: cat('Food & Dining', 'Expense'), amount: 8400, from_account_id: cardId, notes: 'Dining & groceries' },
      { date: prevMonthDay(1, 18), type: 'Expense', category_id: cat('Healthcare', 'Expense'), amount: 3200, from_account_id: hdfcId, notes: 'Annual health checkup' },
      { date: prevMonthDay(2, 1), type: 'Income', category_id: cat('Salary', 'Income'), amount: 140000, from_account_id: hdfcId, notes: 'Monthly salary credit' },
      { date: prevMonthDay(2, 5), type: 'Expense', category_id: cat('Rent', 'Expense'), amount: 28000, from_account_id: hdfcId, notes: 'Apartment rent' },
      { date: prevMonthDay(2, 16), type: 'Expense', category_id: cat('Shopping', 'Expense'), amount: 11200, from_account_id: cardId, notes: 'Electronics & home items' },
    ] as const;

    const { error: txErr } = await supabase.from('transactions').insert(
      transactions.map((t) => ({ ...t, user_id: user.id }))
    );
    if (txErr) throw txErr;

    // 4. Budget limits (upsert per category)
    const budgets = [
      { category_id: cat('Food & Dining', 'Expense'), monthly_limit: 12000 },
      { category_id: cat('Shopping', 'Expense'), monthly_limit: 8000 },
      { category_id: cat('Transport', 'Expense'), monthly_limit: 5000 },
      { category_id: cat('Utilities', 'Expense'), monthly_limit: 6000 },
      { category_id: cat('Entertainment', 'Expense'), monthly_limit: 3000 },
    ].filter((b): b is { category_id: string; monthly_limit: number } => Boolean(b.category_id));

    if (budgets.length > 0) {
      for (const b of budgets) {
        const { data: existingB } = await supabase
          .from('budget_limits')
          .select('id')
          .eq('user_id', user.id)
          .eq('category_id', b.category_id)
          .maybeSingle();
        if (!existingB) {
          await supabase.from('budget_limits').insert({ ...b, user_id: user.id });
        }
      }
    }

    // 5. Investment Log (Stocks, ETFs, Mutual Funds, Dividends, Bonus, Sell)
    const investments = [
      { date: isoDateDaysAgo(240), symbol: 'HDFCBANK', exchange: 'NSE', action: 'BUY', quantity: 25, price: 1540, fees: 42.5, asset_type: 'Stock', linked_account_id: zerodhaId, notes: 'Core banking position' },
      { date: isoDateDaysAgo(210), symbol: 'RELIANCE', exchange: 'NSE', action: 'BUY', quantity: 15, price: 2720, fees: 48.0, asset_type: 'Stock', linked_account_id: zerodhaId, notes: 'Long term energy & telecom' },
      { date: isoDateDaysAgo(180), symbol: 'TCS', exchange: 'NSE', action: 'BUY', quantity: 10, price: 3820, fees: 45.0, asset_type: 'Stock', linked_account_id: zerodhaId, notes: 'IT large cap' },
      { date: isoDateDaysAgo(140), symbol: 'INFY', exchange: 'NSE', action: 'BUY', quantity: 20, price: 1490, fees: 36.0, asset_type: 'Stock', linked_account_id: zerodhaId, notes: 'IT accumulation' },
      { date: isoDateDaysAgo(110), symbol: 'GOLDBEES', exchange: 'NSE', action: 'SIP', quantity: 400, price: 58.5, fees: 18.0, asset_type: 'ETF', linked_account_id: zerodhaId, notes: 'Gold hedge ETF' },
      { date: isoDateDaysAgo(85), symbol: 'ITC', exchange: 'NSE', action: 'BUY', quantity: 60, price: 435, fees: 32.0, asset_type: 'Stock', linked_account_id: zerodhaId, notes: 'FMCG & dividend yield' },
      { date: isoDateDaysAgo(60), symbol: 'HDFCBANK', exchange: 'NSE', action: 'DIVIDEND', quantity: 0, price: 487.5, fees: 0, asset_type: 'Stock', linked_account_id: hdfcId, notes: 'Annual dividend payout' },
      { date: isoDateDaysAgo(45), symbol: 'RELIANCE', exchange: 'NSE', action: 'BONUS', quantity: 15, price: 0, fees: 0, asset_type: 'Stock', linked_account_id: zerodhaId, notes: '1:1 bonus allotment' },
      { date: isoDateDaysAgo(30), symbol: 'ZOMATO', exchange: 'NSE', action: 'BUY', quantity: 100, price: 218, fees: 28.0, asset_type: 'Stock', linked_account_id: zerodhaId, notes: 'Consumer tech allocation' },
      { date: isoDateDaysAgo(15), symbol: 'INFY', exchange: 'NSE', action: 'SELL', quantity: 5, price: 1795, fees: 19.5, asset_type: 'Stock', linked_account_id: zerodhaId, notes: 'Partial profit booking' },
      { date: isoDateDaysAgo(10), symbol: 'TCS', exchange: 'NSE', action: 'DIVIDEND', quantity: 0, price: 280, fees: 0, asset_type: 'Stock', linked_account_id: hdfcId, notes: 'Interim dividend' },
    ] as const;

    const { error: invErr } = await supabase.from('investment_log').insert(
      investments.map((i) => ({ ...i, user_id: user.id }))
    );
    if (invErr) throw invErr;

    // 6. Goals
    const goals = [
      { goal_name: 'Emergency Fund', category: 'Safety', target_amount: 300000, saved_amount: 240000, target_date: isoDateDaysFromNow(180), priority: 'High' },
      { goal_name: 'Europe Summer Trip', category: 'Travel', target_amount: 250000, saved_amount: 125000, target_date: isoDateDaysFromNow(240), priority: 'Medium' },
      { goal_name: 'Home Down Payment', category: 'Real Estate', target_amount: 2000000, saved_amount: 850000, target_date: isoDateDaysFromNow(720), priority: 'High' },
    ] as const;
    const { error: goalErr } = await supabase.from('goals').insert(
      goals.map((g) => ({ ...g, user_id: user.id }))
    );
    if (goalErr) throw goalErr;

    // 7. Cashbook
    const cashbookRows = [
      { date: isoDateDaysAgo(25), counterparty: 'Rahul Sharma', flow: 'Gave', amount: 15000, due_date: isoDateDaysAgo(5), account_used_id: hdfcId, notes: 'Weekend trip split (overdue)' },
      { date: isoDateDaysAgo(18), counterparty: 'Rahul Sharma', flow: 'Received', amount: 5000, due_date: null, account_used_id: hdfcId, notes: 'Partial repayment' },
      { date: isoDateDaysAgo(10), counterparty: 'Ananya Verma', flow: 'Gave', amount: 8500, due_date: isoDateDaysFromNow(20), account_used_id: hdfcId, notes: 'Concert tickets advance' },
      { date: isoDateDaysAgo(4), counterparty: 'Office Reimbursement', flow: 'Gave', amount: 4200, due_date: isoDateDaysFromNow(10), account_used_id: cardId, notes: 'Client travel expense' },
    ] as const;
    const { error: cbErr } = await supabase.from('cashbook').insert(
      cashbookRows.map((c) => ({ ...c, user_id: user.id }))
    );
    if (cbErr) throw cbErr;

    // 8. Assets, Liabilities & Insurance
    await Promise.all([
      supabase.from('assets_fixed_deposits').insert([
        { user_id: user.id, bank: 'HDFC Bank', principal: 250000, maturity_value: 288500, maturity_date: isoDateDaysFromNow(120), rate_pct: 7.25, withdrawn: false },
        { user_id: user.id, bank: 'SBI', principal: 150000, maturity_value: 171200, maturity_date: isoDateDaysFromNow(290), rate_pct: 7.1, withdrawn: false },
      ]),
      supabase.from('assets_gold').insert([
        { user_id: user.id, description: '24K Sovereign Coins', grams: 24, rate_per_gram: 7450, purchase_value: 152000 },
      ]),
      supabase.from('assets_epf').insert([
        { user_id: user.id, employer_name: 'TechCorp India Pvt Ltd', current_balance: 485000, monthly_contribution: 18500, uan_number: '100987654321' },
      ]),
      supabase.from('assets_ppf').insert([
        { user_id: user.id, account_number: 'PPF-SBI-8821', current_balance: 320000, annual_contribution: 150000, opening_date: '2021-04-05' },
      ]),
      supabase.from('assets_nps').insert([
        { user_id: user.id, pran_number: '110045678912', current_value: 195000, tier: 'Tier I' },
      ]),
      supabase.from('assets_sgb').insert([
        { user_id: user.id, units_held: 15, issue_price: 5923, issue_date: '2023-09-18', rate_per_gram: 7520 },
      ]),
      supabase.from('assets_loans_liabilities').insert([
        { user_id: user.id, lender: 'SBI Home Loan', outstanding: 1240000, emi: 21500, interest_rate_pct: 8.4, months_left: 72, notes: 'Apartment mortgage' },
      ]),
      supabase.from('insurance_policies').insert([
        { user_id: user.id, policy_type: 'Term', insurer: 'HDFC Life', policy_number: 'HL-TERM-99210', coverage_amount: 10000000, premium_amount: 18500, premium_due_date: isoDateDaysFromNow(45), nominee: 'Spouse' },
        { user_id: user.id, policy_type: 'Health', insurer: 'HDFC ERGO Optima', policy_number: 'HE-HLT-44120', coverage_amount: 1500000, premium_amount: 22400, premium_due_date: isoDateDaysFromNow(90), nominee: 'Family' },
      ]),
    ]);

    return NextResponse.json({ ok: true, message: 'Demo data populated across all modules.' });
  } catch (e) {
    logError('account.seed-demo', e, { userId: user.id, requestId: getRequestId(req) });
    return NextResponse.json({ error: 'Could not populate demo data. Please try again.' }, { status: 500 });
  }
}
