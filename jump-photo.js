export function findColorMarkers({ data, width, height }) {
  const count = width * height;
  const colors = new Uint8Array(count);
  for (let at = 0; at < count; at++) {
    const [r,g,b] = [data[at * 4], data[at * 4 + 1], data[at * 4 + 2]];
    if (r > 135 && r > g * 1.65 && r > b * 1.55) colors[at] = 1;
    if (g > 130 && g > r * 1.18 && g > b * 1.55) colors[at] = 2;
  }
  const groups = [[],[],[]];
  const queue = new Int32Array(count);
  for (let start = 0; start < count; start++) {
    const color = colors[start];
    if (!color) continue;
    let end = 1, xSum = 0, ySum = 0;
    let minX = width, maxX = 0, minY = height, maxY = 0;
    queue[0] = start;
    colors[start] = 0;
    for (let index = 0; index < end; index++) {
      const at = queue[index];
      const x = at % width, y = Math.floor(at / width);
      xSum += x; ySum += y;
      minX = Math.min(minX,x); maxX = Math.max(maxX,x);
      minY = Math.min(minY,y); maxY = Math.max(maxY,y);
      for (const next of [x ? at - 1 : -1, x + 1 < width ? at + 1 : -1, at - width, at + width]) {
        if (colors[next] !== color) continue;
        colors[next] = 0;
        queue[end++] = next;
      }
    }
    const w = maxX - minX + 1, h = maxY - minY + 1;
    if (end >= 16 && end <= count * .025 && w / h >= .45 && w / h <= 2.2 && end / (w * h) >= .42) {
      groups[color].push({ x:xSum / end, y:ySum / end });
    }
  }
  return { red:groups[1], green:groups[2] };
}

export function findJumpMarkers(image) {
  const { red, green } = findColorMarkers(image);
  return red.length === 2 && green.length === 2 ? [...red,...green] : null;
}

export function measureJump(points, referenceInches) {
  if (points.length !== 4 || !points.every(p => p && Number.isFinite(p.x) && Number.isFinite(p.y))) {
    throw new Error('Mark both reference points and both jump points.');
  }
  if (!Number.isFinite(referenceInches) || referenceInches <= 0) throw new Error('Enter the known reference length in inches.');
  const [a,b,c,d] = points;
  const dx = b.x - a.x, dy = b.y - a.y;
  const scalePixels = Math.hypot(dx,dy);
  if (scalePixels < 12) throw new Error('Use a longer reference or take a closer photo.');
  const observed = Math.hypot(d.x-c.x,d.y-c.y);
  const projected = Math.abs(((d.x-c.x)*dx + (d.y-c.y)*dy)/scalePixels);
  if (observed < 3 || projected / observed < .87) throw new Error('Make the two pairs run in the same direction and check the marker positions.');
  return referenceInches * projected / scalePixels;
}

