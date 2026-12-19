import { painter, ink, muted, lime, amber, black } from './painter.js';
import { createDish, createIsland } from './serving.js';
import { createGreens } from './greens.js';
import { createPlateRings } from './plate-rings.js';
import { createVoiceOrb } from './voice-orb.js';
import {
  canShowNutrition,
  dayCalorieLabel,
  drawNutrition,
  mealCalorieLabel,
  nutritionFrame,
} from './nutrition-display.js';
import { createProps } from './props.js';
import { healthCopy, profileSummary } from './health.js';
import { canUndo, estimate, getRecipe, localDay, plannedMeal } from './model.js';
import { pendingEdits, servingLabel, servingsText, titleCase, visibleMeals } from './session.js';

// Lay out objects in metres in the kitchen. The design grid describes angles
// at the starting pose only. No object follows the viewer after entry.
const projection = 360 / Math.tan((27 * Math.PI) / 180);
const count = (n) => Number(n.toFixed(2)).toLocaleString('en-US');
const surfaceColor = '#142e26fa';
const rim = '#fcfff84d';

function lineBreak(ctx, label, max) {
  if (ctx.measureText(label).width <= max) return [label];
  const words = label.split(' ');
  let split = 1,
    shortest = Infinity;
  for (let i = 1; i < words.length; i++) {
    const longest = Math.max(
      ctx.measureText(words.slice(0, i).join(' ')).width,
      ctx.measureText(words.slice(i).join(' ')).width,
    );
    if (longest < shortest) {
      split = i;
      shortest = longest;
    }
  }
  return [words.slice(0, split).join(' '), words.slice(split).join(' ')];
}

