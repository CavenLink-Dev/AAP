import React, {useEffect, useLayoutEffect, useRef} from 'react';
import {Card} from './Card.jsx';
import {mountDealer} from './DealerCanvas.js';
import {CARD_FLIP_MS, CARD_SLIDE_MS, tableTime} from './tableTiming.js';

export const SHUFFLE_MS = 1200;

export function TableCard({card, concealed = false, slide = false, turn = false, delay = 0, highlighted = false, peek = false,
  gathered = false, spreading = false}) {
  const slot = useRef(null);
  const arrangement = useRef(null);
  const travel = useRef(null);
  const flip = useRef(null);
  const previous = useRef({});
  const showFace = Boolean(card && !concealed);

  useLayoutEffect(() => {
    const arriving = previous.current.id !== card?.id;
    const exposing = showFace && (arriving || !previous.current.showFace);
    previous.current = {id:card?.id,showFace};
    if (arriving) travel.current.removeAttribute('data-sliding');
    if (arriving || !showFace) flip.current.removeAttribute('data-revealing');
    if (!card) return;
    const full = slot.current.closest('.app')?.dataset.dealMotion !== 'gentle';
    if (slide && arriving) {
      const start = slot.current.closest('.stage')?.querySelector('[data-deal-origin]')?.getBoundingClientRect();
      const end = arrangement.current.getBoundingClientRect();
      if (full && start && end.width) {
        const x = start.left + start.width/2 - end.left - end.width/2;
        const y = start.top + start.height/2 - end.top - end.height/2;
        travel.current.style.setProperty('--deal-x',x+'px');
        travel.current.style.setProperty('--deal-y',y+'px');
        travel.current.style.setProperty('--deal-angle',(x < 0 ? -9 : 9)+'deg');
        travel.current.style.setProperty('--deal-duration',tableTime(CARD_SLIDE_MS)+'ms');
        travel.current.dataset.sliding = 'true';
      }
    }
    if (turn && exposing) {
      const start = tableTime(delay+(slide && arriving && full ? CARD_SLIDE_MS : 0));
      flip.current.style.setProperty('--flip-delay',start+'ms');
      flip.current.style.setProperty('--flip-duration',tableTime(CARD_FLIP_MS)+'ms');
      flip.current.dataset.revealing = 'true';
    }
  }, [card?.id,showFace,slide,turn,delay]);

  return <span className="felt-card" ref={slot}>
    <span className="felt-arrangement" ref={arrangement} data-gathered={gathered && Boolean(card)} data-spreading={spreading}>
      <span className="felt-travel" ref={travel}>
        {card && <span className="felt-contact" aria-hidden="true"/>}
        <span className="felt-plane">
          <span ref={flip} className={'felt-turn' + (peek && concealed ? ' peeking' : '')}>
            <span className="felt-face"><Card card={showFace ? card : undefined} back={concealed && Boolean(card)} highlighted={highlighted}/></span>
            {turn && showFace && <span className="felt-card-reverse" aria-hidden="true"><Card back/></span>}
          </span>
        </span>
      </span>
    </span>
  </span>;
}

function Packet({side}) {
  return <span className={'deck-packet' + (side ? ' deck-' + side : '')}>
    {[0,1,2,3,4].map(layer => <i key={layer} style={{'--layer':layer}}/>)}
  </span>;
}

function DealerPortrait({cue,hand,watching}) {
  const image = useRef(null);
  const canvas = useRef(null);
  const rig = useRef(null);
  useEffect(() => {
    rig.current = mountDealer(canvas.current,image.current);
    return () => rig.current?.dispose();
  },[]);
  useEffect(() => {
    rig.current?.update(cue,hand,watching,canvas.current.closest('.app')?.dataset.dealMotion !== 'gentle');
  });
  return <div className="table-host" role="img" aria-label="Casino dealer">
    <img ref={image} src="/dealer.webp" alt="" draggable="false"/>
    <canvas ref={canvas} aria-hidden="true"/>
  </div>;
}

export function DealerStation({blackjack = false, shuffling = false, cutting = false, discarded = 0, burning = false,
  showHost = true, cue, mucked, hand, watching}) {
  const action = shuffling ? 'shuffle' : cutting ? 'cut' : cue?.kind ?? 'idle';
  const id = action+':'+(cue?.id ?? '');
  const deckVisible = !blackjack || shuffling;
  return <>
    {showHost && <DealerPortrait cue={shuffling || cutting ? {kind:action} : cue} hand={hand} watching={watching}/>}
    <div className={'dealer-deck' +
      (shuffling ? ' shuffling' : '') + (cutting ? ' cutting' : '')} data-action={action} data-deal-origin aria-hidden="true">
      {!blackjack && !shuffling && <i className="cut-card" key={cutting ? 'cut' : 'ready'}/>}
      {deckVisible && <Packet key={'packet:'+id} side={shuffling || cutting ? 'left' : undefined}/>}
      {(shuffling || cutting) && <Packet key={'packet-right:'+id} side="right"/>}
    </div>
    {!blackjack && <div className="discard-tray" data-filled={discarded > 0} aria-hidden="true">
      {discarded > 0 && <div className="burn-packet" key={discarded} data-catch={burning}>
        <TableCard card={{id:discarded}} concealed slide={burning}/>
      </div>}
    </div>}
    {mucked !== undefined && <div className="muck-tray" data-muck-tray data-filled={mucked > 0} aria-hidden="true">
      {mucked > 0 && <TableCard card={{id:mucked}} concealed/>}
    </div>}
  </>;
}

export function MuckFlight({seat}) {
  const flight = useRef(null);
  useLayoutEffect(() => {
    const node = flight.current;
    if (!node.animate || node.closest('.app')?.dataset.dealMotion === 'gentle' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const stage = node.parentElement;
    const bounds = stage.getBoundingClientRect();
    const from = stage.querySelector('[data-hole-lane="'+seat+'"]')?.getBoundingClientRect();
    const to = stage.querySelector('[data-muck-tray]')?.getBoundingClientRect();
    if (!from?.width || !to?.width) return;
    const startX = from.left-bounds.left+from.width/2;
    const startY = from.top-bounds.top+from.height/2;
    const endX = to.left-bounds.left+to.width/2;
    const endY = to.top-bounds.top+to.height/2;
    node.animate([
      {transform:`translate(${startX}px,${startY}px) translate(-50%,-50%) rotate(-13deg) scale(1.12)`,opacity:.96},
      {transform:`translate(${endX}px,${endY}px) translate(-50%,-50%) rotate(9deg) scale(.8)`,opacity:1,offset:.86},
      {transform:`translate(${endX}px,${endY}px) translate(-50%,-50%) rotate(6deg) scale(.76)`,opacity:0},
    ],{duration:tableTime(360),easing:'cubic-bezier(.23,.75,.24,1)',fill:'both'});
  },[seat]);
  return <span className="muck-flight" ref={flight} aria-hidden="true"><Card back/><Card back/></span>;
}
