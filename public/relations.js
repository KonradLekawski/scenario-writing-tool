function element(tag, className, text) {
  const node = document.createElement(tag);
  node.className = className;
  if (text) node.textContent = text;
  return node;
}

const nodeWidth = 128;
const nodeHeight = 48;
const focusByProject = new Map();

function arrange(people) {
  const rings = [];
  let start = 0;
  let capacity = 8;
  while (start < people.length) {
    rings.push(people.slice(start, start + capacity));
    start += capacity;
    capacity += 6;
  }

  const width = 560 + 230 * Math.max(0, rings.length - 1);
  const height = 340 + 190 * Math.max(0, rings.length - 1);
  const points = new Map();
  rings.forEach((ring, level) => {
    ring.forEach((person, index) => {
      const angle = -Math.PI / 2 + index * 2 * Math.PI / ring.length + (level % 2) * 0.19;
      const rx = ring.length === 1 && level === 0 ? 0 : 187 + level * 115;
      const ry = ring.length === 1 && level === 0 ? 0 : 118 + level * 95;
      points.set(person.id, { x: width / 2 + rx * Math.cos(angle), y: height / 2 + ry * Math.sin(angle) });
    });
  });
  return { width, height, points };
}

function boundary(point, control) {
  const x = control.x - point.x;
  const y = control.y - point.y;
  const scale = 1 / Math.max(Math.abs(x) / (nodeWidth / 2 + 5), Math.abs(y) / (nodeHeight / 2 + 5));
  return { x: point.x + x * scale, y: point.y + y * scale };
}

function trace(context, start, end, offset, color, weight) {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const distance = Math.hypot(dx, dy);
  const control = {
    x: (start.x + end.x) / 2 - dy / distance * offset,
    y: (start.y + end.y) / 2 + dx / distance * offset,
  };
  const from = boundary(start, control);
  const to = boundary(end, control);
  context.strokeStyle = color;
  context.fillStyle = color;
  context.lineWidth = weight;
  context.beginPath();
  context.moveTo(from.x, from.y);
  context.quadraticCurveTo(control.x, control.y, to.x, to.y);
  context.stroke();
  const angle = Math.atan2(to.y - control.y, to.x - control.x);
  context.beginPath();
  context.moveTo(to.x, to.y);
  context.lineTo(to.x - 10 * Math.cos(angle - 0.4), to.y - 10 * Math.sin(angle - 0.4));
  context.lineTo(to.x - 10 * Math.cos(angle + 0.4), to.y - 10 * Math.sin(angle + 0.4));
  context.closePath();
  context.fill();
}

function layoutEdges(links) {
  const groups = new Map();
  for (const link of links) {
    const pair = JSON.stringify([link.from, link.to].sort());
    if (!groups.has(pair)) groups.set(pair, []);
    groups.get(pair).push(link);
  }
  return [...groups.values()].flatMap(group => group.map((link, index) => ({
    link,
    offset: (index - (group.length - 1) / 2) * Math.min(42, 168 / group.length)
      * (link.from < link.to ? 1 : -1),
  })));
}

