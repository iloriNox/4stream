(function () {
  const LAMPS = { left: '593,443,23,41,0;12,396,50,65,0;43,396,50,65,0;73,396,50,65,0;-19,482,118,140,0;38,632,97,106,0;-31,792,95,126,1;74,792,95,126,1;237,258,55,75,0;265,258,55,75,0;294,258,55,75,0;322,258,55,75,0;350,258,55,75,0;379,258,55,75,0;468,284,36,41,2;122,336,101,115,0;230,336,101,115,0;284,336,101,115,0;447,336,101,115,0;234,431,202,202,1;143,394,143,295,0;385,394,143,295,0;230,807,210,276,1;305,758,60,69,2;141,698,109,145,0;174,843,44,51,2;454,843,44,51,2;539,191,47,82,0;542,331,40,70,0;542,511,40,70,0;542,651,40,70,0;542,791,40,70,0;585,680,50,117,1;613,680,50,117,1;669,680,50,117,1;600,795,71,110,0;664,795,71,110,0;746,787,36,41,2;747,895,68,93,1', right: '254,479,23,41,0;734,290,55,75,0;705,290,55,75,0;676,290,55,75,0;647,290,55,75,0;618,290,55,75,0;589,290,55,75,0;554,317,36,41,2;694,368,101,115,0;639,368,101,115,0;528,368,101,115,0;627,536,124,134,0;719,432,134,275,0;694,844,189,208,1;596,844,189,208,1;498,844,189,208,1;716,772,48,55,2;618,772,48,55,2;482,241,44,78,0;485,373,38,66,0;485,543,38,66,0;485,683,38,66,0;485,813,38,66,0;296,628,156,156,1;389,593,109,210,0;300,887,149,162,1;344,844,60,69,2;210,782,36,41,2;129,891,94,96,1;25,891,94,96,1' };
  const small = innerWidth < 735 || innerHeight < 500;
  const city = document.createElement('div');
  let seed = 23;
  const rand = function () {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const add = function (parent, tag, cls) {
    const el = document.createElement(tag);
    el.className = cls;
    parent.append(el);
    return el;
  };
  city.className = 'city';
  city.setAttribute('aria-hidden', 'true');
  const lake = add(city, 'div', 'city__lake');
  add(lake, 'i', 'city__ripples');
  add(lake, 'i', 'city__ripples city__ripples--b');
  add(lake, 'i', 'city__glare');
  const far = add(city, 'img', 'city__horizon');
  far.src = '/img/home/horizon.webp';
  far.alt = '';
  const dunes = add(city, 'img', 'city__dunes');
  dunes.src = '/img/home/dunes.webp';
  dunes.alt = '';
  for (const side of ['left', 'right']) {
    const box = add(city, 'div', 'city__palace city__palace--' + side);
    const img = add(box, 'img', '');
    img.src = '/img/home/palace-' + side + (small ? '-bold' : '') + '.webp';
    img.alt = '';
    LAMPS[side].split(';').forEach(function (row) {
      const v = row.split(',').map(Number);
      const pace = [12, 16, 10][v[4]] + rand() * [6, 8, 5][v[4]];
      const x = v[0];
      const lamp = add(box, 'i', 'city__lamp');
      lamp.style.setProperty('--x', (x / 8.4).toFixed(3) + '%');
      lamp.style.setProperty('--y', (v[1] / 10).toFixed(2) + '%');
      lamp.style.setProperty('--w', (v[2] / 8.4).toFixed(3) + '%');
      lamp.style.setProperty('--h', (v[3] / 10).toFixed(2) + '%');
      lamp.style.setProperty('--ft', pace.toFixed(2) + 's');
      lamp.style.setProperty('--fd', (-rand() * pace).toFixed(2) + 's');
      lamp.style.setProperty('--fa', ([0.44, 0.36, 0.5][v[4]] + rand() * 0.24).toFixed(2));
    });
  }
  add(city, 'i', 'city__comet');
  add(city, 'i', 'city__comet city__comet--b');
  document.body.prepend(city);
})();
