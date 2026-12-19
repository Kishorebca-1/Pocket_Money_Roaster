import type {
  FamilyPersona,
  PurchaseAdviceRequest,
  PurchaseAdviceResponse,
  PurchaseVerdict,
} from '@pocket-roast/shared';

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function pickVerdict(
  price: number,
  remaining: number | null | undefined,
  daysRemaining: number,
): { verdict: PurchaseVerdict; percentOfRemaining: number | null } {
  if (remaining === null || remaining === undefined) {
    return { verdict: 'wait', percentOfRemaining: null };
  }
  if (remaining <= 0 || price > remaining) {
    return { verdict: 'skip', percentOfRemaining: remaining > 0 ? round2((price / remaining) * 100) : 100 };
  }
  const percent = round2((price / remaining) * 100);
  const dailyAfter = (remaining - price) / Math.max(1, daysRemaining);
  if (percent > 50 || dailyAfter < 50) {
    return { verdict: 'wait', percentOfRemaining: percent };
  }
  return { verdict: 'buy', percentOfRemaining: percent };
}

function buildPersonaCopy(
  persona: FamilyPersona,
  verdict: PurchaseVerdict,
  itemName: string,
  price: number,
  remaining: number | null | undefined,
  daysRemaining: number,
  dailyAfter: number | null,
): { headline: string; advice: string } {
  const priceText = `₹${price.toLocaleString('en-IN')}`;
  const daysText = `${daysRemaining} day${daysRemaining === 1 ? '' : 's'}`;

  if (remaining === null || remaining === undefined) {
    if (persona === 'mom') {
      return {
        headline: 'Beta, first tell me your monthly budget!',
        advice: `Before buying ${itemName} for ${priceText}, set your allowance in the Dashboard so we know how much is actually left for the next ${daysText}.`,
      };
    }
    if (persona === 'dad') {
      return {
        headline: 'No budget set, no approval.',
        advice: `Set your pocket money allowance first. Spending ${priceText} on ${itemName} without tracking what's left is how money disappears.`,
      };
    }
    return {
      headline: 'Set your allowance first, bro.',
      advice: `I can't tell you if ${priceText} for ${itemName} is safe until you add your allowance. Go set it up, then ask me again.`,
    };
  }

  const remainingText = `₹${Math.max(0, round2(remaining)).toLocaleString('en-IN')}`;
  const dailyAfterText = dailyAfter !== null ? `₹${Math.max(0, round2(dailyAfter)).toLocaleString('en-IN')}` : '₹0';

  if (verdict === 'skip') {
    if (persona === 'mom') {
      return {
        headline: 'Bilkul nahi! Put it back.',
        advice: `You only have ${remainingText} left for ${daysText}, and ${itemName} costs ${priceText}. Eat home food, save your money, and wait until next month!`,
      };
    }
    if (persona === 'dad') {
      return {
        headline: 'Declined. Do the math.',
        advice: `${itemName} (${priceText}) is more than your remaining ${remainingText} with ${daysText} still to go. Wait for your next allowance.`,
      };
    }
    return {
      headline: 'Yeah, definitely skip this one.',
      advice: `You've got ${remainingText} left for ${daysText}. Dropping ${priceText} on ${itemName} will leave you broke before the week ends.`,
    };
  }

  if (verdict === 'wait') {
    if (persona === 'mom') {
      return {
        headline: 'Think twice, beta — is it really urgent?',
        advice: `Buying ${itemName} for ${priceText} leaves you with only ${dailyAfterText}/day for the next ${daysText}. Sleep on it for 24 hours; if you still need it tomorrow, then decide.`,
      };
    }
    if (persona === 'dad') {
      return {
        headline: 'Hold on. Check your daily runway.',
        advice: `You have ${remainingText} left. After ${priceText} for ${itemName}, your daily budget drops to ${dailyAfterText}/day for ${daysText}. Wait a few days before buying.`,
      };
    }
    return {
      headline: 'Maybe wait a bit on this.',
      advice: `${priceText} for ${itemName} will squeeze you down to ${dailyAfterText}/day for ${daysText}. Wait 2 days—if you still want it, go for it.`,
    };
  }

  // verdict === 'buy'
  if (persona === 'mom') {
    return {
      headline: 'Okay, you can get it—you’ve been careful!',
      advice: `You still have ${remainingText} left for ${daysText}. Even after ${priceText} for ${itemName}, you'll have ${dailyAfterText}/day. Just don't overspend on snacks after this!`,
    };
  }
  if (persona === 'dad') {
    return {
      headline: 'Approved. Numbers look solid.',
      advice: `With ${remainingText} remaining and ${daysText} left, ${priceText} for ${itemName} keeps you at ${dailyAfterText}/day. Good discipline—stick to the plan.`,
    };
  }
  return {
    headline: 'Go for it! You’re well within budget.',
    advice: `You've got ${remainingText} left for ${daysText}, so ${priceText} for ${itemName} still leaves ${dailyAfterText}/day. Treat yourself guilt-free.`,
  };
}

export function evaluatePurchaseAdvice(input: PurchaseAdviceRequest): PurchaseAdviceResponse {
  const remaining = input.remainingAmount ?? null;
  const days = Math.max(1, input.daysRemaining);
  const { verdict, percentOfRemaining } = pickVerdict(input.price, remaining, days);

  const dailyBudgetBefore = remaining !== null ? round2(remaining / days) : null;
  const remainingAfter = remaining !== null ? round2(remaining - input.price) : null;
  const dailyBudgetAfter = remainingAfter !== null ? round2(remainingAfter / days) : null;

  const { headline, advice } = buildPersonaCopy(
    input.persona,
    verdict,
    input.itemName,
    input.price,
    remaining,
    days,
    dailyBudgetAfter,
  );

  return {
    persona: input.persona,
    verdict,
    headline,
    advice,
    dailyBudgetBefore,
    dailyBudgetAfter,
    remainingAfter,
    percentOfRemaining,
  };
}
