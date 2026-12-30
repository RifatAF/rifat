// Связка упражнений отчета и домашнего задания (data/exercises.json) с 3D-движениями (js/moves): ролик, картинка и просмотр в 3D.
// id без стороны → [движение, на какую сторону оно нарисовано]. Другая сторона показывается зеркально, отдельные файлы не нужны.
// Полноту держит tests/exmove.test.mjs: новое упражнение без движения и ролика не пройдет.
export const MOVE = {
  ex_thoracic_open_book: ['open_book', 'right'], ex_neck_rotation: ['neck_rotation', 'left'], ex_side_stretch: ['side_bend', 'left'], ex_glute_bridge: ['heel_bridge', 'left'], ex_side_plank_knees: ['side_plank', 'left'],
  ex_clamshell: ['clamshell', 'right'], ex_ankle_mob: ['knee_wall', 'left'], ex_ql_stretch: ['ql_cross', 'left'], ex_hip_flexor_stretch: ['hip_flexor_stretch', 'left'], ex_upper_trap_stretch: ['upper_trap_stretch', 'left'],
  ex_scalene_stretch: ['scalene', 'left'], ex_chin_tuck: ['chin_nod_wall'], ex_doorway_pec_stretch: ['doorway_pec'], ex_y_raise: ['y_prone'], ex_hamstring_stretch: ['ham_strap', 'left'], ex_cat_cow: ['cat_cow'], ex_dead_bug: ['dead_bug'],
  ex_side_lying_abduction: ['side_abduction', 'right'], ex_wall_slide: ['wall_slide'], ex_lat_activation: ['lat_pull'], ex_thoracic_extension: ['thoracic_ext'], ex_posterior_tilt: ['pelvic_tilt'], ex_glute_set: ['glute_set'],
  ex_glute_prone_lift: ['prone_hip_lift', 'left'], ex_glute_med_wall: ['gmed_wall', 'left'], ex_deep_neck_nod: ['neck_nod_lying'], ex_triceps_wall_push: ['wall_push'], ex_calf_raise: ['calf_one', 'left'], ex_piriformis_stretch: ['piriformis', 'left'],
  ex_soleus_stretch: ['soleus', 'left'], ex_supraspinatus_scaption: ['scaption', 'left'], ex_deep_squat_hold: ['squat_heels'], ex_lunge_tilt: ['hip_flexor_stretch'], ex_band_glute_bridge: ['band_bridge'], ex_tva_breath: ['tva_breath'],
  ex_plank_neutral: ['plank'], ex_standing_knee_raise: ['knee_raise'], ex_band_row_one: ['band_row_one', 'left'], ex_pec_ball_mfr: ['ball_pec'], ex_face_pull: ['face_pull'], ex_band_row_low: ['band_row_low'], ex_sleeper_stretch: ['sleeper'],
  ex_lat_roll_mfr: ['lat_roll'], ex_band_ext_rot: ['band_ext_rot'], ex_wall_er_iso: ['wall_er_iso'], ex_calf_wall_stretch: ['calf_wall_stretch'], ex_it_roll_mfr: ['it_roll'], ex_quad_set: ['quad_set'], ex_adductor_squeeze: ['adductor_squeeze'],
  ex_shin_roll_mfr: ['shin_roll'], ex_short_foot: ['short_foot'], ex_calf_raise_axis: ['calf_both'], ex_9090_hip_lift: ['hip_9090'], ex_lateral_breath: ['lateral_breath', 'right'], ex_plantar_mfr: ['plantar_ball', 'left'], ex_knee_to_wall: ['knee_wall', 'left'],
  ex_rdl_knee_drive: ['rdl_knee', 'left'] };
