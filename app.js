const state = {
  skills: [],
  tags: [],
  weaponTypes: [],
  includedTags: new Set(),
  excludedTags: new Set(),
  includedWeapons: new Set(),
  excludedWeapons: new Set(),
  includeSpecial: false,
  pool: [],
  wheelSkills: [],
  rotation: 0,
  spinning: false,
};

const WHEEL_SIZE = 10;
const $ = id => document.getElementById(id);
const escapeHtml = s => String(s).replace(/[&<>'"]/g, c => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;'
}[c]));

function resolveIconUrl(iconUrl) {
  if (!iconUrl) return '';
  const filename = iconUrl.split('/').pop();
  return `assets/icons/${filename}`;
}

function setResultIcon(iconUrl) {
  const icon = $('resultIcon');
  const localSrc = resolveIconUrl(iconUrl);
  icon.onerror = () => {
    if (!iconUrl || icon.dataset.fallback === '1') {
      icon.onerror = null;
      return;
    }
    icon.dataset.fallback = '1';
    const path = iconUrl.replace(/^https?:\/\//, '');
    icon.src = `https://images.weserv.nl/?url=${encodeURIComponent(path)}&n=-1`;
  };
  icon.removeAttribute('data-fallback');
  icon.src = localSrc;
}

async function init() {
  const [skills, tags, weapons] = await Promise.all(
    ['data/skills.json', 'data/tags.json', 'data/weapon-types.json'].map(url =>
      fetch(url).then(response => {
        if (!response.ok) throw new Error(`Could not load ${url}`);
        return response.json();
      })
    )
  );

  state.skills = skills;
  state.tags = tags;
  state.weaponTypes = weapons;
  renderWeaponFilters();
  renderTags();
  bind();
  applyFilters();
  buildWheel(true);
}

function renderWeaponFilters() {
  const groups = new Map();
  for (const weapon of state.weaponTypes) {
    if (!groups.has(weapon.group)) groups.set(weapon.group, []);
    groups.get(weapon.group).push(weapon);
  }

  $('weaponFilters').innerHTML = [...groups.entries()].map(([group, weapons]) => `
    <section class="filter-group">
      <h3>${escapeHtml(formatGroupName(group))}</h3>
      <div class="chip-list">
        ${weapons.map(weapon => `
          <button class="filter-chip" data-weapon="${escapeHtml(weapon.id)}" type="button" aria-pressed="false">
            ${escapeHtml(weapon.name)}
          </button>
        `).join('')}
      </div>
    </section>
  `).join('');
}

function formatGroupName(group) {
  return String(group)
    .split('-')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

function renderTags() {
  $('tagFilters').innerHTML = state.tags.map(tag => `
    <button class="filter-chip" data-tag="${escapeHtml(tag)}" type="button" aria-pressed="false">
      ${escapeHtml(tag)}
    </button>
  `).join('');
}

function bind() {
  $('specialToggle').addEventListener('change', event => {
    state.includeSpecial = event.target.checked;
    applyFilters();
  });

  $('tagFilters').addEventListener('click', event => {
    const button = event.target.closest('[data-tag]');
    if (!button) return;
    cycleFilter(button, button.dataset.tag, state.includedTags, state.excludedTags);
    applyFilters();
  });

  $('weaponFilters').addEventListener('click', event => {
    const button = event.target.closest('[data-weapon]');
    if (!button) return;
    cycleFilter(button, button.dataset.weapon, state.includedWeapons, state.excludedWeapons);
    applyFilters();
  });

  $('clearTags').addEventListener('click', () => {
    state.includedTags.clear();
    state.excludedTags.clear();
    resetChipStates('#tagFilters .filter-chip');
    applyFilters();
  });

  $('clearWeapons').addEventListener('click', () => {
    state.includedWeapons.clear();
    state.excludedWeapons.clear();
    resetChipStates('#weaponFilters .filter-chip');
    applyFilters();
  });

  $('resetFilters').addEventListener('click', () => {
    state.includedTags.clear();
    state.excludedTags.clear();
    state.includedWeapons.clear();
    state.excludedWeapons.clear();
    state.includeSpecial = false;
    $('specialToggle').checked = false;
    resetChipStates('.filter-chip');
    $('searchInput').value = '';
    $('searchResults').hidden = true;
    applyFilters();
  });

  $('newWheelButton').addEventListener('click', () => buildWheel(true));
  $('randomButton').addEventListener('click', () => selectSkill(randomFrom(state.pool)));
  $('rerollButton').addEventListener('click', () => selectSkill(randomFrom(state.pool)));
  $('spinButton').addEventListener('click', spin);
  $('searchInput').addEventListener('input', search);

  document.addEventListener('click', event => {
    if (!event.target.closest('.search-wrap')) $('searchResults').hidden = true;
  });
}

function cycleFilter(button, value, included, excluded) {
  if (!included.has(value) && !excluded.has(value)) {
    included.add(value);
    button.dataset.state = 'include';
    button.setAttribute('aria-label', `${button.textContent.trim()}: included`);
  } else if (included.has(value)) {
    included.delete(value);
    excluded.add(value);
    button.dataset.state = 'exclude';
    button.setAttribute('aria-label', `${button.textContent.trim()}: excluded`);
  } else {
    excluded.delete(value);
    delete button.dataset.state;
    button.setAttribute('aria-label', `${button.textContent.trim()}: not filtered`);
  }
}

function resetChipStates(selector) {
  document.querySelectorAll(selector).forEach(button => {
    delete button.dataset.state;
    button.setAttribute('aria-pressed', 'false');
  });
}

function applyFilters() {
  state.pool = state.skills.filter(skill => {
    if (!state.includeSpecial && skill.special) return false;

    for (const tag of state.includedTags) {
      if (!skill.tags.includes(tag)) return false;
    }
    for (const tag of state.excludedTags) {
      if (skill.tags.includes(tag)) return false;
    }

    if (state.includedWeapons.size > 0) {
      const matchesIncludedWeapon = [...state.includedWeapons].some(weapon =>
        weapon === 'no-weapon-requirement'
          ? skill.weaponTypes.length === 0
          : skill.weaponTypes.includes(weapon)
      );
      if (!matchesIncludedWeapon) return false;
    }

    const matchesExcludedWeapon = [...state.excludedWeapons].some(weapon =>
      weapon === 'no-weapon-requirement'
        ? skill.weaponTypes.length === 0
        : skill.weaponTypes.includes(weapon)
    );
    if (matchesExcludedWeapon) return false;

    return true;
  });

  $('matchCount').textContent = state.pool.length;
  $('poolChangedNote').hidden = wheelMatchesCurrentPool();

  const disabled = state.pool.length === 0;
  $('spinButton').disabled = disabled;
  $('randomButton').disabled = disabled;
  $('newWheelButton').disabled = disabled;
}

function wheelMatchesCurrentPool() {
  if (!state.wheelSkills.length) return state.pool.length === 0;
  const ids = new Set(state.pool.map(skill => skill.id));
  return state.wheelSkills.every(skill => ids.has(skill.id));
}

function sample(array, amount) {
  const copy = [...array];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, amount);
}

function buildWheel(resetRotation = false) {
  if (state.spinning) return;
  state.wheelSkills = sample(state.pool, WHEEL_SIZE);
  $('poolChangedNote').hidden = true;
  drawWheel(resetRotation);
}

function drawWheel(resetRotation = false) {
  const svg = $('wheel');
  svg.innerHTML = '';
  svg.style.transition = 'none';
  if (resetRotation) {
    state.rotation = 0;
    svg.style.transform = 'rotate(0deg)';
  }
  void svg.offsetWidth;
  svg.style.transition = 'transform 5.2s cubic-bezier(.12,.7,.08,1)';

  if (!state.wheelSkills.length) {
    svg.innerHTML = '<circle cx="300" cy="300" r="278" fill="#101310" stroke="#4a332c" stroke-width="2"/><text x="300" y="290" text-anchor="middle" fill="#d6cbb2" font-size="22">No matching skills</text><text x="300" y="322" text-anchor="middle" fill="#888e85" font-size="14">Remove one or more filters</text>';
    return;
  }

  const count = state.wheelSkills.length;
  const step = 360 / count;
  state.wheelSkills.forEach((skill, index) => {
    const start = -90 + index * step;
    const end = start + step;
    const p1 = polar(300, 300, 278, start);
    const p2 = polar(300, 300, 278, end);
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', `M300 300 L${p1.x} ${p1.y} A278 278 0 ${step > 180 ? 1 : 0} 1 ${p2.x} ${p2.y} Z`);
    path.setAttribute('fill', index % 2 ? '#1b201c' : '#252219');
    path.setAttribute('stroke', '#71603a');
    path.setAttribute('stroke-width', '1');
    svg.appendChild(path);

    const mid = start + step / 2;
    const textPosition = polar(300, 300, 200, mid);
    const group = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    group.setAttribute('transform', `translate(${textPosition.x} ${textPosition.y}) rotate(${mid + 90})`);
    const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    text.setAttribute('text-anchor', 'middle');
    text.setAttribute('fill', index % 2 ? '#d9d2c2' : '#e4c878');
    text.setAttribute('font-size', count >= 10 ? '12' : '14');
    text.setAttribute('font-family', 'system-ui, sans-serif');
    text.textContent = truncate(skill.name, 23);
    group.appendChild(text);
    svg.appendChild(group);
  });

  const ring = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
  ring.setAttribute('cx', '300');
  ring.setAttribute('cy', '300');
  ring.setAttribute('r', '280');
  ring.setAttribute('fill', 'none');
  ring.setAttribute('stroke', '#d1a750');
  ring.setAttribute('stroke-width', '4');
  svg.appendChild(ring);
}

function polar(cx, cy, radius, angle) {
  const radians = angle * Math.PI / 180;
  return { x: cx + radius * Math.cos(radians), y: cy + radius * Math.sin(radians) };
}

function truncate(text, maxLength) {
  return text.length > maxLength ? `${text.slice(0, maxLength - 1)}…` : text;
}

function randomFrom(array) {
  return array.length ? array[Math.floor(Math.random() * array.length)] : null;
}

function spin() {
  if (state.spinning || !state.pool.length) return;

  // Every spin gets a fresh, visible set of up to ten candidates.
  buildWheel(false);
  if (!state.wheelSkills.length) return;

  state.spinning = true;
  $('spinButton').disabled = true;
  $('newWheelButton').disabled = true;

  const selectedIndex = Math.floor(Math.random() * state.wheelSkills.length);
  const step = 360 / state.wheelSkills.length;
  const stopAngle = 360 - selectedIndex * step - step / 2;
  const currentAngle = ((state.rotation % 360) + 360) % 360;
  let delta = 360 * 6 + stopAngle - currentAngle;
  if (delta < 360 * 5) delta += 360;
  state.rotation += delta;
  $('wheel').style.transform = `rotate(${state.rotation}deg)`;

  setTimeout(() => {
    selectSkill(state.wheelSkills[selectedIndex]);
    state.spinning = false;
    $('spinButton').disabled = false;
    $('newWheelButton').disabled = false;
  }, 5250);
}

function selectSkill(skill) {
  if (!skill) return;
  $('emptyResult').hidden = true;
  $('resultCard').hidden = false;
  $('resultName').textContent = skill.name;
  setResultIcon(skill.iconUrl);
  $('resultIcon').alt = `${skill.name} icon`;
  $('resultTags').innerHTML = skill.tags.map(tag => `<span>${escapeHtml(tag)}</span>`).join('');
  const weaponNames = skill.weaponTypes.map(id => state.weaponTypes.find(weapon => weapon.id === id)?.name || id);
  $('resultWeapon').textContent = weaponNames.length
    ? `Required weapon: ${weaponNames.join(' or ')}`
    : 'No specific weapon requirement';
  $('resultLink').href = skill.poe2dbUrl;
  $('resultCard').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function search(event) {
  const query = event.target.value.trim().toLowerCase();
  if (!query) {
    $('searchResults').hidden = true;
    return;
  }

  const matches = state.skills
    .filter(skill => skill.name.toLowerCase().includes(query) && (state.includeSpecial || !skill.special))
    .slice(0, 12);

  $('searchResults').innerHTML = matches.length
    ? matches.map(skill => `<button class="search-result" data-id="${skill.id}" type="button"><span>${escapeHtml(skill.name)}</span><small>${skill.special ? 'special' : 'skill'}</small></button>`).join('')
    : '<div class="search-result">No skills found</div>';
  $('searchResults').hidden = false;

  $('searchResults').querySelectorAll('[data-id]').forEach(button => {
    button.addEventListener('click', () => {
      const skill = state.skills.find(item => item.id === button.dataset.id);
      selectSkill(skill);
      $('searchResults').hidden = true;
    });
  });
}

init().catch(error => {
  console.error(error);
  document.body.insertAdjacentHTML('afterbegin', `<div style="padding:12px;background:#7b2922;color:white">${escapeHtml(error.message)}. Open this site through a local server or GitHub Pages rather than as a file.</div>`);
});
