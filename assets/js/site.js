'use strict';

const publicationToolbar = document.querySelector('.publication-toolbar');
const filterButtons = [...publicationToolbar.querySelectorAll('button')];
const publications = [...document.querySelectorAll('.publication-list details')].map((element) => ({
  element, text: element.textContent.toLowerCase().replace(/\s+/g, ' '),
}));
const publicationCount = document.querySelector('#publication-count');
const publicationQuery = document.querySelector('#publication-query');
const publicationEmpty = document.querySelector('#publication-empty');
let publicationTopic = 'all';

publicationToolbar.hidden = false;
publicationToolbar.addEventListener('click', (event) => {
  const selected = event.target.closest('button[data-filter]');
  if (!selected) return;

  publicationTopic = selected.dataset.filter;
  filterButtons.forEach((button) => button.setAttribute('aria-pressed', String(button === selected)));
  updatePublications();
});
publicationQuery.addEventListener('input', updatePublications);
updatePublications();

function updatePublications() {
  const terms = publicationQuery.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
  let shown = 0;
  for (const { element, text } of publications) {
    const matchesTopic = publicationTopic === 'all' || element.dataset.topic === publicationTopic;
    const matchesQuery = terms.every((term) => text.includes(term));
    element.hidden = !matchesTopic || !matchesQuery;
    if (!element.hidden) shown += 1;
  }
  publicationCount.textContent = `${shown} ${shown === 1 ? 'publication' : 'publications'}`;
  publicationEmpty.hidden = shown > 0;
}

const cover = document.querySelector('.hero-visual img');
cover.addEventListener('error', () => { cover.hidden = true; });
if (cover.complete && !cover.naturalWidth) cover.hidden = true;

const canvas = document.querySelector('#antibody');
const ctx = canvas.getContext('2d');
if (ctx) initializeAntibody();

function initializeAntibody() {
  const toolbar = document.querySelector('#model-toolbar');
  const classControls = document.querySelector('#model-classes');
  const classButtons = [...classControls.querySelectorAll('button')];
  const modelTitle = document.querySelector('#model-title');
  const modelDescription = document.querySelector('#model-description');
  const forms = {
    IgG: ['An IgG antibody', 'IgG is a single Y-shaped antibody unit.'],
    IgA: ['A secreted IgA dimer', 'Secretory IgA often contains two antibody units linked by a joining chain.'],
    IgM: ['A secreted IgM pentamer', 'A common secreted form of IgM contains five antibody units arranged around a center.'],
    IgD: ['An IgD antibody', 'IgD has a comparatively long, flexible hinge between its arms and stem.'],
    IgE: ['An IgE antibody', 'IgE has an extra constant-region domain in each heavy chain.'],
  };
  const initialYaw = -.28;
  const initialPitch = -.14;
  let model = buildAntibody('IgG');
  let yaw = initialYaw;
  let pitch = initialPitch;
  let drag = null;

  function draw() {
    const bounds = canvas.getBoundingClientRect();
    const width = bounds.width;
    const height = bounds.height;
    if (!width || !height) return;

    const density = Math.min(window.devicePixelRatio || 1, 2);
    const pixelWidth = Math.round(width * density);
    const pixelHeight = Math.round(height * density);
    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
      canvas.width = pixelWidth;
      canvas.height = pixelHeight;
    }
    ctx.setTransform(density, 0, 0, density, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const cx = width / 2;
    const cy = height / 2 + 8;
    const scale = Math.min(width / 340, height / 275);
    ctx.strokeStyle = '#d6b59e23';
    ctx.lineWidth = 1;
    for (const radius of [79, 118]) {
      ctx.beginPath();
      ctx.arc(cx, cy, radius * scale, 0, Math.PI * 2);
      ctx.stroke();
    }

    const cyaw = Math.cos(yaw);
    const syaw = Math.sin(yaw);
    const cpitch = Math.cos(pitch);
    const spitch = Math.sin(pitch);
    const projected = model.map((point) => {
      const x = point.x * cyaw + point.z * syaw;
      const depth = -point.x * syaw + point.z * cyaw;
      const y = point.y * cpitch - depth * spitch;
      const z = point.y * spitch + depth * cpitch;
      const magnification = 390 / (390 - z);
      return { x: cx + x * scale * magnification, y: cy - y * scale * magnification,
        z, radius: point.radius * scale * magnification, tone: point.tone };
    }).sort((first, second) => first.z - second.z);

    for (const { x, y, radius, tone } of projected) {
      const light = ctx.createRadialGradient(x - radius * .32, y - radius * .36, radius * .03, x, y, radius);
      light.addColorStop(0, tone.highlight);
      light.addColorStop(.58, tone.mid);
      light.addColorStop(1, tone.shadow);
      ctx.fillStyle = light;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  canvas.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    canvas.setPointerCapture(event.pointerId);
    drag = { pointer: event.pointerId, x: event.clientX, y: event.clientY };
  });
  canvas.addEventListener('pointermove', (event) => {
    if (drag?.pointer !== event.pointerId) return;
    yaw += (event.clientX - drag.x) * .014;
    pitch = Math.max(-1.25, Math.min(1.25, pitch + (event.clientY - drag.y) * .009));
    drag.x = event.clientX;
    drag.y = event.clientY;
    draw();
  });
  canvas.addEventListener('lostpointercapture', () => { drag = null; });
  toolbar.addEventListener('click', (event) => {
    const direction = event.target.closest('[data-turn]')?.dataset.turn;
    if (direction === undefined) return;
    if (direction === 'reset') {
      yaw = initialYaw;
      pitch = initialPitch;
    } else {
      yaw += Number(direction) * .45;
    }
    draw();
  });
  classControls.addEventListener('click', (event) => {
    const chosen = event.target.closest('button[data-class]');
    if (!chosen) return;

    const type = chosen.dataset.class;
    const [title, description] = forms[type];
    classButtons.forEach((button) => button.setAttribute('aria-pressed', String(button === chosen)));
    modelTitle.textContent = title;
    modelDescription.textContent = `${description} Representative teaching model.`;
    canvas.setAttribute('aria-label', `Rotatable model. ${description}`);
    model = buildAntibody(type);
    yaw = initialYaw;
    pitch = initialPitch;
    draw();
  });

  toolbar.hidden = false;
  classControls.hidden = false;
  canvas.closest('figure').classList.add('has-controls');
  new ResizeObserver(draw).observe(canvas);
  draw();
}

