// Walking paths use the open aisles. Only one person takes a break at a time.
const trips = {
  engineer: { stops: [[260, 274], [730, 274], [730, 318]], activity: "冲咖啡", line: "要不要一起等这杯咖啡？" },
  product: { stops: [[580, 290], [540, 290], [540, 359]], activity: "开短会", line: "这个问题，咱们站着聊两分钟。" },
  designer: { stops: [[420, 457], [182, 457], [182, 397]], activity: "沙发边休息", line: "休息一下，换个角度看稿子。" },
};

export function createRoutine(residents) {
  const people = residents.map(n => ({ ...n, activity: "在工位" }));
  let index = 0;
  let wait = 12;
  let route = [];
  let returning = false;
  function step(seconds) {
    const person = people[index];
    const trip = trips[person.id];
    if (wait > 0) {
      wait -= seconds;
      if (wait > 0) return;
      seconds = -wait;
      if (returning) {
        const desk = residents[index];
        route = [...trip.stops.slice(0, -1).reverse(), [desk.x, desk.y]];
        person.activity = "回工位";
      } else {
        route = [...trip.stops];
        person.activity = "去" + trip.activity;
      }
      person.line = "";
    }
    const [x, y] = route[0];
    const dx = x - person.x, dy = y - person.y;
    const distance = Math.hypot(dx, dy);
    const stride = 74 * seconds;
    if (distance > stride) {
      person.x += dx / distance * stride;
      person.y += dy / distance * stride;
      return;
    }
    person.x = x;
    person.y = y;
    route.shift();
    if (route.length) return;
    if (returning) {
      person.activity = "在工位";
      index = (index + 1) % people.length;
      wait = 7;
    } else {
      person.activity = trip.activity;
      person.line = trip.line;
      wait = 12;
    }
    returning = !returning;
  }
  return { people, step };
}
