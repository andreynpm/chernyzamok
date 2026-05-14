/* === Tree module: извилистая карта пути ===
 *
 * Идея:
 * - Посещённые узлы образуют главный путь (spine), идущий ХРОНОЛОГИЧЕСКИ
 *   сверху вниз с боковыми отклонениями (зигзаг).
 * - Туманные узлы (потенциальные ссылки из посещённых) — без подписей,
 *   просто точки с "?".
 * - Каждый посещённый узел смещается по горизонтали на основе:
 *     1) Реального расстояния до его родителя в дереве потенциальных ссылок
 *     2) Симметричной "качающей" функции по индексу
 * - Это даёт извилистую естественную траекторию.
 */
window.Tree = (function() {
  'use strict';

  let zoom = 1;
  let revealed = false;
  let positions = {};

  const NODE_GAP_Y = 90;
  const NODE_GAP_X = 80;
  const PADDING = 80;
  const CENTER_X = 600;

  function buildPositions() {
    const state = State.get();
    if (!state) return null;

    const DATA = State.getDATA().paragraphs;
    positions = {};

    // ===== Главный хронологический путь =====
    const path = [];
    const onPath = new Set();
    const allHistory = (state.history || []).concat(
      state.currentPara ? [state.currentPara] : []
    );
    allHistory.forEach(n => {
      if (n && !onPath.has(n)) {
        path.push(n);
        onPath.add(n);
      }
    });
    if (path.length === 0 && state.visited['1']) {
      path.push('1');
      onPath.add('1');
    }

    // ===== Извилистая раскладка пути =====
    // x-координата каждого узла зависит от номера параграфа
    // и от индекса в пути — это даёт естественные отклонения вместо прямой колонки
    path.forEach((n, i) => {
      // Берём «колебание» из номера параграфа — псевдослучайно, но детерминированно
      // (один и тот же путь даёт одну и ту же траекторию)
      const num = parseInt(n);
      // Несколько частот синусоид для красивой извилистости
      const wave1 = Math.sin(i * 0.7) * 80;
      const wave2 = Math.sin(i * 0.3 + num * 0.013) * 120;
      const wave3 = Math.cos(i * 1.1 + num * 0.007) * 60;
      const xOffset = wave1 + wave2 + wave3;
      positions[n] = {
        x: CENTER_X + xOffset,
        y: PADDING + i * NODE_GAP_Y,
        onPath: true,
        order: i,
      };
    });

    // ===== Off-path посещённые (если игрок возвращался) =====
    const visited = Object.keys(state.visited || {});
    const offPathVisited = visited.filter(n => !onPath.has(n));
    const childrenByParent = {};
    offPathVisited.forEach(n => {
      let parent = null;
      for (const fromId in state.edges) {
        if (state.edges[fromId].includes(n) && positions[fromId]) {
          parent = fromId;
          break;
        }
      }
      if (!parent) parent = path[0] || '1';
      if (!childrenByParent[parent]) childrenByParent[parent] = [];
      childrenByParent[parent].push(n);
    });

    // ===== Туман (рекурсивно — все достижимые узлы) =====
    // Раскладываем туман BFS от каждого посещённого узла, добавляя на каждом
    // уровне всех его не-размещённых соседей. Глубина ограничена, чтобы не
    // повесить браузер на гигантских графах (но 1221 параграфов справится).
    const placedFog = new Set();
    const FOG_MAX_DEPTH = 60;       // потенциально хватает для всей книги

    function getFogChildrenOf(parentId) {
      const para = DATA[parentId];
      if (!para) return [];
      const fogs = [];
      para.links.forEach(linkId => {
        if (positions[linkId]) return;
        if (placedFog.has(linkId)) return;
        fogs.push(linkId);
      });
      return fogs;
    }

    function placeBranchesOf(parentId, depth) {
      if (depth > FOG_MAX_DEPTH) return;
      const parentPos = positions[parentId];
      if (!parentPos) return;

      const visitedChildren = childrenByParent[parentId] || [];
      const fogChildren = getFogChildrenOf(parentId);
      const allChildren = [...visitedChildren, ...fogChildren];

      let rightCount = 0, leftCount = 0;
      allChildren.forEach((childId, idx) => {
        // Распределяем влево/вправо относительно центра
        const goRight = (idx % 2 === 0)
          ? (parentPos.x >= CENTER_X)
          : (parentPos.x < CENTER_X);
        let xOffset;
        if (goRight) {
          rightCount++;
          xOffset = NODE_GAP_X * rightCount * 0.85;
        } else {
          leftCount++;
          xOffset = -NODE_GAP_X * leftCount * 0.85;
        }
        positions[childId] = {
          x: parentPos.x + xOffset,
          y: parentPos.y + NODE_GAP_Y * 0.6,
          onPath: false,
          parent: parentId,
        };
        if (!visitedChildren.includes(childId)) placedFog.add(childId);
      });

      // Рекурсивно раскрываем туман для каждого нового туманного узла
      fogChildren.forEach(c => placeBranchesOf(c, depth + 1));
      visitedChildren.forEach(c => placeBranchesOf(c, depth + 1));
    }

    path.forEach(p => placeBranchesOf(p, 0));

    // ===== Bounding box =====
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    Object.values(positions).forEach(p => {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    });

    const shiftX = PADDING - minX;
    const shiftY = PADDING - minY;
    Object.values(positions).forEach(p => {
      p.x += shiftX;
      p.y += shiftY;
    });

    return {
      width: (maxX - minX) + PADDING * 2,
      height: (maxY - minY) + PADDING * 2,
    };
  }

  function nodeKind(num) {
    const state = State.get();
    const para = State.getDATA().paragraphs[num];
    if (!para) return 'fog';
    if (num === state.currentPara) return 'current';
    if (state.visited[num]) {
      if (para.combat && para.combat.length > 0) return 'battle';
      if (para.links.length === 0 && (!para.combat || para.combat.length === 0)) return 'ending';
      return 'visited';
    }
    return 'fog';
  }

  function nodeColor(kind) {
    switch (kind) {
      case 'current': return { fill: '#f0c75e', stroke: '#fff', glow: true };
      case 'visited': return { fill: '#c89b3c', stroke: '#f0c75e', glow: false };
      case 'battle':  return { fill: '#9b2620', stroke: '#d83a3a', glow: false };
      case 'ending':  return { fill: '#2a0a08', stroke: '#d83a3a', glow: false };
      case 'unknown': return { fill: '#5a4636', stroke: '#8a6928', glow: false };
      case 'fog':
      default:        return { fill: '#3a2c20', stroke: '#5a4636', glow: false };
    }
  }

  function render() {
    const state = State.get();
    if (!state) return;
    const dim = buildPositions();
    if (!dim) return;

    const svg = document.getElementById('treeSvg');
    const w = Math.max(900, dim.width);
    const h = Math.max(700, dim.height);
    svg.setAttribute('width', w * zoom);
    svg.setAttribute('height', h * zoom);
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);

    let html = `<defs>
      <filter id="glow">
        <feGaussianBlur stdDeviation="4" result="blur"/>
        <feMerge>
          <feMergeNode in="blur"/>
          <feMergeNode in="SourceGraphic"/>
        </feMerge>
      </filter>
      <marker id="arrowhead" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
        <polygon points="0 0, 6 3, 0 6" fill="#f0c75e" opacity="0.7"/>
      </marker>
    </defs>`;

    // ===== Рёбра ответвлений (туман и off-path visited) =====
    Object.keys(positions).forEach(n => {
      const p = positions[n];
      if (p.onPath || !p.parent) return;
      const parent = positions[p.parent];
      if (!parent) return;
      const isVisited = !!state.visited[n];
      const cx = (parent.x + p.x) / 2;
      const cy1 = parent.y + (p.y - parent.y) * 0.6;
      html += `<path d="M ${parent.x} ${parent.y} Q ${cx} ${cy1} ${p.x} ${p.y}"
        stroke="${isVisited ? '#c89b3c' : '#5a4636'}"
        stroke-width="${isVisited ? 1.5 : 1}"
        opacity="${isVisited ? 0.6 : 0.4}"
        ${isVisited ? '' : 'stroke-dasharray="3 3"'}
        fill="none"/>`;
    });

    // ===== Главный путь — извилистая золотая Безье-линия =====
    const pathNodes = Object.keys(positions)
      .filter(n => positions[n].onPath)
      .sort((a, b) => positions[a].order - positions[b].order);
    if (pathNodes.length > 1) {
      // Используем кубические Безье для плавных извилин
      let d = `M ${positions[pathNodes[0]].x} ${positions[pathNodes[0]].y}`;
      for (let i = 1; i < pathNodes.length; i++) {
        const prev = positions[pathNodes[i - 1]];
        const cur = positions[pathNodes[i]];
        // Контрольные точки — между prev и cur, чтобы линия плавно изгибалась
        const c1x = prev.x;
        const c1y = prev.y + (cur.y - prev.y) * 0.5;
        const c2x = cur.x;
        const c2y = prev.y + (cur.y - prev.y) * 0.5;
        d += ` C ${c1x} ${c1y}, ${c2x} ${c2y}, ${cur.x} ${cur.y}`;
      }
      // Свечение
      html += `<path d="${d}"
        stroke="#f0c75e"
        stroke-width="3.5"
        opacity="0.9"
        fill="none"
        marker-end="url(#arrowhead)"
        filter="url(#glow)"/>`;
      // Внутренняя яркая линия
      html += `<path d="${d}"
        stroke="#fff5d4"
        stroke-width="1.2"
        opacity="0.7"
        fill="none"/>`;
    }

    // ===== Узлы =====
    Object.keys(positions).forEach(n => {
      const p = positions[n];
      let kind = nodeKind(n);
      if (revealed && kind === 'fog') {
        const para = State.getDATA().paragraphs[n];
        if (para) {
          if (para.combat && para.combat.length > 0) kind = 'battle';
          else if (para.links.length === 0) kind = 'ending';
          else kind = 'unknown';
        }
      }
      const c = nodeColor(kind);
      const r = (kind === 'current') ? 16 : (p.onPath ? 12 : 8);
      const filter = c.glow ? ' filter="url(#glow)"' : '';
      html += `<circle cx="${p.x}" cy="${p.y}" r="${r}"
        fill="${c.fill}" stroke="${c.stroke}" stroke-width="${p.onPath ? 2 : 1.5}"${filter}>
        <title>§${n}${kind === 'fog' && !revealed ? ' (туман)' : ''}</title>
      </circle>`;
      // Подпись только для посещённых узлов на пути или раскрытых концовок/битв.
      // Туманные узлы — БЕЗ подписи (только маркер «?»).
      let label = '';
      if (p.onPath) {
        label = n;
      } else if (revealed && kind !== 'fog') {
        label = n;
      } else if (kind === 'fog' && !revealed) {
        label = '?';
      } else if (revealed) {
        label = n;
      }
      if (label) {
        const fontSize = (kind === 'current') ? 12 : (p.onPath ? 11 : 9);
        html += `<text x="${p.x}" y="${p.y + 4}" text-anchor="middle"
          font-family="Cinzel, serif" font-size="${fontSize}"
          font-weight="bold"
          fill="${kind === 'fog' && !revealed ? '#6a5a48' : '#1a1310'}">
          ${label}
        </text>`;
      }
    });

    // Пульсация текущего узла
    const cur = state.currentPara;
    if (cur && positions[cur]) {
      const p = positions[cur];
      html += `<circle cx="${p.x}" cy="${p.y}" r="22"
        fill="none" stroke="#f0c75e" stroke-width="2" opacity="0.6">
        <animate attributeName="r" values="16;28;16" dur="1.6s" repeatCount="indefinite"/>
        <animate attributeName="opacity" values="0.8;0.2;0.8" dur="1.6s" repeatCount="indefinite"/>
      </circle>`;
    }

    svg.innerHTML = html;

    // Прокрутка к текущему узлу
    if (cur && positions[cur]) {
      const wrap = document.getElementById('treeCanvasWrap');
      const p = positions[cur];
      const xRatio = (svg.width.baseVal.value || w) / w;
      const yRatio = (svg.height.baseVal.value || h) / h;
      wrap.scrollLeft = p.x * xRatio - wrap.clientWidth / 2;
      wrap.scrollTop = p.y * yRatio - wrap.clientHeight / 2;
    }
  }

  function show() {
    revealed = false;
    const state = State.get();
    if (state && (state.gameOver || state.victory)) revealed = true;
    document.getElementById('treeRevealBtn').textContent =
      revealed ? '🌫 Скрыть туман' : '👁 Раскрыть всё';
    render();
    document.getElementById('treeOverlay').classList.remove('hidden');
  }

  function hide() {
    document.getElementById('treeOverlay').classList.add('hidden');
  }

  function reveal() {
    revealed = !revealed;
    document.getElementById('treeRevealBtn').textContent =
      revealed ? '🌫 Скрыть туман' : '👁 Раскрыть всё';
    render();
  }

  function zoomIn() { zoom = Math.min(2, zoom + 0.2); render(); }
  function zoomOut() { zoom = Math.max(0.4, zoom - 0.2); render(); }

  return { show, hide, reveal, render, zoomIn, zoomOut };
})();