function buildAntibody(type) {
  const gold = { highlight: '#f5d8a5', mid: '#b97e4c', shadow: '#542b2d' };
  const ivory = { highlight: '#fff1d8', mid: '#c4aba3', shadow: '#54404a' };
  const joiningTone = { highlight: '#f6c7aa', mid: '#c27a6e', shadow: '#70424a' };
  const heavyChain = [
    [15, -91, 12], [16, -62, 10], [15, -34, 10], [10, -7, 8],
    [29, 18, 11], [49, 42, 15], [67, 64, 18], [86, 89, 20], [105, 110, 19],
  ];
  const lightChain = [[48, 23, 22], [70, 37, 29], [87, 58, 32], [105, 78, 31], [123, 97, 28]];
  if (type === 'IgE') heavyChain.unshift([14, -116, 13]);
  if (type === 'IgD') {
    heavyChain[3][1] -= 9;
    for (const point of heavyChain.slice(4).concat(lightChain)) point[1] += 13;
  }

  const unit = [];
  for (const side of [-1, 1]) {
    addChain(heavyChain, side, 14, gold, unit);
    addChain(lightChain, side, 10.5, ivory, unit);
  }

  if (type === 'IgA') {
    const model = placeUnit(unit, .64, 0, 55).concat(placeUnit(unit, .64, Math.PI, 55));
    model.push({ x: 0, y: 0, z: 10, radius: 9, tone: joiningTone });
    return model;
  }
  if (type === 'IgM') {
    const model = Array.from({ length: 5 }, (_, index) =>
      placeUnit(unit, .44, index * 2 * Math.PI / 5, 65)).flat();
    model.push({ x: 13, y: 19, z: 9, radius: 9, tone: joiningTone });
    return model;
  }
  return unit;
}

function placeUnit(points, scale, angle, offset) {
  const cosine = Math.cos(angle);
  const sine = Math.sin(angle);
  return points.map(({ x, y, z, radius, tone }) => {
    const radial = y * scale + offset;
    return { x: x * scale * cosine - radial * sine, y: x * scale * sine + radial * cosine,
      z: z * scale, radius: radius * scale, tone };
  });
}

function addChain(path, side, baseRadius, tone, model) {
  for (let index = 1; index < path.length; index += 1) {
    const [x0, y0, z0] = path[index - 1];
    const [x1, y1, z1] = path[index];
    for (let step = 0; step < 5; step += 1) {
      const t = step / 5;
      const radius = baseRadius * (.67 + .33 * Math.sin(t * Math.PI));
      model.push({ x: side * (x0 + (x1 - x0) * t), y: y0 + (y1 - y0) * t,
        z: z0 + (z1 - z0) * t, radius, tone });
    }
  }
  const [x, y, z] = path.at(-1);
  model.push({ x: side * x, y, z, radius: baseRadius * .68, tone });
}
