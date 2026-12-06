import {chips} from './poker.js';

export function PokerRules({buyIn,stakes,competitive}) {
  return <>
    <p>Make the best five-card hand from any combination of your two private cards and the five community cards. The dealer shuffles and cuts once before each hand, deals clockwise, and burns a card before the flop, turn and river.</p>
    <p><strong>Fold</strong> to leave, <strong>Check</strong> when there’s nothing to call, or <strong>Call</strong> to match. A full raise must match at least the largest bet or raise increment that round. Short all-ins are allowed, and players can only win pots they contributed to.</p>
    <p>At showdown, the called river bettor shows first. When the river checks through, the first live hand clockwise from the button shows first. Equal hands split the pot, with an odd chip going clockwise from the button.</p>
    {stakes && <p>The blinds are {stakes.map(chips).join(' / ')}. {competitive ? 'The match uses fixed stacks.' : 'Top up or rebuy to '+chips(buyIn)+' between hands.'}</p>}
    <p>This play-chip table uses one board with zero rake.</p>
    <p><a href="https://www.crownmelbourne.com.au/getsydmedia/c58f83a1-8d8a-4e4e-97e0-331fc88657dc/crown-melbourne-casino-poker-rules.pdf?ext=.pdf" target="_blank" rel="noreferrer">Crown Melbourne poker rules</a></p>
  </>;
}

export function BlackjackRules() {
  return <>
    <p>Get closer to 21 than the dealer. Each player at the table plays against the dealer with their own bet.</p>
    <p><strong>Hit</strong> to draw a card. <strong>Stand</strong> to keep your total. <strong>Double</strong> to double the bet on your first two cards and draw one last card.</p>
    <p>You can <strong>Split</strong> matching ranks once. Split aces get one card each. A natural blackjack pays 3:2 and the dealer stands on all 17s.</p>
    <p>The dealer deals clockwise from a six-deck shoe, checks for blackjack with an Ace or ten showing, and turns up the hole card before playing out the dealer’s hand.</p>
  </>;
}
