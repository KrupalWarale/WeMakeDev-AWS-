// One-time demo data around Rahuri (Maharashtra) so the map and lists look lived-in.
// It is merged into the same localStorage keys the real forms use, and can be deleted like any record.
const FLAG = 'wn-demo-v1';
if (!localStorage.getItem(FLAG)) {
  const now = Date.now(), m = 60000, puppy = '/images/Shivering%20Snowy%20Puppy.png';
  const rep = (id, mins, t, l, lat, lng, area, by, phone, pet, extra) => Object.assign({
    id, ts: now - mins * m, t, l, lat, lng, done: false, photo: null, demo: true, area, by: { name: by, phone }, pet
  }, extra || {});
  const reports = [
    rep(101, 9, 'dog', 3, 19.3935, 74.6512, 'Rahuri Bus Stand', 'Priya Kulkarni', '98220 11201',
      { name: 'Moti', breed: 'Indie pup', age: '3 months', colour: 'Brown & white', condition: 'Shivering, very weak', notes: 'Curled up behind the ticket counter, no mother around.' }, { photo: puppy }),
    rep(102, 35, 'cat', 2, 19.3898, 74.6468, 'Market Yard', 'Rohan Gaikwad', '98909 44782',
      { name: 'Mau', breed: 'Domestic cat', age: '1 year', colour: 'Grey tabby', condition: 'Cold, hungry', notes: 'Sleeping on a sack near the grain stalls.' }),
    rep(103, 70, 'dog', 1, 19.3855, 74.656, 'MPKV Campus Gate', 'Sneha Patil', '97300 55218',
      { name: 'Bruno', breed: 'Indie', age: '4 years', colour: 'Black', condition: 'Healthy, cold', notes: 'Friendly. Needs a dry bed for the night.' }, { photo: puppy }),
    rep(104, 120, 'cat', 3, 19.3968, 74.6441, 'Near Rahuri Factory', 'Amit Deshmukh', '98500 77130',
      { name: 'Chikoo', breed: 'Kitten', age: '2 months', colour: 'Orange', condition: 'Injured paw, shivering', notes: 'Found under a parked tempo.' }),
    rep(105, 180, 'dog', 2, 19.3902, 74.642, 'Rahuri Railway Station', 'Kavita Jadhav', '99220 66341',
      { name: 'Tiger', breed: 'Indie', age: '2 years', colour: 'Tan', condition: 'Cold', notes: 'Waiting on the platform every night.' },
      { done: true, shelter: { by: 'Patil Agro Store', ts: now - 60 * m } }),
    rep(106, 300, 'dog', 1, 19.3999, 74.6535, 'Dhamori Road', 'Sachin More', '98812 90456',
      { name: 'Lali', breed: 'Indie', age: '1 year', colour: 'White', condition: 'Cold, limping a little', notes: 'Stays near the petrol pump.' }),
    rep(107, 420, 'cat', 1, 19.3871, 74.6411, 'Gaikwad Wasti', 'Meera Shinde', '97650 23890',
      { name: 'Simba', breed: 'Domestic cat', age: '3 years', colour: 'Cream', condition: 'Healthy', notes: 'Sheltered in a dairy shed.' },
      { done: true, shelter: { by: 'Gaikwad Dairy', ts: now - 200 * m } })
  ];
  const off = (id, name, phone, area, lat, lng, items, mins) => ({ id, ts: now - mins * m, name, phone, area, lat, lng, items, demo: true });
  const offers = [
    off(201, 'Patil Agro Store', '98220 31100', 'Main Road, Rahuri', 19.3918, 74.6475, { shelter: 3, mattress: 2, blanket: 6 }, 600),
    off(202, 'Gaikwad Dairy', '98909 20211', 'Gaikwad Wasti', 19.3879, 74.6419, { shelter: 2, meal: 10, heater: 1 }, 800),
    off(203, 'Sai Medical', '97300 80933', 'Bus Stand Road', 19.3942, 74.6501, { blanket: 12, ride: 1 }, 400),
    off(204, 'Jadhav Hardware', '98500 12877', 'Market Yard', 19.3889, 74.6492, { shelter: 1, mattress: 4 }, 300),
    off(205, 'Rahuri Cold Storage', '98812 56644', 'MIDC Road', 19.3961, 74.6568, { shelter: 4, heater: 2 }, 900),
    off(206, 'Anand Tea Stall', '99220 41572', 'Railway Station Road', 19.3908, 74.6436, { meal: 20 }, 200)
  ];
  const old = k => JSON.parse(localStorage.getItem(k) || '[]');
  try {
    localStorage.setItem('wn-reports', JSON.stringify(old('wn-reports').filter(r => r.id > 3).concat(reports)));
    localStorage.setItem('wn-offers', JSON.stringify(old('wn-offers').concat(offers)));
    localStorage.setItem(FLAG, '1');
  } catch (e) { /* storage full or blocked: skip the demo data */ }
}

