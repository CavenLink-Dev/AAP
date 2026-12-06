const UINT32_RANGE = 2 ** 32;

// Rejection sampling keeps every remaining position equally likely.
export function shuffledDeck(cards) {
  const deck = [...cards];
  const random = new Uint32Array(deck.length);
  let offset = random.length;
  for (let remaining = deck.length; remaining > 1; remaining--) {
    const ceiling = UINT32_RANGE - UINT32_RANGE % remaining;
    let value;
    do {
      if (offset === random.length) {
        crypto.getRandomValues(random);
        offset = 0;
      }
      value = random[offset++];
    } while (value >= ceiling);
    const swap = value % remaining;
    const last = remaining - 1;
    [deck[last],deck[swap]] = [deck[swap],deck[last]];
  }
  return deck;
}
