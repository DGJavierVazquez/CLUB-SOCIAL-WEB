const menuButton = document.querySelector('.menu-toggle');
const navigation = document.querySelector('.main-nav');

menuButton.addEventListener('click', () => {
  const isOpen = navigation.classList.toggle('open');
  menuButton.setAttribute('aria-expanded', String(isOpen));
  menuButton.setAttribute('aria-label', isOpen ? 'Cerrar menú' : 'Abrir menú');
  menuButton.textContent = isOpen ? '×' : '☰';
});

navigation.querySelectorAll('a').forEach((link) => {
  link.addEventListener('click', () => {
    navigation.classList.remove('open');
    menuButton.setAttribute('aria-expanded', 'false');
    menuButton.setAttribute('aria-label', 'Abrir menú');
    menuButton.textContent = '☰';
  });
});

document.querySelector('#year').textContent = new Date().getFullYear();


// Copiar alias de transferencia
document.querySelectorAll('[data-copy]').forEach((button) => {
  button.addEventListener('click', async () => {
    const value = button.getAttribute('data-copy');
    try {
      await navigator.clipboard.writeText(value);
      const previous = button.textContent;
      button.textContent = 'COPIADO';
      window.setTimeout(() => { button.textContent = previous; }, 1600);
    } catch (error) {
      button.textContent = value;
    }
  });
});


// Integración pública con la API de la temporada 2027
const CLUB_API = 'https://club-social-rugby-api-2027.dg-javier-vazquez.workers.dev/api/content';

const textValue = (obj, keys, fallback = '') => {
  for (const key of keys) {
    const value = obj && obj[key];
    if (value !== undefined && value !== null && String(value).trim() !== '') return value;
  }
  return fallback;
};

const asArray = value => Array.isArray(value) ? value : [];

function safeDate(value) {
  if (!value) return '';
  const raw = String(value);
  const d = new Date(raw.length === 10 ? `${raw}T12:00:00` : raw);
  return Number.isNaN(d.getTime()) ? raw : new Intl.DateTimeFormat('es-AR', {
    day: '2-digit', month: 'long', year: 'numeric'
  }).format(d);
}

function escapeHTML(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[char]));
}

function matchDateValue(match) {
  return textValue(match, ['date','match_date','fecha','fecha_partido'], '');
}

function isMatchPlayed(match) {
  const status = String(textValue(match, ['status','estado'], '')).toLowerCase();
  const social = textValue(match, ['social_score','home_score','resultado_social','resultadoSocial'], '');
  const rival = textValue(match, ['rival_score','opponent_score','away_score','resultado_rival','resultadoRival'], '');
  return social !== '' && rival !== '' || /disputado|finalizado|jugado/i.test(status);
}