// second demo batch: animals already in shelter (for the adoption/visit page) and a few fundraisers
const FLAG2 = 'wn-demo-v2';
if (!localStorage.getItem(FLAG2)) {
  const now = Date.now(), m = 60000, puppy = '/images/Shivering%20Snowy%20Puppy.png';
  const sh = (id, days, t, lat, lng, area, by, phone, pet, who, portrait) => ({
    id, ts: now - days * 1440 * m, t, l: 2, lat, lng, done: true, photo: null, demo: true, area, by: { name: by, phone }, pet,
    shelter: { by: who, ts: now - (days * 1440 - 90) * m }, portrait: portrait || null
  });
  const animals = [
    sh(108, 3, 'dog', 19.3912, 74.6455, 'Rahuri Market', 'Neha Pawar', '98230 44115', { name: 'Rani', breed: 'Indie', age: '1 year', colour: 'Golden', condition: 'Healthy, vaccinated', notes: 'Gentle with children.' }, 'Patil Agro Store', puppy),
    sh(109, 5, 'dog', 19.3946, 74.6492, 'Bus Stand Road', 'Vikram Shinde', '98900 12874', { name: 'Kalu', breed: 'Indie', age: '3 years', colour: 'Black', condition: 'Healthy', notes: 'Calm, good guard dog.' }, 'Rahuri Cold Storage', null),
    sh(110, 2, 'cat', 19.3881, 74.6428, 'Railway Station Road', 'Pooja Kadam', '97650 88120', { name: 'Gudiya', breed: 'Domestic cat', age: '8 months', colour: 'White & grey', condition: 'Healthy', notes: 'Playful and litter trained.' }, 'Anand Tea Stall', null),
    sh(111, 7, 'dog', 19.3977, 74.6521, 'MIDC Road', 'Rahul Jagtap', '99220 70431', { name: 'Bittu', breed: 'Indie pup', age: '4 months', colour: 'Brown', condition: 'Recovered from a cold', notes: 'Loves to cuddle.' }, 'Gaikwad Dairy', puppy)
  ];
  const fund = (id, title, service, pet, goal, base, by, mins, desc) => ({ id, title, service, pet, goal, base, by, ts: now - mins * m, desc, demo: true, demoV: ['Shop owner', 'Neighbour', 'Provider'] });
  const funds = [
    fund(301, "Surgery for Chikoo's injured paw", 'Vet treatment', 'Chikoo', 400, 215, 'Amit Deshmukh', 2000, 'A kitten with a hurt paw needs an operation and a week of medicine.'),
    fund(302, 'Winter food for 12 street dogs', 'Food', '', 150, 90, 'Rahuri Animal Care Group', 3000, 'Rice, milk and eggs for the dogs around the bus stand until February.'),
    fund(303, 'Anti-rabies vaccination drive', 'Vaccination', '', 300, 120, 'Sneha Patil', 4200, 'Vaccinate the strays near the college campus.'),
    fund(304, 'Repair the kennel roof', 'Shelter repair', '', 200, 60, 'Gaikwad Dairy', 1500, 'The roof leaks. We need sheets and labour before the next cold spell.')
  ];
  try {
    localStorage.setItem('wn-reports', JSON.stringify(JSON.parse(localStorage.getItem('wn-reports') || '[]').concat(animals)));
    localStorage.setItem('wn-funds', JSON.stringify(JSON.parse(localStorage.getItem('wn-funds') || '[]').concat(funds)));
    localStorage.setItem(FLAG2, '1');
  } catch (e) { /* storage full or blocked */ }
}

if (!localStorage.getItem('wn-demo-v3')) {
  try { const f = JSON.parse(localStorage.getItem('wn-funds') || '[]'); f.forEach(x => { if (x.demo && !x.demoV) x.demoV = ['Shop owner', 'Neighbour', 'Provider']; }); localStorage.setItem('wn-funds', JSON.stringify(f)); } catch (e) {}
  localStorage.setItem('wn-demo-v3', '1');
}