// движения программы сняты раньше под своими именами, остальные лежат как video/m_<движение>
const OWN = { clamshell: 1, hip_flexor_stretch: 1, upper_trap_stretch: 1, chin_nod_wall: 1, y_prone: 1, dead_bug: 1, squat_heels: 1, ball_pec: 1, calf_wall_stretch: 1, heel_bridge: 'heel_bridge_left' };
/** { move, mirror, video, poster } или null. */
export function exMove(id) {
  const m = /^(.*?)(?:_(left|right))?$/.exec(String(id || '')), r = MOVE[m[1]]; if (!r) return null; const [move, side] = r, o = OWN[move], f = o ? (o === 1 ? move : o) : 'm_' + move;
  return { move, mirror: !!(side && m[2] && m[2] !== side), video: `video/${f}.mp4`, poster: `video/${f}.jpg` };
}
const FLIP = 'transform:scaleX(-1);', esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
/** Картинка движения. style: размеры и отступы. */
export const exThumb = (id, style = 'width:72px;height:54px') => { const m = exMove(id); return m ? `<span style="display:inline-block;flex:none;overflow:hidden;border-radius:10px;background:#4273c0;${style}"><img src="${m.poster}" alt="" loading="lazy" style="width:100%;height:100%;object-fit:cover;display:block;${m.mirror ? FLIP : ''}"></span>` : ''; };
/** Та же картинка кнопкой: по нажатию 3D (wireEx3d). */
export const exThumbBtn = (e, style) => `<button type="button" data-ex3d="${esc(e.id)}" aria-label="${esc(e.title.split(' (')[0])}: посмотреть в 3D" style="border:0;padding:0;background:none;cursor:pointer;flex:none;line-height:0">${exThumb(e.id, style)}</button>`;
/** Ролик в занятии: идет по кругу без звука, рядом кнопка 3D. */
export const exVideo = e => { const m = exMove(e.id); return m ? `<div style="position:relative;border-radius:var(--r-lg,18px);overflow:hidden;background:#4273c0;aspect-ratio:4/3;max-height:42vh;margin-top:14px"><video src="${m.video}" poster="${m.poster}" autoplay muted loop playsinline aria-label="${esc(e.title.split(' (')[0])}: как двигаться" style="width:100%;height:100%;object-fit:contain;display:block;${m.mirror ? FLIP : ''}"></video>
  <button type="button" data-ex3d="${esc(e.id)}" style="position:absolute;right:10px;bottom:10px;min-height:44px;padding:0 16px;border:0;border-radius:999px;background:rgba(11,27,59,.82);color:#fff;font:600 15px/1 inherit;font-family:inherit;cursor:pointer">В 3D</button></div>` : ''; };
/** Карточка для окна 3D из записи упражнения. */
export const exCard = e => { const m = exMove(e.id); return { title: e.title.split(' (')[0], dose: e.dose || '', steps: (e.steps || []).slice(0, 3), feel: e.feel || '', watch: e.mistakes || e.avoid || '', stop: 'боль усиливается, немеет рука или нога, кружится голова.', type: /_mfr$|_mfr_/.test(e.id) ? 'massage' : e.category === 'растяжка' ? 'stretch' : 'strength', move: m.move, mirror: m.mirror }; };
export const openEx3d = (e, onClose) => import('./move3d.js').then(m => m.openMove3d(e.id, exCard(e), onClose));
/** Нажатия по картинкам и кнопкам «В 3D» внутри host. find: id → запись; before/after: пауза занятия. */
export function wireEx3d(host, find, { before, after, fail } = {}) {
  host.querySelectorAll('[data-ex3d]').forEach(b => { b.onclick = ev => { ev.preventDefault(); ev.stopPropagation(); const e = find(b.dataset.ex3d); if (!e) return; if (before) before(); openEx3d(e, after).catch(() => { if (after) after(); if (fail) fail('3D не открылось: проверьте интернет'); }); }; });
}
/** Картинка для отчета на холсте: обрезка под рамку, зеркало для другой стороны. */
export function drawEx(g, img, mirror, x, y, w, h, r = 14) { const k = Math.max(w / img.width, h / img.height), sw = w / k, sh = h / k; g.save(); g.beginPath(); g.roundRect(x, y, w, h, r); g.clip(); if (mirror) { g.translate(2 * x + w, 0); g.scale(-1, 1); } g.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, x, y, w, h); g.restore(); }
