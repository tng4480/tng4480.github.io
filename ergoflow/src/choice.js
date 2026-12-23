// The routing decision. One task, three possible stakes, three stand-in models. Every number here is illustrative.
// good: chance the answer is right. price: cost and wait together, 0 to 1.
export const MODELS = [
  { name: 'Small', good: .78, price: .06 },
  { name: 'General', good: .88, price: .30 },
  { name: 'Large', good: .98, price: .80 },
];
// slip: how much worse than useless a wrong answer would be
export const STAKES = [
  { what: 'birthday card', slip: .2 },
  { what: 'customer email', slip: 2.4 },
  { what: 'contract', slip: 7 },
];
export const CARE = { min: .1, max: .95, start: .5 }; // 0 only cost and speed matter, 1 only quality and risk

// what a model is worth on the vertical axis: its good answers, less the damage of its bad ones
export const worth = (m, slip) => m.good - slip * (1 - m.good);
export const score = (m, slip, care) => care * worth(m, slip) - (1 - care) * m.price;
export function choose(slip, care) {
  let best = 0;
  MODELS.forEach((m, i) => { if (score(m, slip, care) > score(MODELS[best], slip, care)) best = i; });
  return best;
}
export const nearest = (slip) => (slip < 1.2 ? 0 : slip < 4.6 ? 1 : 2);

const WHY = [
  ['For a birthday card, a quick proofread is enough.', 'A little more time buys a second check on the wording.', 'You’ve put quality first, even for a birthday card.'],
  ['The fastest option costs less, but a mistake could reach a customer.', 'A customer will see this. A more careful pass is worth the extra time.', 'You’ve prioritised careful wording over a quick reply.'],
  ['This keeps costs down, but a missed word could change the terms.', 'A middle ground on cost, with some risk of changing the terms.', 'One word could change the terms. A more careful read is worth the wait.'],
];
export const why = (stake, pick) => WHY[stake][pick];