export function bindJumpPhoto(onUse) {
  const get = id => document.getElementById(id);
  const canvas = get('jump-photo-canvas');
  const context = canvas.getContext('2d', { willReadFrequently:true });
  const background = document.createElement('canvas');
  const draw = background.getContext('2d', { willReadFrequently:true });
  const field = get('jump-photo-file');
  const selector = get('jump-point');
  const status = get('jump-photo-result');
  const apply = get('jump-photo-use');
  let points = [null,null,null,null];
  let decoded = 0;
  let automatic = false;
  let measured = null;
  const colors = ['#ff624f','#ff624f','#72ed60','#72ed60'];

  function refresh() {
    measured = null;
    apply.disabled = true;
    if (!decoded) return;
    context.drawImage(background,0,0);
    for (const i of [0,2]) {
      if (!points[i] || !points[i+1]) continue;
      context.strokeStyle = colors[i];
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(points[i].x,points[i].y);
      context.lineTo(points[i+1].x,points[i+1].y);
      context.stroke();
    }
    points.forEach((point,i) => {
      if (!point) return;
      context.beginPath();
      context.arc(point.x,point.y,9,0,2*Math.PI);
      context.fillStyle = colors[i];
      context.fill();
      context.fillStyle = '#101018';
      context.font = 'bold 12px sans-serif';
      context.textBaseline = 'middle';
      context.textAlign = 'center';
      context.fillText(i + 1,point.x,point.y);
    });
    try {
      measured = measureJump(points, get('jump-reference').valueAsNumber);
      status.textContent = measured.toFixed(1) + ' in estimated. Check all four markers before using.';
      apply.disabled = false;
    } catch (error) { status.textContent = error.message; }
  }

  function detect() {
    if (!decoded) return;
    const found = findJumpMarkers(draw.getImageData(0,0,background.width,background.height));
    automatic = Boolean(found);
    if (found) points = found;
    refresh();
    if (!found && !measured) status.textContent = 'Could not isolate two red and two green markers. Tap each point on the photo.';
  }

  let fileRevision = 0;
  field.addEventListener('change', () => {
    const file = field.files[0];
    const rev = ++fileRevision;
    decoded = 0;
    measured = null;
    apply.disabled = true;
    get('jump-photo-editor').hidden = true;
    if (!file) { status.textContent = ''; return; }
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      if (rev !== fileRevision || !field.isConnected) return;
      const scale = Math.min(1, 860 / Math.max(image.naturalWidth,image.naturalHeight));
      canvas.width = background.width = Math.max(1,Math.round(image.naturalWidth * scale));
      canvas.height = background.height = Math.max(1,Math.round(image.naturalHeight * scale));
      draw.drawImage(image,0,0,canvas.width,canvas.height);
      points = [null,null,null,null];
      selector.value = '0';
      decoded = rev;
      get('jump-photo-editor').hidden = false;
      detect();
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      if (rev === fileRevision && field.isConnected) status.textContent = 'Choose a photo this browser can open, such as JPG or PNG.';
    };
    image.src = url;
  });
  canvas.addEventListener('click', event => {
    const box = canvas.getBoundingClientRect();
    const index = Number(selector.value);
    points[index] = {
      x:(event.clientX-box.left)*canvas.width/box.width,
      y:(event.clientY-box.top)*canvas.height/box.height,
    };
    automatic = false;
    if (index < 3) selector.value = String(index + 1);
    refresh();
  });
  canvas.addEventListener('keydown', event => {
    const directions = { ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1],Enter:[0,0] };
    if (!Object.hasOwn(directions,event.key)) return;
    event.preventDefault();
    const index = Number(selector.value);
    const [dx,dy] = directions[event.key];
    const point = points[index] || {x:canvas.width/2,y:canvas.height/2};
    const step = event.shiftKey ? 10 : 1;
    points[index] = {
      x:Math.max(0,Math.min(canvas.width-1,point.x+dx*step)),
      y:Math.max(0,Math.min(canvas.height-1,point.y+dy*step)),
    };
    automatic = false;
    refresh();
  });
  get('jump-reference').addEventListener('input',refresh);
  get('jump-photo-detect').addEventListener('click',detect);
  get('jump-photo-reset').addEventListener('click', () => {
    points = [null,null,null,null];
    selector.value = '0';
    automatic = false;
    refresh();
  });
  const kind = get('jump-photo-kind');
  const showSetup = () => {
    get('jump-photo-targets').textContent = kind.value === 'vertical'
      ? 'Mark standing reach and highest jump touch with two bright green stickers. Take one square-on photo of the wall or target from a safe distance.'
      : 'Mark the takeoff line and the nearest landing mark with two bright green stickers after the attempt. Photograph the floor straight down, with all markers on the floor.';
  };
  kind.addEventListener('change',showSetup);
  showSetup();
  apply.addEventListener('click', () => {
    if (measured === null) return;
    onUse(kind.value, measured, automatic ? 'Calibrated jump photo; color markers detected and reviewed' :
      'Calibrated jump photo; markers placed or corrected manually');
    status.textContent = measured.toFixed(1) + ' in sent to Performance measurement.';
  });
}