function publicClubImage(value) {
  if (!value) return '';
  const raw = String(value).trim().replace(/\\/g, '/');
  if (/^https?:\/\//i.test(raw) || raw.startsWith('data:')) return raw;
  if (raw.startsWith('assets/')) return raw;
  const filename = raw.split(/[/?#]/).filter(Boolean).pop();
  return filename ? `assets/img/clubes/${encodeURIComponent(filename)}` : '';
}

function opponentShield(match, club) {
  return publicClubImage(textValue(match,
    ['rival_shield','opponent_shield','club_shield','shield','escudo_rival','logo_rival'],
    textValue(club, ['shield','shield_url','escudo','escudo_url','logo','image','image_url','foto'], '')
  ));
}

function clubLogoMarkup(src, alt) {
  const style = 'width:42px;height:42px;object-fit:contain;flex:0 0 42px;display:block;';
  return src
    ? `<img class="fixture-team-logo" src="${escapeHTML(src)}" alt="${escapeHTML(alt)}" loading="lazy" style="${style}">`
    : `<span class="fixture-team-logo-placeholder" aria-hidden="true" style="width:42px;height:42px;flex:0 0 42px;"></span>`;
}

function renderMatchLine(match, clubById, categoryById, archive = false) {
  const status = String(textValue(match, ['status','estado'], 'Programado'));
  const isFree = /^libre$/i.test(status);
  const opponentId = textValue(match, ['rival_id','club_id','opponent_id'], '');
  const club = clubById.get(String(opponentId)) || {};
  const opponent = isFree ? 'LIBRE' : textValue(match, ['rival','opponent','club_name','club'], textValue(club, ['name','nombre'], 'Rival'));
  const rivalLogo = isFree ? '' : opponentShield(match, club);
  const socialLogo = 'assets/img/escudo-club-social.png';
  const categoryId = textValue(match, ['category_id','categoria_id'], '');
  const category = textValue(match, ['category','categoria','division','team','equipo'], textValue(categoryById.get(String(categoryId)), ['name','nombre'], 'Rugby'));
  const division = textValue(match, ['division'], '');
  const time = textValue(match, ['time','hora','horario'], '');
  const condition = textValue(match, ['condition','home_away','condicion','local_visitante'], '');
  const competition = textValue(match, ['competition','tournament','torneo'], '');
  const venue = textValue(match, ['venue','field','cancha','lugar'], '');
  const socialScore = textValue(match, ['social_score','home_score','resultado_social','resultadoSocial'], '');
  const rivalScore = textValue(match, ['rival_score','opponent_score','away_score','resultado_rival','resultadoRival'], '');
  const played = isMatchPlayed(match);
  const photoRaw = textValue(match, ['featured_photo','photo','photo_url','image','image_url','foto','foto_url','imagen'], '');
  const photo = photoRaw && !/^https?:\/\//i.test(photoRaw) && !String(photoRaw).startsWith('assets/') ? `assets/img/partidos/${encodeURIComponent(String(photoRaw).split('/').pop())}` : photoRaw;
  const gallery = textValue(match, ['gallery_url','drive_url','photos_url','gallery','galeria','link_drive','drive_link'], '');
  const score = played && socialScore !== '' && rivalScore !== ''
    ? `${escapeHTML(socialScore)} – ${escapeHTML(rivalScore)}`
    : (isFree ? 'LIBRE' : (played ? 'RESULTADO PENDIENTE' : 'VS'));
  const label = [category, division].filter(Boolean).join(' · ');
  const meta = [time, condition, venue].filter(Boolean).join(' · ');
  const competitionHtml = competition ? `<small class="fixture-row-competition">${escapeHTML(competition)}</small>` : '';
  const row = `<div class="fixture-row-main" style="display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap;">
    <div class="fixture-row-team" style="display:flex;align-items:center;gap:10px;min-width:0;">${clubLogoMarkup(socialLogo, 'Club Social')}<div><strong>${escapeHTML(label)}</strong><span>CLUB SOCIAL</span></div></div>
    <div class="fixture-row-detail" style="text-align:center;flex:1;min-width:110px;">${meta ? `<small>${escapeHTML(meta)}</small>` : ''}${competitionHtml}</div>
    <div class="fixture-row-team fixture-row-opponent" style="display:flex;align-items:center;gap:10px;min-width:0;">${clubLogoMarkup(rivalLogo, opponent)}<div><strong>${escapeHTML(opponent)}</strong></div></div>
    <strong class="fixture-row-score">${score}</strong></div>`;
  if (archive && photo) {
    const result = `<div class="fixture-archive-result" style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 14px;flex-wrap:wrap;">
      <div style="display:flex;align-items:center;gap:10px;min-width:0;">${clubLogoMarkup(socialLogo, 'Club Social')}<strong>CLUB SOCIAL</strong></div>
      <b style="font-size:1.35em;white-space:nowrap;">${played && socialScore !== '' && rivalScore !== '' ? `${escapeHTML(socialScore)} – ${escapeHTML(rivalScore)}` : score}</b>
      <div style="display:flex;align-items:center;gap:10px;min-width:0;">${clubLogoMarkup(rivalLogo, opponent)}<strong>${escapeHTML(opponent)}</strong></div>
    </div>`;
    return `<article class="fixture-entry fixture-entry-photo fixture-entry-archive"><a class="fixture-entry-photo-link" href="${escapeHTML(gallery || photo)}" target="_blank" rel="noopener"><img src="${escapeHTML(photo)}" alt="Fotografía de ${escapeHTML(category)} frente a ${escapeHTML(opponent)}" loading="lazy"></a>${result}${gallery ? `<a class="fixture-entry-gallery" href="${escapeHTML(gallery)}" target="_blank" rel="noopener">VER GALERÍA COMPLETA ↗</a>` : ''}</article>`;
  }
  if (photo) {
    return `<article class="fixture-entry fixture-entry-photo"><a class="fixture-entry-photo-link" href="${escapeHTML(gallery || photo)}" target="_blank" rel="noopener"><img src="${escapeHTML(photo)}" alt="Fotografía de ${escapeHTML(category)} frente a ${escapeHTML(opponent)}" loading="lazy"></a>${row}${gallery ? `<a class="fixture-entry-gallery" href="${escapeHTML(gallery)}" target="_blank" rel="noopener">VER GALERÍA COMPLETA ↗</a>` : ''}</article>`;
  }
  if (archive) {
    return `<article class="fixture-entry fixture-entry-compact" style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
      <div style="display:flex;align-items:center;gap:9px;">${clubLogoMarkup(socialLogo, 'Club Social')}<strong>CLUB SOCIAL</strong></div>
      <div class="fixture-compact-meta">${escapeHTML(label)}${meta ? ` · ${escapeHTML(meta)}` : ''}</div>
      <strong class="fixture-compact-score">${score}</strong>
      <div style="display:flex;align-items:center;gap:9px;">${clubLogoMarkup(rivalLogo, opponent)}<strong>${escapeHTML(opponent)}</strong></div>
      ${gallery ? `<a class="fixture-entry-gallery" href="${escapeHTML(gallery)}" target="_blank" rel="noopener">GALERÍA ↗</a>` : ''}
    </article>`;
  }
  return `<article class="fixture-entry">${row}${gallery ? `<a class="fixture-entry-gallery" href="${escapeHTML(gallery)}" target="_blank" rel="noopener">GALERÍA ↗</a>` : ''}</article>`;
}

function groupMatchesByJornada(matches) {
  const groups = new Map();
  for (const match of matches) {
    const key = String(textValue(match, ['jornada_id'], `${matchDateValue(match)}|${textValue(match,['jornada','name'],'Jornada')}`));
    if (!groups.has(key)) groups.set(key, { id:key, name:textValue(match,['jornada','jornada_name','event_name'],'Jornada deportiva'), date:matchDateValue(match), matches:[] });
    groups.get(key).matches.push(match);
  }
  return [...groups.values()].sort((a,b) => {
    const da = new Date(`${a.date || ''}T12:00:00`).getTime();
    const db = new Date(`${b.date || ''}T12:00:00`).getTime();
    return (Number.isNaN(da)?0:da) - (Number.isNaN(db)?0:db);
  });
}

function renderJornadaGroup(group, clubById, categoryById, archive = false) {
  const matches = [...group.matches].sort((a,b) => String(textValue(a,['time','hora'],'99:99')).localeCompare(String(textValue(b,['time','hora'],'99:99'))));
  const blocks = new Map();
  for (const match of matches) {
    const key = textValue(match, ['group_name','block_name','bloque'], textValue(match,['category','division'],'Otros'));
    if (!blocks.has(key)) blocks.set(key, []);
    blocks.get(key).push(match);
  }
  const blockHtml = [...blocks.entries()].map(([name, items]) => {
    const competition = [...new Set(items.map(x => textValue(x,['competition','tournament','torneo'],'')).filter(Boolean))].join(' · ');
    return `<section class="fixture-block"><div class="fixture-block-heading"><strong>${escapeHTML(name)}</strong>${competition ? `<span>${escapeHTML(competition)}</span>` : ''}</div>${items.map(m => renderMatchLine(m,clubById,categoryById,archive)).join('')}</section>`;
  }).join('');
  return `<article class="fixture-day"><header class="fixture-day-heading"><strong>${escapeHTML(group.name)}</strong><span>${escapeHTML(safeDate(group.date))}</span></header>${blockHtml}</article>`;
}

function renderFixtures(content) {
  const panel = document.querySelector('.fixtures-panel');
  if (!panel) return;
  const matches = asArray(content.matches || content.partidos);
  const clubs = asArray(content.clubs || content.clubes);
  const clubById = new Map(clubs.map(c => [String(textValue(c, ['id','club_id'])), c]));
  const categoryById = new Map(asArray(content.categories || content.categorias).map(c => [String(textValue(c, ['id','category_id'])), c]));
  const ordered = [...matches].sort((a,b) => {
    const da = new Date(`${matchDateValue(a)}T${textValue(a,['time','hora'],'00:00') || '00:00'}`).getTime();
    const db = new Date(`${matchDateValue(b)}T${textValue(b,['time','hora'],'00:00') || '00:00'}`).getTime();
    return (Number.isNaN(da)?0:da) - (Number.isNaN(db)?0:db);
  });
  const active = ordered.filter(m => !/cancelado|suspendido/i.test(String(textValue(m,['status','estado'],''))));
  const played = ordered.filter(isMatchPlayed);
  const upcoming = active.filter(m => !isMatchPlayed(m));
  const upcomingGroups = groupMatchesByJornada(upcoming);
  const nextGroup = upcomingGroups[0];
  const nextHtml = nextGroup
    ? renderJornadaGroup(nextGroup,clubById,categoryById)
    : `<div class="fixtures-empty fixtures-empty-compact"><h3>SIN FECHAS PROGRAMADAS</h3></div>`;
  const archiveGroups = groupMatchesByJornada(played).reverse();
  const archiveHtml = archiveGroups.length
    ? archiveGroups.map(g => renderJornadaGroup(g,clubById,categoryById,true)).join('')
    : `<div class="fixtures-empty fixtures-empty-compact"><h3>ARCHIVO EN PREPARACIÓN</h3></div>`;
  panel.innerHTML = `
    <div class="fixtures-top"><div><span class="live-dot"></span> AGENDA DEL CLUB</div><span>TEMPORADA 2027</span></div>
    <div class="fixtures-columns">
      <section class="fixtures-next"><div class="fixtures-column-heading"><span>01 / PRÓXIMO COMPROMISO</span><h3>PRÓXIMA FECHA</h3></div>${nextHtml}</section>
      <section class="fixtures-archive"><div class="fixtures-column-heading"><span>02 / MEMORIA DEPORTIVA</span><h3>ARCHIVO DE ENCUENTROS</h3></div><div class="fixtures-archive-list">${archiveHtml}</div></section>
    </div>`;
}

function renderCategoryModal(categoryName, content) {
  const modal = document.getElementById('categoryModal');
  if (!modal) return;
  const categories = asArray(content.categories || content.categorias);
  const normalized = categoryName.toLowerCase();
  const category = categories.find(c => {
    const name = String(textValue(c, ['name','nombre','title','titulo'], '')).toLowerCase();
    return name === normalized || name.includes(normalized) || normalized.includes(name);
  }) || categories.find(c => {
    const name = String(textValue(c, ['name','nombre','title','titulo'], '')).toLowerCase();
    return normalized === 'rugby femenino' && name.includes('femenino');
  });
  const title = document.getElementById('categoryModalTitle');
  const body = document.getElementById('categoryModalBody');
  const photo = document.getElementById('categoryModalPhoto');
  title.textContent = textValue(category, ['name','nombre','title','titulo'], categoryName);
  const image = textValue(category, ['image','photo','foto','image_url','foto_url'], '');
  photo.innerHTML = image ? `<img src="${String(image).replace(/"/g,'&quot;')}" alt="">` : '';
  const divisions = asArray(category && (category.divisions || category.divisiones || category.teams || category.equipos));
  const days = textValue(category, ['training_days','days','dias','dias_entrenamiento','horarios'], '');
  const coach = textValue(category, ['coach','trainer','entrenador','responsable','referente'], '');
  const description = textValue(category, ['description','descripcion','information','informacion'], '');
  const divisionHtml = divisions.map(d => {
    if (typeof d === 'string') return `<li>${d}</li>`;
    return `<li><strong>${textValue(d,['name','nombre','division'], 'División')}</strong>${textValue(d,['coach','entrenador','referente'], '') ? ' · '+textValue(d,['coach','entrenador','referente']) : ''}${textValue(d,['days','dias','horarios'], '') ? '<br>'+textValue(d,['days','dias','horarios']) : ''}</li>`;
  }).join('');
  body.innerHTML = `${days ? `<p><strong>Días y horarios:</strong> ${days}</p>` : ''}${coach ? `<p><strong>Referente:</strong> ${coach}</p>` : ''}${description ? `<p>${description}</p>` : ''}${divisionHtml ? `<h3>Divisiones</h3><ul>${divisionHtml}</ul>` : ''}${!days && !coach && !description && !divisionHtml ? '<p>La información de entrenamientos y referentes se publicará cuando esté cargada desde el panel de administración.</p>' : ''}`;
  modal.classList.add('is-open');
  modal.setAttribute('aria-hidden','false');
  document.body.classList.add('modal-open');
}

document.querySelectorAll('[data-category]').forEach(card => {
  const open = () => renderCategoryModal(card.dataset.category, window.clubContent || {});
  card.addEventListener('click', open);
  card.addEventListener('keydown', event => {
    if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); open(); }
  });
});
document.querySelectorAll('[data-close-category]').forEach(el => el.addEventListener('click', () => {
  const modal = document.getElementById('categoryModal');
  modal.classList.remove('is-open');
  modal.setAttribute('aria-hidden','true');
  document.body.classList.remove('modal-open');
}));
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') document.querySelector('[data-close-category]')?.click();
});

fetch(CLUB_API, { headers: { 'Accept': 'application/json' } })
  .then(response => {
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return response.json();
  })
  .then(data => {
    window.clubContent = data.content || {};
    renderFixtures(window.clubContent);
  })
  .catch(error => {
    console.warn('No se pudo actualizar la agenda desde la API:', error);
  });
