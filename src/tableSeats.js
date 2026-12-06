export const OPPONENT_SEATS = {
  1:[],
  2:[17],
  3:[17,83],
  4:[15,50,85],
  5:[13,37.5,62.5,87],
};

export function seatDirection(seat,count) {
  return seat === 0 ? 0 : Math.sign(OPPONENT_SEATS[count][seat-1]-50);
}