export function mountSpace(T, scene) {
  const root = new T.Group();
  root.name = 'kitchen-stations';
  scene.object3D.add(root);
  const island = createIsland(T);
  const orb = createVoiceOrb(T);
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  root.add(orb.object);
  const rest = createPlateRings(T);
  const postShape = new T.CylinderGeometry(0.009, 0.011, 1, 16);
  const brass = new T.MeshLambertMaterial({ color: '#dfa751' });
  const holders = [0, 1].map(() => {
    const post = new T.Mesh(postShape, brass);
    post.name = 'receipt-post';
    root.add(post);
    return post;
  });
  root.add(rest.object);
  const shade = new T.Mesh(
    new T.PlaneGeometry(9, 6),
    new T.MeshBasicMaterial({
      color: 0x10201e,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    }),
  );
  shade.position.z = -1.85;
  shade.renderOrder = 1;
  root.add(shade);
  const props = createProps(T);
  const greens = createGreens(T);
  greens.name = 'greens';
  root.add(island, greens, ...Object.values(props));
  const preview = new T.Group();
  preview.name = 'serving-preview';
  root.add(preview);
  const settings = [-1, 1].map((side) => {
    const stand = new T.Group();
    stand.name = side === -1 ? 'left-setting' : 'right-setting';
    const dish = createDish(T);
    const rim = createPlateRings(T);
    stand.add(dish.object, rim.object);
    root.add(stand);
    return { stand, dish, rim };
  });
  const sheets = new Map();
  const geometry = new T.PlaneGeometry(1, 1);
  // Individual small textures stay on their own objects. Repaint only the
  // changed labels when one of the controllers moves to another target.
  function sheet(key, w, h, parent, stamp, draw) {
    let entry = sheets.get(key);
    if (!entry) {
      const canvas = document.createElement('canvas');
      const map = new T.CanvasTexture(canvas);
      map.colorSpace = T.SRGBColorSpace;
      map.anisotropy = 4;
      const mesh = new T.Mesh(
        geometry,
        new T.MeshBasicMaterial({
          transparent: true,
          depthWrite: false,
          toneMapped: false,
          map,
        }),
      );
      mesh.name = key;
      mesh.renderOrder = 6;
      entry = { ctx: canvas.getContext('2d'), mesh, map };
      sheets.set(key, entry);
    }
    const { mesh, ctx, map } = entry;
    if (mesh.parent !== parent) parent.add(mesh);
    mesh.visible = true;
    if (entry.stamp !== stamp || ctx.canvas.width !== w * 2 || ctx.canvas.height !== h * 2) {
      // WebGL texture dimensions are immutable after the first upload.
      // A recipe tag is taller than its comparison version.
      if (ctx.canvas.width !== w * 2 || ctx.canvas.height !== h * 2) {
        map.dispose();
        ctx.canvas.width = w * 2;
        ctx.canvas.height = h * 2;
      } else {
        ctx.resetTransform();
        ctx.clearRect(0, 0, w * 2, h * 2);
      }
      ctx.scale(2, 2);
      draw(painter(ctx, null, false), ctx);
      map.needsUpdate = true;
      entry.stamp = stamp;
    }
    return mesh;
  }
  const depth = 1.38;
  // Desktop looks down slightly at the worktop. In XR the wearer chooses
  // their own viewing angle and the worktop stays level in the room.
  let previousState;
  let version = 0;

  let importStage = null;
  render.tick = (time) => {
    orb.tick(time);
    if (importStage != null) props.phone.userData.progress(importStage, motion.matches);
  };
  return render;

  function render(ui, focus, voice, panelHeight, ratio, immersive, redraw = false) {
    const { screen, data, draft } = ui;
    const tabletop = immersive ? -0.54 : -0.275;
    const incline = immersive ? 0 : 0.21;
    const landscape = immersive || ratio >= 1.3;
    const compare = screen === 'dishes' && ui.options.length > 0;
    const entries = screen === 'today' ? visibleMeals(data) : [];
    const savedPlan = screen === 'scan' && !ui.kitchenLanding ? plannedMeal(data) : null;
    const currentMeal = savedPlan ?? entries[ui.mealPage];
    const editing = screen === 'review' || screen === 'eating';
    const cooking = compare || editing || screen === 'recipe';
    const voiceChoice = ['ready', 'permission'].includes(voice.phase);
    const spatial =
      voiceChoice ||
      (voice.active && screen !== 'micros' && screen !== 'reset') ||
      (landscape &&
        (cooking ||
          screen === 'today' ||
          !!currentMeal ||
          ['sync', 'health', 'scan', 'ingredients', 'correct', 'demo-options', 'reset'].includes(
            screen,
          )));
    const targets = [],
      copy = [];
    let heading = '',
      voiceTarget;
    const guided = voice.active;
    const syncing = screen === 'sync';
    const welcome = screen === 'scan' && data.healthConnected && !!ui.note && !savedPlan;
    importStage = syncing ? ui.syncStage : null;
    props.phone.userData.progress(importStage, motion.matches);
    orb.object.visible = !voiceChoice && (guided || !syncing);
    const detail = voice.step.startsWith('compare-') && guided ? voice.step.slice(8) : voice.detail;
    const onPlateMicros = compare && detail === 'micros';
    const expanded = !onPlateMicros && !['none', 'help', 'recipe'].includes(detail);
    // Keep a complete spatial scene in voice mode on a narrow window too.
    // The projected control positions are transformed along with the group.
    const fit = spatial && !landscape ? Math.min(1, ratio / 1.23) : 1;
    root.scale.setScalar(fit);
    root.position.set(0, fit < 1 ? 1.6 : panelHeight + 0.05, -depth * (1 - fit));
    const state = JSON.stringify([
      screen,
      ui.note,
      ui.syncStage,
      ui.demoSource,
      ui.resetSource,
      ui.kitchenLanding,
      ui.foods,
      ui.checked,
      ui.editing,
      ui.removed,
      ui.options,
      ui.recipe,
      draft,
      data.goal,
      data.healthConnected,
      ui.mealPage,
      currentMeal,
      ui.warning,
      detail,
      voice.phase,
      voice.showCaptions,
      voice.step,
      voice.question,
      voice.hint,
      voice.error,
      voice.message,
      voice.supported,
      spatial,
    ]);
    if (redraw || state !== previousState) {
      previousState = state;
      version++;
    }
    for (const entry of sheets.values()) entry.mesh.visible = false;
    for (const { stand, rim } of settings) stand.visible = rim.object.visible = false;
    rest.object.visible = false;
    for (const post of holders) post.visible = false;
    greens.visible = false;
    island.visible = false;
    const compact = !immersive && ratio < 1.3;
    const pose = (x, y, w, h, d) => ({
      x: (x * d) / projection,
      y: ((360 - y) * d) / projection,
      z: -d,
      w: (w * d) / projection,
      h: (h * d) / projection,
    });
    function label(key, x, y, w, h, d, draw, action, parent = root) {
      if (immersive && spatial) y += 132;
      const over = !!action && action === focus;
      const txt = sheet(key, w, h, parent, version + '-' + over, (p, ctx) => draw(p, over, ctx));
      const pos = pose(x, y, w, h, d);
      txt.position.set(pos.x, pos.y, pos.z);
      if (parent !== root) txt.position.sub(parent.position);
      txt.scale.set(pos.w, pos.h, 1);
      return pos;
    }
    function button(
      action,
      name,
      x,
      y,
      w,
      style = 'ghost',
      glyph,
      active = false,
      d = 1.38,
      h = 60,
    ) {
      const highlight = style === 'primary' || active;
      const body = label(
        'button-' + action,
        x,
        y,
        w,
        h,
        d,
        ({ box, icon, text }, over) => {
          const color = highlight ? black : ink;
          box(
            2,
            2,
            w - 4,
            h - 4,
            (h - 4) / 2,
            highlight ? (over ? '#ddffb2' : lime) : over ? '#3b5f50' : surfaceColor,
            over ? ink : rim,
            over ? 3 : 1.4,
          );
          const offset = glyph ? 16 : 0;
          if (glyph) icon(glyph, 31, h / 2, 23, color);
          text(name, w / 2 + offset, h / 2 + 0.5, 20, 720, color, 'center', w - 24 - offset * 2);
        },
        action,
      );
      targets.push({ action, label: name, pose: body, selected: active });
      copy.push(name);
    }

    function caption(textValue, x, y, width, key, d = depth, accent = ink) {
      label(key, x, y, width, 58, d, ({ box, text }) => {
        box(1, 1, width - 2, 56, 28, surfaceColor, rim, 1.3);
        text(textValue, width / 2, 30, 21, 690, accent, 'center', width - 28);
      });
      copy.push(textValue);
    }
    // The speech state and subtitles are independent of the microphone's
    // target. A soft outline keeps them readable against a light cupboard.
    function lettering(key, words, x, y, width, size, d = depth, color = ink, weight = 700) {
      const h = Math.ceil(size * 2.8 + 20);
      label(key, x, y, width, h, d, ({ text }, _, ctx) => {
        ctx.font = weight + ' ' + size + 'px "DM Sans Variable",sans-serif';
        const lines = lineBreak(ctx, words, width - 24);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineJoin = 'round';
        ctx.lineWidth = 2.3;
        ctx.strokeStyle = '#10231ebb';
        ctx.shadowColor = '#08130d';
        ctx.shadowBlur = 8;
        ctx.shadowOffsetY = 3;
        lines.forEach((s, j) => {
          const cy = h / 2 + (j - (lines.length - 1) / 2) * (size + 4);
          ctx.strokeText(s, width / 2, cy, width - 24);
          text(s, width / 2, cy, size, weight, color, 'center', width - 24);
        });
      });
    }
    function question(title, context = '') {
      heading = title;
      if (!orb.object.visible) {
        if (spatial) lettering('subtitle', title, 0, 194, 740, 25);
        copy.push(title);
        return;
      }
      const warning = ui.warning || (!guided && voice.message);
      const note = warning || (voice.phase === 'loading' ? voice.message : guided ? '' : context);
      const reading = guided ? voice.question : title;
      const d = 1.36;
      const reduced = compact && !spatial;
      const center = reduced && ratio < 1 ? 107 : spatial ? 87 : 54;
      const scale = reduced ? Math.min(1, (ratio * 720) / 830) : 1;
      const p = pose(0, center, 100 * scale, 126 * scale, d);
      if (immersive && spatial) p.y -= (132 * d) / projection;
      const over = focus === 'voice';
      orb.object.position.set(p.x, p.y, p.z);
      orb.object.rotation.x = Math.atan2(p.y, d);
      orb.object.scale.setScalar((66 * scale * d) / projection);
      orb.update(voice.phase, over, motion.matches);
      const state = guided
        ? {
            loading: 'Preparing',
            speaking: 'Speaking',
            listening: 'Listening',
            syncing: 'Connecting',
          }[voice.phase] || 'Voice on'
        : voice.phase === 'idle'
          ? 'Start voice'
          : 'Retry voice';
      // Aim is deliberately wider than the sphere. The action never changes
      // its position between speaking and listening, even during a lookup.
      voiceTarget = {
        action: 'voice',
        label: guided ? 'Stop voice' : voice.phase === 'idle' ? 'Start voice' : 'Retry voice',
        pose: p,
      };
      const showTables = detail === 'nutrition' || (detail === 'micros' && !onPlateMicros);
      const crowded = showTables && (cooking || screen === 'today' || savedPlan);
      const stateLine = guided && !expanded ? state + '  ·  Stop' : state;
      lettering(
        'orb-state',
        stateLine,
        0,
        center + 51 * scale,
        Math.max(108, 192 * scale),
        Math.max(13, Math.round(18 * scale)),
        d,
        over ? lime : ink,
      );
      const captions =
        (voice.showCaptions || !!voice.error || detail === 'help') && !(voice.error && expanded);
      const caption = guided ? (captions ? reading : '') : spatial && !expanded ? title : '';
      const bottom =
        guided && !voice.error && detail !== 'help' && (crowded || detail === 'recipe' || expanded);
      const auxiliary =
        !guided && (editing || screen === 'recipe' || screen === 'today' || savedPlan);
      const fridgeEdit = !guided && spatial && ['ingredients', 'correct'].includes(screen);
      if (fridgeEdit) {
        lettering('subtitle', title, 234, 80, 360, 22);
        lettering('aside', note, 234, 128, 356, 17, 1.35, warning ? amber : ink, 600);
      }
      if (caption && !auxiliary && !fridgeEdit) {
        const cy = bottom ? 660 : guided ? 203 : 194;
        lettering(
          'subtitle',
          caption,
          0,
          cy,
          740,
          caption.length > 80 ? 20 : 25,
          bottom ? 0.86 : 1.37,
        );
      }
      if (guided && voice.phase === 'listening') {
        lettering(
          'examples',
          'Say · ' + voice.hint,
          0,
          bottom ? 701 : 245,
          760,
          17,
          bottom ? 0.86 : 1.37,
          lime,
          650,
        );
        copy.push(voice.hint);
      }
      if (
        note &&
        !fridgeEdit &&
        (warning || voice.phase === 'loading' || (!auxiliary && !crowded && spatial && !expanded))
      )
        lettering(
          'aside',
          note,
          0,
          (warning || voice.phase === 'loading') && crowded
            ? 582
            : warning || voice.phase === 'loading'
              ? 248
              : 228,
          680,
          18,
          crowded ? 0.9 : 1.35,
          warning ? amber : ink,
          600,
        );
      copy.push(reading, note, state);
    }

    function showDetails(x, y, w, d = 1.36, h = 61) {
      const active = detail === 'nutrition';
      button(
        'details',
        active ? 'Hide details' : 'Details',
        x,
        y,
        w,
        'ghost',
        'bars',
        active,
        d,
        h,
      );
    }

    function nutrition(key, x, y, title, { frame = nutritionFrame(ui, detail), subtitle } = {}) {
      const d = 1.59;
      if (island.visible) {
        const edge = pose(x, y + (immersive ? 132 : 0), 0, 0, d);
        const post = holders[x > 0 ? 1 : 0];
        post.visible = true;
        const foot = tabletop - 0.01;
        const top = edge.y + 0.045;
        post.scale.y = top - foot;
        post.position.set(edge.x, (top + foot) / 2, -d - 0.018);
      }
      drawNutrition({ label, copy, key, x, y, d, title, frame, subtitle });
    }
    function board() {
      island.visible = true;
      island.position.set(0, tabletop - 0.005, -depth);
      island.rotation.x = incline;
      island.scale.y = Math.max(0.55, root.position.y / fit + tabletop);
    }
    function objectTarget(x) {
      const half = 0.213;
      return {
        x,
        y: tabletop + Math.cos(incline) * half,
        z: -depth + Math.sin(incline) * half,
        w: 0.674,
        h: 2 * half,
        depth: 0.674,
        pitch: incline,
      };
    }
    function onPlate(prop, base, lift) {
      prop.position.copy(base.position);
      prop.position.y += lift * Math.cos(incline);
      prop.position.z += lift * Math.sin(incline);
      prop.rotation.x = incline;
    }
    function sparePlate(x) {
      rest.object.position.set(x, tabletop, -depth);
      rest.object.rotation.set(incline, -Math.atan2(x, depth), 0);
    }
    function setStand(i) {
      const setting = settings[i];
      const { stand, rim } = setting;
      const x = (i ? 1 : -1) * 0.39;
      stand.visible = true;
      stand.position.set(x, tabletop, -depth);
      stand.rotation.x = incline;
      rim.object.rotation.y = -Math.atan2(x, depth);
      return setting;
    }

    function plate(i, meal, name, reason, selectable) {
      const setting = setStand(i);
      const { stand, dish, rim } = setting;
      const x = stand.position.x;
      dish.object.visible = true;
      stand.userData = { recipeId: meal.recipeId, servings: meal.servings, green: meal.green };
      dish.object.scale.setScalar(1.54);
      dish.object.rotation.set(0, meal.recipeId.endsWith('-rice') ? (i ? -0.51 : 2.03) : 0, 0);
      const key = [meal.recipeId, meal.servings, meal.green].join('-');
      if (setting.key !== key) {
        dish.update(meal);
        setting.key = key;
      }
      const action = selectable ? 'open-' + meal.recipeId : undefined;
      const history = screen === 'today' || !!savedPlan;
      const requested = nutritionFrame(ui, history ? 'none' : detail, meal);
      const table = requested.kind === 'numbers' && !onPlateMicros;
      const frame = table ? nutritionFrame(ui, 'none', meal) : requested;
      const serving = servingsText(meal.servings) + '  ·  ' + titleCase(meal.green);
      const checking = editing && guided && (screen === 'eating' || voice.step !== 'start');
      const title = history ? name : checking ? serving : name;
      rim.update({
        title,
        sub:
          history && Number.isFinite(meal.nutrients?.kcal)
            ? reason + ' · ' + count(meal.nutrients.kcal) + ' kcal'
            : reason,
        calories: history ? undefined : mealCalorieLabel(meal, selectable),
        rows: history ? [] : frame.rows,
        micros: frame.highlights,
        selected: history && meal.status === 'eaten',
        servings: meal.servings,
        over: !!action && action === focus,
      });
      dish.object.position.y = rim.top;
      copy.push(name);
      if (!history) copy.push(mealCalorieLabel(meal, selectable));
      if (history) {
        copy.push(reason);
        if (Number.isFinite(meal.nutrients?.kcal)) copy.push(count(meal.nutrients.kcal) + ' kcal');
      } else if (selectable) {
        // The optional calorie breakdown already describes the macros.
        copy.push(...(table ? frame.copy.slice(frame.rows.length) : frame.copy));
      } else copy.push('Share of daily targets', ...frame.copy);
      if (table) {
        nutrition('requested-' + i, (i ? 1 : -1) * 242, selectable ? 254 : 275, name, {
          subtitle: selectable ? 'Per serving · Demo estimates' : serving,
          frame: requested,
        });
      }
      if (selectable)
        targets.push({
          action,
          label: (i === 0 ? 'Left, ' : 'Right, ') + name + '. ' + reason + '. Open recipe',
          pose: objectTarget(x),
        });
    }
    function footer(action, name, alt = 'back', back = 'Back') {
      if (cooking) {
        button(alt, back, -326, 646, 180, 'ghost', 'back', false, 0.91, 80);
        showDetails(-131, 646, 182, 0.91, 80);
        button('micros', 'Micros', 49, 646, 153, 'ghost', 'bars', false, 0.91, 80);
        button(action, name, 280, 646, 275, 'primary', 'check', false, 0.91, 80);
        return;
      }
      button(alt, back, -174, 646, 258, 'ghost', 'back', false, 0.91, 80);
      button(action, name, 145, 646, 326, 'primary', 'check', false, 0.91, 80);
    }
    function comparison() {
      board();
      question('Which dish would you like to try?');
      const daily = dayCalorieLabel(data);
      lettering(
        'comparison-day',
        daily,
        0,
        guided && voice.phase === 'listening' ? 281 : 232,
        600,
        19,
        1.36,
        lime,
        650,
      );
      copy.push(daily);
      copy.push('Demo estimates per serving');
      ui.options.forEach((recipe, i) =>
        plate(
          i,
          { recipeId: recipe.id, green: recipe.green, servings: 1 },
          recipe.name,
          recipe.highlight,
          true,
        ),
      );
      if (guided) return;
      button('edit-ingredients', 'Ingredients', -277, 643, 208, 'ghost', 'back', false, 0.91, 80);
      showDetails(-68, 643, 177, 0.91, 80);
      const showMicros = detail === 'micros';
      button(
        'micros',
        showMicros ? 'Hide micros' : 'Micros',
        125,
        643,
        177,
        'ghost',
        'leaf',
        showMicros,
        0.91,
        80,
      );
      button('today', 'Today', 305, 643, 151, 'ghost', 'day', false, 0.91, 80);
    }
    function mealSide(meal) {
      return ui.options?.[1]?.id === meal.recipeId ? 1 : 0;
    }

    function today() {
      const meal = currentMeal;
      const planned = meal?.status === 'planned';
      const side = meal ? mealSide(meal) : 0;
      // On the fridge screen reserve the left side for the shelf's Scan target.
      const x = !savedPlan && side ? -213 : 213;
      question(
        planned ? 'Ready to log your meal?' : 'Today',
        ui.note || (planned ? 'A plan counts only after you log it' : 'Includes sample intake'),
      );
      if (meal) {
        board();
        const status = planned
          ? meal.plannedDate === localDay()
            ? 'Planned'
            : 'Planned earlier'
          : 'Logged';
        plate(
          side,
          meal,
          getRecipe(meal.recipeId).name,
          status + '  ·  ' + servingsText(meal.servings) + '  ·  ' + titleCase(meal.green),
          false,
        );
      }
      const note = ui.note || (planned ? 'Plan saved' : meal ? 'Logged as eaten' : 'Today');
      copy.push(note);
      board();
      const dx = side ? -0.39 : 0.39;
      sparePlate(dx);
      props.sunrise.visible = true;
      onPlate(props.sunrise, rest.object, rest.top);
      props.sunrise.rotation.y = rest.object.rotation.y;
      const daily = nutritionFrame(ui, detail);
      const rows = daily.kind === 'numbers' ? nutritionFrame(ui, 'none').rows : daily.rows;
      rest.update({ title: 'Today · Incl. sample intake', rows, calories: dayCalorieLabel(data) });
      copy.push(dayCalorieLabel(data), 'Today · Includes sample intake', ...daily.copy);
      if (daily.kind === 'numbers')
        nutrition('day-summary', (dx ? Math.sign(dx) : 1) * 240, 272, 'Today', {
          frame: daily,
          subtitle: 'Includes sample intake',
        });
      if (guided) return;
      // Keep the meal action near its dish, separate from the daily totals.
      // Logging doesn't move the dish or turn the same target into Undo.
      showDetails(x - 80, expanded ? 337 : 249, 156);
      if (savedPlan) {
        button('today', 'Today', x + 80, expanded ? 337 : 249, 148, 'ghost', 'day');
        button('scan', 'Scan ingredients', -236, 641, 265, 'ghost', 'scan', false, 0.91, 80);
        logActions();
        return;
      }
      const undoable = canUndo(data, meal);
      if (undoable) button('undo-log', 'Undo log', -x, 249, 164, 'ghost', 'reset');
      button('micros', 'Micros', x + 80, expanded ? 337 : 249, 148, 'ghost', null);
      // Bring the paging row forward so its lower edge clears the countertop.
      if (ui.mealPage > 0)
        button('newer', 'Newer meal', x - 106, 411, 190, 'ghost', 'left', false, 1.09, 66);
      if (ui.mealPage < entries.length - 1)
        button('older', 'Earlier meal', x + 98, 411, 202, 'ghost', 'right', false, 1.09, 66);

      const back = { scan: 'Kitchen', ingredients: 'Ingredients', dishes: 'Dishes' }[ui.returnTo];
      button(
        'health',
        data.healthConnected ? 'Health profile' : 'Health app',
        planned ? -348 : -314,
        641,
        planned ? 177 : 204,
        'ghost',
        'heart',
        false,
        0.91,
        80,
      );
      button(
        'kitchen',
        back,
        planned ? -14 : 221,
        641,
        planned ? 154 : 390,
        planned ? 'ghost' : 'primary',
        'back',
        false,
        0.91,
        80,
      );
      if (planned) logActions();
    }

    function logActions() {
      button('adjust-log', 'Adjust meal', 154, 641, 174, 'ghost', null, false, 0.91, 80);
      button('log', 'Log as eaten', 342, 641, 200, 'primary', 'check', false, 0.91, 80);
    }

    function prepare() {
      board();
      const meal = editing
        ? draft
        : { recipeId: ui.recipe.id, servings: 1, green: ui.recipe.green };
      const { steps, ingredients } = estimate(meal.recipeId, meal.servings, meal.green);
      const name = getRecipe(meal.recipeId).name;
      const eating = screen === 'eating';
      const plan = plannedMeal(data);
      const context = eating
        ? 'Planned ' + servingsText(plan.servings) + '  ·  ' + titleCase(plan.green)
        : !editing
          ? 'Three steps  ·  One serving'
          : plan && !draft.id
            ? 'Saving replaces the current plan'
            : 'Adjust your serving before saving';
      question(
        !editing
          ? 'Would you like to plan this dish?'
          : eating
            ? 'Adjust your meal'
            : 'How many servings would you like?',
        context,
      );
      const side = mealSide(meal);
      plate(
        side,
        meal,
        name,
        servingsText(meal.servings) + '  ·  ' + titleCase(meal.green) + '  ·  Demo estimates',
        false,
      );
      const x = side === 1 ? -217 : 217;
      copy.push(servingsText(meal.servings), titleCase(meal.green));
      if (guided && detail !== 'recipe') {
        if (editing && voice.step === 'green') {
          greens.visible = true;
          const gx = side === 1 ? -0.39 : 0.39;
          sparePlate(gx);
          rest.update({ choices: ['Spinach', 'Broccoli'] });
          onPlate(greens, rest.object, rest.top);
          copy.push('Spinach', 'Broccoli');
        }
        return;
      }
      if (!editing || detail === 'recipe') {
        copy.push(...ingredients.map((item) => item.name + ' ' + count(item.grams) + ' g'));
        // Put the lower edge into a holder at the front of the counter.
        // Its opening has to align with the paper in both desktop and XR.
        const cardDepth = 1.2;
        const cardX = Math.sign(x) * 251;
        props.holder.visible = true;
        props.holder.position.set(
          (cardX * cardDepth) / projection,
          tabletop - 0.01 - Math.tan(incline) * (depth - cardDepth),
          -cardDepth,
        );
        props.holder.rotation.x = incline;
        label('recipe', cardX, 330, 409, 393, cardDepth, ({ box, text, art }, over, ctx) => {
          box(2, 2, 405, 389, 28, '#fff8df', '#e3c598', 2);
          box(163, 14, 83, 8, 4, '#d7bd84');
          text('For ' + servingsText(meal.servings), 24, 51, 23, 750, black);
          ingredients.forEach(({ name, grams }, j) => {
            const cx = 73 + j * 132;
            art(name === 'Cooked rice' ? 'rice' : name.toLowerCase(), cx, 100, 66);
            text(name, cx, 147, 16, 650, black, 'center', 116);
            text(count(grams) + ' g', cx, 168, 16, 520, '#456050', 'center');
          });
          box(24, 192, 361, 1.5, 1, '#decfae');
          steps.forEach((s, j) => {
            const cy = 228 + 60 * j;
            box(22, cy - 15, 30, 30, 15, '#345e4c');
            text(j + 1, 37, cy, 16, 750, ink, 'center');
            ctx.font = '600 18px "DM Sans Variable",sans-serif';
            const lines = lineBreak(ctx, s, 311);
            lines.forEach((line, i) =>
              text(line, 68, cy + (i - (lines.length - 1) / 2) * 21, 18, 600, black, 'left', 315),
            );
          });
        });
        copy.push(...steps);
        if (!guided) footer('plan', 'Plan this meal', 'back', 'Back to dishes');
      } else {
        const swapping = eating || draft.greens.length > 1;
        const alt = meal.green === 'spinach' ? 'broccoli' : 'spinach';
        const dark = surfaceColor;
        label('servings', x, 170, 384, 52, 1.36, ({ box, text }) => {
          box(1, 1, 382, 50, 24, dark, rim, 1);
          text('Servings', 20, 27, 19, 710, lime);
          text(servingsText(meal.servings), 361, 27, 18, 620, muted, 'right');
        });
        [0.5, 1, 1.5, 2].forEach((n, j) => {
          const action = 'serving-' + n;
          const sel = meal.servings === n;
          const body = label(
            'serving-' + j,
            x - 147 + j * 98,
            254,
            92,
            98,
            1.33,
            ({ box, text, portion, icon }, over) => {
              box(
                2,
                2,
                88,
                94,
                23,
                over ? '#305845' : sel ? '#29492b' : dark,
                over ? ink : sel ? lime : rim,
                sel || over ? 3 : 1.5,
              );
              portion(46, 34, n, sel);
              if (sel) icon('check', 22, 73, 17, lime);
              text(servingLabel(n), sel ? 53 : 46, 73, 24, 730, sel ? lime : ink, 'center');
            },
            action,
          );
          targets.push({ action, label: servingsText(n), selected: sel, pose: body });
        });
        if (expanded) {
          label('ingredients', x, 376, 392, 124, 1.32, ({ box, text, art }) => {
            box(2, 2, 388, 120, 23, dark, rim, 1.4);
            ingredients.forEach(({ name, grams }, j) => {
              const cx = 68 + j * 128;
              art(name === 'Cooked rice' ? 'rice' : name.toLowerCase(), cx, 37, 56);
              text(name, cx, 79, 16, 670, ink, 'center', 118);
              text(count(grams) + ' g', cx, 101, 16, 530, muted, 'center');
            });
          });
          copy.push(...ingredients.map((item) => item.name + ' ' + count(item.grams) + ' g'));
        } else caption('With ' + meal.green, x, 375, 250, 'selected-green');
        if (swapping) {
          const body = label(
            'swap',
            x,
            487,
            390,
            76,
            1.31,
            ({ box, text, art, icon }, over) => {
              box(2, 2, 386, 72, 32, over ? '#3e5a48' : dark, over ? ink : rim, 2);
              art(alt, 51, 38, 61);
              text('Swap for ' + alt, 101, 39, 20, 660);
              icon('swap', 349, 38, 23, lime);
            },
            'swap',
          );
          targets.push({ action: 'swap', label: 'Swap for ' + alt, pose: body });
        }
        if (eating) {
          button('back', 'Back', -352, 646, 130, 'ghost', null, false, 0.91, 80);
          showDetails(-202, 646, 154, 0.91, 80);
          button('micros', 'Micros', -54, 646, 132, 'ghost', null, false, 0.91, 80);
          if (draft.greens.includes(draft.green))
            button('save-changes', 'Save changes', 107, 646, 173, 'ghost', null, false, 0.91, 80);
          else
            lettering(
              'unsavable',
              'Green unavailable in original plan · Can log as eaten',
              x,
              570,
              390,
              16,
              1.31,
              amber,
            );
          button('confirm', 'Confirm & log', 310, 646, 220, 'primary', null, false, 0.91, 80);
        } else footer('save', plan ? 'Update plan' : 'Save plan');
      }
    }

    function demoMenu() {
      board();
      if (screen === 'reset') {
        question('Restart demo?');
        lettering(
          'menu-note',
          'Clears the demo profile, plan and logs in this browser.',
          0,
          330,
          740,
          23,
        );
        copy.push('Clears the demo profile, plan and logs in this browser.');
        button('cancel', 'Cancel', -163, 555, 260, 'ghost', 'back', false, 0.91, 80);
        button('confirm-reset', 'Restart demo', 163, 555, 292, 'primary', 'reset', false, 0.91, 80);
      } else {
        question('Demo options');
        const warning = pendingEdits(ui, ui.demoSource)
          ? ' Returning to the kitchen discards your unsaved edits.'
          : '';
        lettering(
          'menu-note',
          'Return keeps your profile, plan and log.' + warning,
          0,
          315,
          740,
          22,
        );
        copy.push('Return keeps your profile, plan and log.' + warning);
        button('return-kitchen', 'Return to kitchen', -205, 470, 340, 'primary', 'back');
        button('reset', 'Restart demo', 177, 470, 285, 'ghost', 'reset');
        button('back', 'Cancel', 0, 580, 210, 'ghost', null, false, 0.91, 80);
      }
    }

    function profilePlate(prop, title, sub, scale) {
      board();
      sparePlate(expanded ? -0.39 : 0);
      rest.update({ title, sub });
      prop.visible = true;
      prop.scale.setScalar(scale);
      onPlate(prop, rest.object, rest.top);
      prop.rotation.y = expanded ? 0.25 : -0.08;
      copy.push(title, sub);
      if (expanded) nutrition('health-profile', 220, 427, welcome ? 'Today' : 'Demo health app');
    }

    function health() {
      const { title, sub } = healthCopy(data, ui.syncStage);
      question(title, syncing ? '' : sub);
      if (data.healthConnected) {
        const profile = profileSummary(data);
        profilePlate(props.bike, profile.activity, profile.protein, 1.1);
        if (guided) return;
        button('back', 'Back', -320, 643, 165, 'ghost', 'back', false, 0.91, 80);
        showDetails(-131, 643, 177, 0.91, 80);
        button('micros', 'Micros', 56, 643, 157, 'ghost', 'bars', false, 0.91, 80);
        button(
          'disconnect-health',
          'Disconnect demo app',
          278,
          643,
          247,
          'ghost',
          null,
          false,
          0.91,
          80,
        );
        return;
      }

      profilePlate(
        props.phone,
        syncing ? sub : 'Health app demo',
        syncing ? 'Step ' + (ui.syncStage + 1) + ' of 3' : 'No real health data is read',
        0.83,
      );
      if (!expanded) {
        // The ride and the meal flank the phone. They illustrate what the
        // connection does, without creating any additional choices.
        for (const [prop, x, angle] of [
          [props.bike, -0.575, 0.22],
          [props.salad, 0.575, -0.3],
        ]) {
          prop.visible = true;
          prop.position.set(x, tabletop - 0.004, -depth);
          prop.rotation.set(incline, angle, 0);
          prop.scale.setScalar(0.9);
        }
      }
      if (syncing) {
        if (guided) {
          lettering('subtitle', title, 0, 194, 740, 25);
          copy.push(title);
        }
        button('cancel-sync', 'Cancel', 0, 643, 175, 'ghost', null, false, 0.91, 80);
        return;
      }
      if (guided) return;
      button(
        'connect-health',
        'Connect demo app',
        -112,
        643,
        278,
        'primary',
        'heart',
        false,
        0.91,
        80,
      );
      button(
        data.goal ? 'back' : 'skip-health',
        data.goal ? 'Back' : 'Skip for now',
        150,
        643,
        202,
        'ghost',
        null,
        false,
        0.91,
        80,
      );
    }

    function fridge() {
      const today = () => button('today', 'Today', 354, 623, 157, 'ghost', 'day');
      if (screen === 'scan') {
        if (welcome) {
          const profile = profileSummary(data);
          question(
            'Nice ride, ' + profile.name + '!',
            'Let’s find a meal to help you ' + profile.goal.toLowerCase() + '.',
          );
          profilePlate(props.bike, profile.activity, profile.protein, 1.1);
          if (guided) return;
          button('scan', 'Scan ingredients', -187, 643, 267, 'primary', 'scan', false, 0.91, 80);
          showDetails(61, 643, 183, 0.91, 80);
          button('today', 'Today', 247, 643, 154, 'ghost', 'day', false, 0.91, 80);
          return;
        }
        question('Ready to scan the fridge?', 'Select the shelves or say “Scan” in voice mode');
        if (expanded) nutrition('scan-note', 158, 390, 'Today');
        if (guided) return;
        showDetails(148, 623, 204);
        button('scan', 'Scan ingredients', 158, 499, 347, 'primary', 'scan');
        today();
        return;
      }
      if (guided) {
        question('Check the fridge');
        // Keep attention on the highlighted shelf. The guide names the
        // uncertain choices and the fridge shows the item in place.
        if (!ui.checked || screen === 'correct') copy.push(voice.hint);
        else copy.push(...ui.foods.filter(Boolean));
        return;
      }
      if (screen === 'correct') {
        question('What’s on the shelf?', 'Select an item or leave it out of your dishes');
        const options =
          ui.editing === 0 ? ['tofu', 'feta'] : [ui.foods[ui.editing] || ui.removed[ui.editing]];
        options.forEach((key, i) => {
          const name = titleCase(key),
            action = 'choose-' + key;
          const body = label(
            'choice-' + i,
            options.length === 1 ? 150 : 30 + 255 * i,
            310,
            227,
            234,
            1.54,
            ({ text, art, box }, over) => {
              box(
                2,
                2,
                223,
                230,
                30,
                over ? '#355441' : surfaceColor,
                over ? lime : rim,
                over ? 3 : 1.5,
              );
              art(key, 114, 97, 163);
              text(name, 114, 197, 26, 700, ink, 'center');
            },
            action,
          );
          targets.push({ action, label: name, pose: body, selected: ui.foods[ui.editing] === key });
          copy.push(name);
        });
        button('cancel', 'Cancel', 23, 520, 210, 'ghost', 'back');
        button('choose-none', 'Not present', 279, 520, 235);
        return;
      }
      question(
        ui.checked ? 'Everything look right?' : 'What are the white cubes?',
        ui.note || 'Check the uncertain item or select another ingredient to edit',
      );
      const order = [2, 1, 0, 3];
      for (const [j, i] of order.entries()) {
        const food = ui.foods[i];
        const uncertain = i === 0 && !ui.checked;
        const name = titleCase(food ?? ui.removed[i]) + (uncertain ? '?' : '');
        const action = 'edit-' + i;
        const body = label(
          'ingredient-' + i,
          17 + (j % 2) * 277,
          235 + 146 * Math.floor(j / 2),
          258,
          121,
          1.53,
          ({ box, art, icon, text }, over) => {
            box(
              2,
              2,
              254,
              117,
              30,
              over ? '#345144' : uncertain ? '#473822' : surfaceColor,
              over ? ink : uncertain ? amber : rim,
              over ? 3 : 1.5,
            );
            if (food) art(food, 58, 59, 86);
            else icon('plus', 55, 59, 32);
            text(name, 108, 43, 22, 710, food ? ink : muted);
            text(
              uncertain ? 'Check item' : food ? 'Edit' : 'Add back',
              108,
              81,
              18,
              560,
              uncertain ? amber : muted,
            );
          },
          action,
        );
        targets.push({ action, label: (food ? 'Edit ' : 'Add ') + name, pose: body });
        copy.push(name);
      }
      button('back', 'Back', 2, 513, 172, 'ghost', 'back');
      button('dishes', 'See dishes', 264, 513, 291, 'primary', 'arrow');
      today();
    }
    preview.visible = editing && spatial;
    const host = preview.visible ? preview : root;
    for (const { stand } of settings) if (stand.parent !== host) host.add(stand);
    for (const prop of Object.values(props)) prop.visible = false;
    for (const { dish } of settings) dish.object.visible = false;
    if (spatial) {
      if (voiceChoice) {
        const ready = voice.phase === 'ready';
        heading = ready ? 'Cook with voice' : 'Microphone access';
        const description = ready ? 'Allow microphone input to use voice.' : voice.message;
        lettering('voice-choice-title', heading, 0, 163, 580, 30);
        lettering('voice-choice-message', description, 0, 225, 580, 21);
        button('voice', ready ? 'Enable voice' : 'Retry microphone', 0, 310, 280, 'primary');
        button('stop-voice', 'Stop voice', 0, 395, 230);
        copy.push(heading, description);
      } else if (['demo-options', 'reset'].includes(screen)) demoMenu();
      else if (compare) comparison();
      else if (screen === 'today' || savedPlan) today();
      else if (screen === 'dishes') question('No matches yet');
      else if (editing || screen === 'recipe') prepare();
      else if (screen === 'health' || syncing) health();
      else fridge();
    } else
      question(
        screen === 'today' ? 'What would you like to do next?' : 'Know What You Eat',
        'Start voice for guided questions',
      );
    if (
      spatial &&
      !voiceChoice &&
      data.goal &&
      [
        'scan',
        'ingredients',
        'correct',
        'dishes',
        'recipe',
        'review',
        'eating',
        'today',
        'health',
      ].includes(screen)
    )
      button('demo-options', 'Demo options', 301, 50, 190, 'ghost', null, false, 1.38, 58);
    shade.visible = island.visible;
    if (island.visible) {
      const shadows = island.getObjectByName('kitchen-shadow').geometry;
      const half = shadows.index.count / 2;
      const rightOnly =
        !settings[0].stand.visible && !(rest.object.visible && rest.object.position.x < 0);
      const both = compare || greens.visible || !!currentMeal;
      const centered = rest.object.visible && rest.object.position.x === 0;
      shadows.setDrawRange(rightOnly && !both ? half : 0, centered ? 0 : both ? half * 2 : half);
    }
    if (ui.warning && spatial) copy.push(ui.warning);
    if (guided && (voice.error || detail === 'help')) {
      const tip = voice.error || voice.hint;
      lettering('cue', tip, 0, 623, 760, 22, 0.91);
      if (detail === 'help') {
        const ask = canShowNutrition(ui) ? 'Show details  ·  View micros  ·  ' : '';
        const toggle = voice.showCaptions ? 'Hide captions' : 'Show captions';
        lettering('help', ask + toggle + '  ·  Repeat  ·  Stop listening', 0, 668, 780, 19, 0.91);
      }
      copy.push(tip);
    }
    // Include the orb when fitting portrait layouts so pointing at the
    // visible microphone still stops listening after a resize.
    if (voiceTarget) targets.push(voiceTarget);
    if (fit !== 1) {
      for (const { pose: p } of targets) {
        p.x *= fit;
        p.y = p.y * fit + root.position.y - panelHeight - 0.05;
        p.z = p.z * fit + root.position.z;
        p.w *= fit;
        p.h *= fit;
        if (p.depth) p.depth *= fit;
      }
    }
    return { spatial, targets, copy, heading, incline: island.visible ? incline : 0 };
  }
}