export function renderRelationshipMap(project, onSelect) {
  const panel = element('section', 'relationship-map');
  panel.setAttribute('aria-label', 'Mapa relacji');
  if (!project.characters.length) return panel;

  const nameById = new Map(project.characters.map(person => [person.id, person.name.trim() || 'Bez imienia']));
  const name = key => nameById.get(key);
  const links = project.relations.filter(link => name(link.from) && name(link.to) && link.from !== link.to);
  const edges = layoutEdges(links);
  const heading = element('div', 'relationship-map-heading');
  const title = element('h2', '', 'Mapa relacji');
  const selector = element('select', 'relationship-map-selector');
  selector.setAttribute('aria-label', 'Pokaż relacje postaci');
  selector.append(new Option('Wszystkie postacie', ''));
  for (const [key, label] of nameById) selector.append(new Option(label, key));
  heading.append(title, selector);

  const viewport = element('div', 'relationship-map-viewport');
  viewport.tabIndex = 0;
  viewport.setAttribute('aria-label', 'Przewijana mapa postaci');
  const board = element('div', 'relationship-map-board');
  const { width, height, points } = arrange(project.characters);
  board.style.width = width + 'px';
  board.style.height = height + 'px';
  const canvas = element('canvas', 'relationship-map-edges');
  canvas.setAttribute('aria-hidden', 'true');
  const scale = Math.min(window.devicePixelRatio || 1, 2048 / Math.max(width, height));
  canvas.width = Math.ceil(width * scale);
  canvas.height = Math.ceil(height * scale);
  const context = canvas.getContext('2d');
  if (context) context.scale(scale, scale);
  board.append(canvas);
  viewport.append(board);

  const relationList = element('div', 'relationship-map-links');
  const nodes = new Map();
  let focus = focusByProject.get(project.id);
  if (!name(focus)) focus = '';
  selector.value = focus;

  function draw(highlight) {
    if (!context) return;
    context.clearRect(0, 0, width, height);
    const colors = getComputedStyle(panel);
    const activeColor = colors.getPropertyValue('--map-line-active').trim() || '#2156a9';
    const normalColor = colors.getPropertyValue('--map-line').trim() || '#667991';
    for (const { link, offset } of edges) {
      if (link.id === highlight) continue;
      const connected = focus === link.from || focus === link.to;
      if (focus && !connected) continue;
      trace(context, points.get(link.from), points.get(link.to), offset,
        connected ? activeColor : normalColor, connected ? 2 : 1.5);
    }
    const selected = edges.find(({ link }) => highlight === link.id);
    if (selected) {
      trace(context, points.get(selected.link.from), points.get(selected.link.to), selected.offset, activeColor, 3.5);
    }
  }

  function refresh() {
    const visible = focus ? links.filter(link => [link.from, link.to].includes(focus)) : links;
    const related = new Set(visible.flatMap(link => [link.from, link.to]));
    for (const [key, button] of nodes) {
      button.setAttribute('aria-pressed', String(focus === key));
      button.classList.toggle('relationship-map-node-muted', Boolean(focus) && focus !== key && !related.has(key));
    }
    relationList.replaceChildren();
    for (const link of visible) {
      const relation = element('button', 'relationship-map-link');
      relation.type = 'button';
      relation.append(element('strong', '', link.label.trim() || 'Bez nazwy'), element('span', '', `${name(link.from)} → ${name(link.to)}`));
      relation.addEventListener('click', () => onSelect(link.id));
      for (const type of ['pointerenter', 'focus']) relation.addEventListener(type, () => draw(link.id));
      for (const type of ['pointerleave', 'blur']) relation.addEventListener(type, () => draw());
      relationList.append(relation);
    }
    if (!visible.length) {
      relationList.append(element('p', 'muted', focus ? 'Ta postać nie ma jeszcze relacji.' : 'Dodaj relację, aby połączyć postacie.'));
    }
    draw();
  }

  function setFocus(key) {
    focus = key;
    selector.value = focus;
    focusByProject.set(project.id, focus);
    refresh();
  }

  selector.addEventListener('change', () => {
    setFocus(selector.value);
    const point = points.get(selector.value);
    if (point) viewport.scrollTo(point.x - viewport.clientWidth / 2, point.y - viewport.clientHeight / 2);
  });
  for (const person of project.characters) {
    const point = points.get(person.id);
    const node = element('button', 'relationship-map-node');
    node.type = 'button';
    node.style.left = point.x - nodeWidth / 2 + 'px';
    node.style.top = point.y - nodeHeight / 2 + 'px';
    node.title = name(person.id);
    node.append(element('strong', '', name(person.id)));
    if (person.role.trim()) node.append(element('span', '', person.role.trim()));
    node.addEventListener('click', () => setFocus(focus === person.id ? '' : person.id));
    nodes.set(person.id, node);
    board.append(node);
  }
  panel.append(heading, viewport, relationList);
  refresh();
  requestAnimationFrame(() => {
    const point = points.get(focus) || { x: width / 2, y: 0 };
    viewport.scrollTo(point.x - viewport.clientWidth / 2, point.y - viewport.clientHeight / 2);
    draw();
  });
  return panel;
}
