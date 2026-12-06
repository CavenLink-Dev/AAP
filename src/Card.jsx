const RANKS = ['2','3','4','5','6','7','8','9','10','J','Q','K','A'];
const SUIT_NAMES = ['spades', 'hearts', 'clubs', 'diamonds'];
const FACE_NAMES = {J:'Jack', Q:'Queen', K:'King', A:'Ace'};
export function cardName(card) {
  const rank = RANKS[card.rank-2];
  return (FACE_NAMES[rank] ?? rank)+' of '+SUIT_NAMES[card.suit];
}
const PIPS = {
  2:[[50,0],[50,100]],
  3:[[50,0],[50,50],[50,100]],
  4:[[0,0],[100,0],[0,100],[100,100]],
  5:[[0,0],[100,0],[50,50],[0,100],[100,100]],
  6:[[0,0],[100,0],[0,50],[100,50],[0,100],[100,100]],
  7:[[0,0],[100,0],[50,25],[0,50],[100,50],[0,100],[100,100]],
  8:[[0,0],[100,0],[50,25],[0,50],[100,50],[50,75],[0,100],[100,100]],
  9:[[0,0],[100,0],[0,33],[100,33],[50,50],[0,67],[100,67],[0,100],[100,100]],
  10:[[0,0],[100,0],[50,17],[0,33],[100,33],[0,67],[100,67],[50,83],[0,100],[100,100]],
};

function Corner({rank, inverted = false}) {
  return <span className={'corner' + (inverted ? ' inverted' : '')} aria-hidden="true">
    <span className={rank === '10' ? 'rank-ten' : undefined}>{rank}</span>
    <span className="card-suit"/>
  </span>;
}

export function Card({card, back = false, reveal = false, highlighted = false}) {
  if (!card) return back ? <span className="card card-back" role="img" aria-label="Face-down card"/> :
    <span className="card card-slot" aria-hidden="true"/>;
  const rank = RANKS[card.rank - 2];
  const suit = SUIT_NAMES[card.suit];
  const pips = PIPS[rank];
  return <span className={'card card-face' + (card.suit % 2 ? ' red' : '') + (reveal ? ' revealing' : '') + (highlighted ? ' winning-card' : '')}
    role="img" data-suit={suit} aria-label={cardName(card) + (highlighted ? ', part of the winning hand' : '')}>
    <Corner rank={rank}/><Corner rank={rank} inverted/>
    {pips ? <span className="pip-field" aria-hidden="true">
      {pips.map(([x,y]) => <span className={'card-suit pip' + (y > 50 ? ' pip-inverted' : '')} style={{left:x+'%',top:y+'%'}} key={x+','+y}/>)}
    </span> : rank === 'A' ? <span className="card-suit ace-pip" aria-hidden="true"/> :
      <img className="court" src={'/court-' + rank.toLowerCase() + '.webp'} alt="" aria-hidden="true" draggable={false}/>}
  </span>;
}

