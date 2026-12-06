import {Fragment} from 'react';
import {CHIP_ORDER, DENOMINATIONS, rackValue} from './chipRack.js';
import {chipIllustration} from './chipArt.js';
import {chipRows} from './chipStacks.js';
import {chips} from './poker.js';

export const FLIGHT_MS = 900;
const positionStyle = ([x,y]) => ({left:x+'%',top:y+'%'});
const EDGE_OFFSETS = [0,-.021,.016,-.014,.019];

function Stack({index,count,layers}) {
  const denomination = DENOMINATIONS[index];
  const art = chipIllustration(index);
  return <span className="chip-stack" data-denomination={denomination} data-count={count} aria-hidden="true">
    <span className="chip-discs" style={{'--rise':layers-1,'--chip-art':art && `url('${art}')`}}>
      {Array.from({length:layers}, (_,layer) => <i className="chip-disc" key={layer}
        style={{'--lift':layer,'--nudge':EDGE_OFFSETS[layer%EDGE_OFFSETS.length]}}>{!art && chips(denomination)}</i>)}
    </span>
  </span>;
}

function ChipRows({rack,pile}) {
  const rows = chipRows(rack,pile);
  return <div className="chip-rows" aria-hidden="true">
    {rows.slice().reverse().map((row,index) => <div className="chip-row" key={rows.length-1-index}>
      {row.map(stack => <Stack key={stack.index+':'+stack.number} {...stack}/>)}
    </div>)}
  </div>;
}

export function ChipRack({rack, name, position, small = false, pile = false}) {
  const amount = rackValue(rack);
  if (!amount) return null;
  const indexes = CHIP_ORDER.filter(index => rack[index] > 0);
  const counts = indexes.map(index => rack[index] + ' × ' + chips(DENOMINATIONS[index]));
  return <div className={'chip-rack' + (small ? ' small-chip-rack' : '') + (pile ? ' table-pile' : '')} style={position && positionStyle(position)}
    role="img" aria-label={name + ' ' + chips(amount) + ', ' + counts.join(', ')} data-rack={name}>
    <ChipRows rack={rack} pile={pile}/>
  </div>;
}

export function ChipFlight({rack, from, to}) {
  return <div className="chip-flight" aria-hidden="true">
    <div className="chip-packet" style={{'--from-x':from[0]+'%', '--from-y':from[1]+'%',
      '--to-x':to[0]+'%', '--to-y':to[1]+'%'}}>
      <ChipRows rack={rack} pile/>
    </div>
  </div>;
}

export function TableChips({stacks,flights}) {
  return <>
    {stacks.map(stack => <ChipRack key={stack.name} {...stack}/>)}
    {flights.map(({id,...flight}) => <Fragment key={id}>
      <ChipFlight {...flight}/>
      <span className="chip-arrival" style={positionStyle(flight.to)} data-award={Boolean(flight.award)} aria-hidden="true"/>
    </Fragment>)}
  </>;
}

export function ChipBreakdown({rack}) {
  return <>
    <p className="chip-breakdown-total"><span>Available to bet</span><strong>{chips(rackValue(rack))}</strong></p>
    <ul className="chip-breakdown" aria-label="Chips by value">
      {CHIP_ORDER.map(index => {
        const art = chipIllustration(index);
        const count = rack[index] ?? 0;
        return <li key={index}>
          {art && <img src={art} alt="" width="42" height="26"/>}
          <strong>{chips(DENOMINATIONS[index])}</strong>
          <span>{count} {count === 1 ? 'chip' : 'chips'}</span>
        </li>;
      })}
    </ul>
  </>;
}
