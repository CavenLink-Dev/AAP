export function RangeSlider({min = 0,max,step = 1,value,onChange,...props}) {
  const progress = max > min ? 100*(value-min)/(max-min) : 0;
  return <input {...props} className="range-slider" type="range" min={min} max={max} step={step}
    style={{'--range-progress':progress+'%'}} value={value} onChange={event => onChange(event.target.valueAsNumber)}/>;
}
