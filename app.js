let THREE = null;
let OrbitControls = null;
let threeImportError = null;
try {
  THREE = await import("three");
  try {
    const controlsModule = await import("three/addons/controls/OrbitControls.js");
    OrbitControls = controlsModule.OrbitControls;
  } catch (error) {
    console.warn("No se pudieron cargar los controles de cámara de Three.js.", error);
  }
} catch (error) {
  threeImportError = error;
}

(() => {
  "use strict";

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const wait = (ms) => new Promise((resolve) => window.setTimeout(resolve, ms));

  const PLAYER_COLORS = ["red", "green", "yellow", "blue"];
  const PLAYER_SETS = {
    2: ["red", "yellow"],
    3: ["red", "green", "yellow"],
    4: ["red", "green", "yellow", "blue"]
  };
  const COLORS = {
    red: {
      name: "Rojo", hex: "#e7444d", start: 38,
      base: { x: 0, y: 9 }, lane: [[7,13],[7,12],[7,11],[7,10],[7,9],[7,8]]
    },
    green: {
      name: "Verde", hex: "#35a56f", start: 51,
      base: { x: 0, y: 0 }, lane: [[1,7],[2,7],[3,7],[4,7],[5,7],[6,7]]
    },
    yellow: {
      name: "Amarillo", hex: "#e9b82e", start: 12,
      base: { x: 9, y: 0 }, lane: [[7,1],[7,2],[7,3],[7,4],[7,5],[7,6]]
    },
    blue: {
      name: "Azul", hex: "#438cdb", start: 25,
      base: { x: 9, y: 9 }, lane: [[13,7],[12,7],[11,7],[10,7],[9,7],[8,7]]
    }
  };
  const DIE_GLYPHS = ["", "⚀", "⚁", "⚂", "⚃", "⚄", "⚅"];
  const PATH = [];
  for (let x = 1; x <= 5; x++) PATH.push([x, 6]);
  for (let y = 5; y >= 0; y--) PATH.push([6, y]);
  PATH.push([7, 0], [8, 0]);
  for (let y = 1; y <= 5; y++) PATH.push([8, y]);
  for (let x = 9; x <= 14; x++) PATH.push([x, 6]);
  PATH.push([14, 7], [14, 8]);
  for (let x = 13; x >= 9; x--) PATH.push([x, 8]);
  for (let y = 9; y <= 14; y++) PATH.push([8, y]);
  PATH.push([7, 14], [6, 14]);
  for (let y = 13; y >= 9; y--) PATH.push([6, y]);
  for (let x = 5; x >= 0; x--) PATH.push([x, 8]);
  PATH.push([0, 7], [0, 6]);

  const pathIndexByCell = new Map(PATH.map(([x, y], index) => [x + "," + y, index]));
  const safeIndexes = new Set([7, 20, 33, 46, 12, 25, 38, 51]);
  const CHALLENGE_TILES = new Map([
    [3, { type: "penalty", name: "Penalización matemática", color: "#d95a60", description: "Si fallas: pierdes tu siguiente turno." }],
    [5, { type: "advance", name: "Avanza 2 casillas", color: "#5f9de8", description: "Respuesta correcta: avanzas 2 casillas." }],
    [9, { type: "advance", name: "Impulso rápido", color: "#57b892", description: "Respuesta correcta: avanzas 2 casillas." }],
    [17, { type: "shield", name: "Protección arcoíris", color: "#8a75d8", description: "Respuesta correcta: la próxima captura no te puede sacar de la casilla." }],
    [20, { type: "penalty", name: "Prueba sorpresa", color: "#dc6c78", description: "Si fallas: pierdes tu siguiente turno." }],
    [14, { type: "back", name: "Retrocede 2 casillas", color: "#e56e78", description: "Respuesta correcta: retrocedes 2 casillas." }],
    [23, { type: "shield", name: "Escudo matemático", color: "#8a75d8", description: "Respuesta correcta: nadie podrá capturar tu ficha la próxima vez." }],
    [26, { type: "penalty", name: "Descuento de turno", color: "#d95a60", description: "Si fallas: pierdes tu siguiente turno." }],
    [32, { type: "advance", name: "Impulso matemático", color: "#43b48a", description: "Respuesta correcta: avanzas 3 casillas." }],
    [35, { type: "advance", name: "Carrera numérica", color: "#4caa79", description: "Respuesta correcta: avanzas 2 casillas." }],
    [41, { type: "back", name: "Cálculo arriesgado", color: "#e0a82e", description: "Respuesta correcta: avanzas 1 casilla; si fallas, retrocedes 1." }],
    [44, { type: "back", name: "Zona de repaso", color: "#d79d32", description: "Respuesta correcta: avanzas 1 casilla; si fallas, retrocedes 2." }],
    [50, { type: "shield", name: "Protección final", color: "#45a9c8", description: "Respuesta correcta: tu ficha queda protegida." }],
    [53, { type: "penalty", name: "Último desafío", color: "#dc6c78", description: "Si fallas: pierdes tu siguiente turno." }]
  ]);
  const MATH_QUESTIONS = [
    { topic: "Ecuaciones lineales", level: "fácil", question: "Resuelve: x + 7 = 16", answers: ["7", "8", "9", "10"], correct: "9" },
    { topic: "Ecuaciones lineales", level: "fácil", question: "Resuelve: 2x = 18", answers: ["8", "9", "10", "12"], correct: "9" },
    { topic: "Ecuaciones lineales", level: "fácil", question: "Resuelve: 3x + 2 = 17", answers: ["4", "5", "6", "7"], correct: "5" },
    { topic: "Permutaciones simples", level: "fácil", question: "¿De cuántas formas se pueden ordenar 3 libros distintos en una fila?", answers: ["3", "6", "9", "12"], correct: "6" },
    { topic: "Permutaciones simples", level: "fácil", question: "Cuatro estudiantes distintos se forman en una fila. ¿Cuántos órdenes hay?", answers: ["12", "16", "20", "24"], correct: "24" },
    { topic: "Porcentajes", level: "fácil", question: "¿Cuánto es el 10% de 180?", answers: ["10", "18", "20", "28"], correct: "18" },
    { topic: "Porcentajes", level: "fácil", question: "Una mochila cuesta S/ 60 y tiene 10% de descuento. ¿Cuánto pagas?", answers: ["S/ 50", "S/ 54", "S/ 56", "S/ 59"], correct: "S/ 54" },
    { topic: "Porcentajes", level: "fácil", question: "¿Cuánto es el 25% de 120?", answers: ["20", "25", "30", "40"], correct: "30" },
    { topic: "Cálculo", level: "fácil", question: "¿Cuánto es 8 × 7?", answers: ["54", "56", "64", "48"], correct: "56" },
    { topic: "Cálculo", level: "fácil", question: "¿Cuánto es 72 ÷ 8?", answers: ["8", "9", "7", "6"], correct: "9" },
    { topic: "Cálculo", level: "fácil", question: "¿Cuánto es 85 − 38?", answers: ["47", "53", "43", "57"], correct: "47" },

    { topic: "Ecuaciones lineales", level: "medio", question: "Resuelve: 3x + 5 = 26", answers: ["6", "7", "8", "9"], correct: "7" },
    { topic: "Ecuaciones lineales", level: "medio", question: "Resuelve: 4x − 6 = 2x + 8", answers: ["5", "6", "7", "8"], correct: "7" },
    { topic: "Ecuaciones lineales", level: "medio", question: "Resuelve: 2(x + 4) = 22", answers: ["6", "7", "8", "9"], correct: "7" },
    { topic: "Permutaciones simples", level: "medio", question: "¿De cuántas maneras se pueden ordenar 5 cuadros distintos en una pared, uno junto a otro?", answers: ["60", "100", "120", "150"], correct: "120" },
    { topic: "Permutaciones simples", level: "medio", question: "Se ordenan 6 corredores distintos para una foto en una fila. ¿Cuántos órdenes posibles hay?", answers: ["360", "540", "720", "820"], correct: "720" },
    { topic: "Permutaciones simples", level: "medio", question: "¿Cuánto vale 5! y, por tanto, cuántos órdenes hay para 5 objetos distintos?", answers: ["25", "60", "100", "120"], correct: "120" },
    { topic: "Porcentajes", level: "medio", question: "¿Cuánto es el 15% de 260?", answers: ["26", "36", "39", "46"], correct: "39" },
    { topic: "Porcentajes", level: "medio", question: "Un precio de S/ 80 aumenta 20%. ¿Cuál es el nuevo precio?", answers: ["S/ 88", "S/ 94", "S/ 96", "S/ 100"], correct: "S/ 96" },
    { topic: "Porcentajes", level: "medio", question: "Un artículo cuesta S/ 240 y tiene 25% de descuento. ¿Cuánto pagas?", answers: ["S/ 160", "S/ 170", "S/ 180", "S/ 200"], correct: "S/ 180" },
    { topic: "Cálculo", level: "medio", question: "Resuelve respetando el orden: 3² + 4²", answers: ["25", "49", "36", "12"], correct: "25" },
    { topic: "Cálculo", level: "medio", question: "¿Cuánto es 120 ÷ 8 + 7?", answers: ["20", "22", "24", "27"], correct: "22" },
    { topic: "Cálculo", level: "medio", question: "¿Cuánto es 6 × 7 − 9?", answers: ["31", "33", "35", "39"], correct: "33" },

    { topic: "Ecuaciones lineales", level: "difícil", question: "Resuelve: 5(x − 2) = 3x + 8", answers: ["7", "8", "9", "10"], correct: "9" },
    { topic: "Ecuaciones lineales", level: "difícil", question: "Resuelve: 3(2x − 1) = 4x + 13", answers: ["7", "8", "9", "10"], correct: "8" },
    { topic: "Ecuaciones lineales", level: "difícil", question: "Resuelve: 2(x + 5) = 3(x − 1)", answers: ["11", "12", "13", "14"], correct: "13" },
    { topic: "Permutaciones simples", level: "difícil", question: "¿De cuántas formas se pueden sentar 7 personas distintas en una fila?", answers: ["2 520", "4 320", "5 040", "7 040"], correct: "5 040" },
    { topic: "Permutaciones simples", level: "difícil", question: "Una clave usa una sola vez cada una de 8 letras distintas. ¿Cuántos órdenes se pueden formar?", answers: ["20 160", "32 040", "40 320", "80 640"], correct: "40 320" },
    { topic: "Permutaciones simples", level: "difícil", question: "Calcula 7! = 7 × 6 × 5 × 4 × 3 × 2 × 1.", answers: ["2 520", "4 320", "5 040", "5 400"], correct: "5 040" },
    { topic: "Porcentajes", level: "difícil", question: "Un producto de S/ 250 baja 20% y luego sube 10%. ¿Cuál es su precio final?", answers: ["S/ 200", "S/ 215", "S/ 220", "S/ 225"], correct: "S/ 220" },
    { topic: "Porcentajes", level: "difícil", question: "El 30% de un número es 45. ¿Cuál es el número?", answers: ["120", "135", "150", "180"], correct: "150" },
    { topic: "Porcentajes", level: "difícil", question: "Después de un descuento de 15%, un artículo cuesta S/ 170. ¿Cuál era su precio original?", answers: ["S/ 190", "S/ 195", "S/ 200", "S/ 210"], correct: "S/ 200" },
    { topic: "Cálculo", level: "difícil", question: "¿Cuánto es (18 ÷ 3) + 4 × 5?", answers: ["26", "30", "34", "50"], correct: "26" },
    { topic: "Cálculo", level: "difícil", question: "¿Cuánto es 2³ × 5 − 6?", answers: ["28", "32", "34", "40"], correct: "34" },
    { topic: "Cálculo", level: "difícil", question: "¿Cuánto es 144 ÷ 12 + 3?", answers: ["12", "15", "18", "21"], correct: "15" },

    { topic: "Probabilidad", level: "fácil", question: "Una bolsa tiene 3 bolas rojas y 1 azul. ¿Cuál es la probabilidad de sacar la azul?", answers: ["1/2", "1/3", "1/4", "3/4"], correct: "1/4" },
    { topic: "Probabilidad", level: "fácil", question: "Lanzas un dado justo. ¿Cuál es la probabilidad de obtener un número par?", answers: ["1/6", "1/3", "1/2", "2/3"], correct: "1/2" },
    { topic: "Probabilidad", level: "fácil", question: "Lanzas una moneda justa. ¿Cuál es la probabilidad de obtener cara?", answers: ["1/4", "1/3", "1/2", "3/4"], correct: "1/2" },
    { topic: "Probabilidad", level: "medio", question: "Una bolsa tiene 4 fichas rojas y 3 azules. ¿Cuál es la probabilidad de sacar una azul?", answers: ["3/7", "4/7", "1/3", "3/4"], correct: "3/7" },
    { topic: "Probabilidad", level: "medio", question: "Lanzas dos monedas justas. ¿Cuál es la probabilidad de obtener dos sellos?", answers: ["1/2", "1/3", "1/4", "3/4"], correct: "1/4" },
    { topic: "Probabilidad", level: "medio", question: "Lanzas un dado. ¿Cuál es la probabilidad de obtener más de 4?", answers: ["1/6", "1/3", "1/2", "2/3"], correct: "1/3" },
    { topic: "Probabilidad", level: "medio", question: "Hay 3 bolas blancas y 2 negras. Sin devolverlas, ¿cuál es la probabilidad de sacar 2 negras seguidas?", answers: ["1/5", "1/10", "2/5", "1/4"], correct: "1/10" },
    { topic: "Probabilidad", level: "difícil", question: "Lanzas dos dados. ¿Cuál es la probabilidad de que la suma sea 7?", answers: ["1/12", "1/6", "1/4", "7/36"], correct: "1/6" },
    { topic: "Probabilidad", level: "difícil", question: "Una bolsa tiene 5 bolas rojas y 3 azules. Sin devolverlas, ¿cuál es la probabilidad de sacar 2 azules?", answers: ["3/28", "3/14", "1/8", "2/7"], correct: "3/28" },
    { topic: "Probabilidad", level: "difícil", question: "Lanzas una moneda y un dado. ¿Cuál es la probabilidad de obtener cara y un número mayor que 4?", answers: ["1/12", "1/6", "1/4", "1/3"], correct: "1/6" },
    { topic: "Probabilidad", level: "difícil", question: "En tarjetas 1, 2 y 3, eliges 2 sin reemplazo. ¿Cuál es la probabilidad de que sumen 4?", answers: ["1/6", "1/3", "1/2", "2/3"], correct: "1/3" }
  ];

  function chooseMathQuestion() {
    const difficultyRoll = Math.random();
    const level = difficultyRoll < 0.2 ? "fácil" : difficultyRoll < 0.7 ? "medio" : "difícil";
    const isProbabilityQuestion = Math.random() < 0.25;
    const questions = MATH_QUESTIONS.filter((item) => item.level === level &&
      (item.topic === "Probabilidad") === isProbabilityQuestion);
    return questions[Math.floor(Math.random() * questions.length)];
  }
  const board = $("#board");
  const ui = {
    setup: $("#setupScreen"),
    game: $("#gameScreen"),
    start: $("#startGameBtn"),
    countButtons: $$(".count-choice"),
    turnName: $("#turnName"),
    turnSubtitle: $("#turnSubtitle"),
    turnIndicator: $("#turnIndicator"),
    message: $("#gameMessage"),
    die: $("#dieVisual"),
    moves: $("#moveChoices"),
    roll: $("#rollBtn"),
    pass: $("#passBtn"),
    players: $("#playersList"),
    playerCount: $("#playerCountLabel"),
    createRoom: $("#createRoomBtn"),
    joinRoom: $("#joinRoomBtn"),
    onlinePlayerName: $("#onlinePlayerName"),
    playerNameFields: $("#playerNameFields"),
    roomCode: $("#roomCodeInput"),
    connectionStatus: $("#connectionStatus"),
    onlineGameStatus: $("#onlineGameStatus"),
    newGame: $("#newGameBtn"),
    changePlayers: $("#changePlayersBtn"),
    mathModal: $("#mathModal"),
    mathEffectLabel: $("#mathEffectLabel"),
    mathQuestionTitle: $("#mathQuestionTitle"),
    mathEffectDescription: $("#mathEffectDescription"),
    mathQuestion: $("#mathQuestion"),
    mathAnswers: $("#mathAnswers"),
    mathFeedback: $("#mathFeedback")
  };

  let chosenCount = 4;
  let game = null;
  let gameEpoch = 0;
  let scene = null;
  let camera = null;
  let renderer = null;
  let orbitControls = null;
  let raycaster = null;
  let pointer = null;
  let boardGroup = null;
  let resizeObserver = null;
  let threeReady = false;
  let threeFailed = false;
  let pointerStart = null;
  let peer = null;
  let connection = null;
  const roomConnections = new Map();
  const connectionColors = new Map();
  let onlineRole = null;
  let localColor = null;
  let handlingRemoteCommand = false;
  let roomStarted = false;
  let onlinePlayerNames = new Map();

  const pawnMeshes = new Map();
  const baseSlots = new Map();
  const allPawnGroups = [];
  let starGeometry = null;

  function makeMaterial(color, roughness = 0.72, metalness = 0.02) {
    return new THREE.MeshStandardMaterial({ color, roughness, metalness });
  }

  function worldX(x) {
    return x - 7;
  }

  function worldZ(row) {
    return row - 7;
  }

  function addBox(width, height, depth, material, x, y, z, castShadow = false) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material);
    mesh.position.set(x, y, z);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    boardGroup.add(mesh);
    return mesh;
  }

  function makeStarGeometry() {
    const shape = new THREE.Shape();
    const outer = 0.32;
    const inner = 0.145;
    for (let point = 0; point < 10; point++) {
      const angle = -Math.PI / 2 + point * Math.PI / 5;
      const radius = point % 2 === 0 ? outer : inner;
      const x = Math.cos(angle) * radius;
      const y = Math.sin(angle) * radius;
      if (point === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    }
    shape.closePath();
    const geometry = new THREE.ShapeGeometry(shape);
    geometry.rotateX(-Math.PI / 2);
    return geometry;
  }

  function addStar(x, y, row, material, scale = 1) {
    const star = new THREE.Mesh(starGeometry, material);
    star.position.set(worldX(x), y, worldZ(row));
    star.scale.setScalar(scale);
    star.receiveShadow = false;
    boardGroup.add(star);
    return star;
  }

  function addGoalTriangle(points, material) {
    const geometry = new THREE.BufferGeometry();
    const vertices = [];
    for (const [x, z] of points) vertices.push(x, 0.224, z);
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
    geometry.setIndex([0, 1, 2]);
    geometry.computeVertexNormals();
    const triangle = new THREE.Mesh(geometry, material);
    triangle.material.side = THREE.DoubleSide;
    triangle.receiveShadow = false;
    boardGroup.add(triangle);
  }

  function createPawn(color, index) {
    const hex = COLORS[color].hex;
    const bodyMaterial = makeMaterial(hex, 0.34, 0.12);
    const shadowMaterial = makeMaterial(new THREE.Color(hex).multiplyScalar(0.62), 0.42, 0.05);
    const trimMaterial = makeMaterial("#fff3cf", 0.32, 0.18);
    const pawn = new THREE.Group();
    pawn.userData.isPawn = true;
    pawn.userData.color = color;
    pawn.userData.pieceIndex = index;
    pawn.userData.selectable = false;
    pawn.userData.target = new THREE.Vector3();
    pawn.userData.highlight = new THREE.Mesh(
      new THREE.RingGeometry(0.36, 0.49, 36),
      new THREE.MeshBasicMaterial({ color: "#fff2a0", side: THREE.DoubleSide, transparent: true, opacity: 0.95 })
    );
    pawn.userData.highlight.rotation.x = -Math.PI / 2;
    pawn.userData.highlight.position.y = 0.012;
    pawn.userData.highlight.visible = false;
    pawn.add(pawn.userData.highlight);

    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.34, 0.15, 28), shadowMaterial);
    foot.position.y = 0.075;
    foot.castShadow = true;
    foot.receiveShadow = true;
    pawn.add(foot);

    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.29, 0.42, 28), bodyMaterial);
    body.position.y = 0.34;
    body.castShadow = true;
    pawn.add(body);

    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.205, 0.045, 10, 24), trimMaterial);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.49;
    pawn.add(collar);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.205, 24, 18), bodyMaterial);
    head.position.y = 0.62;
    head.castShadow = true;
    pawn.add(head);

    const basePosition = baseSlots.get(color + ":" + index);
    if (basePosition) {
      pawn.position.copy(basePosition);
      pawn.userData.target.copy(basePosition);
    }
    pawn.visible = false;
    pawnMeshes.set(color + ":" + index, pawn);
    allPawnGroups.push(pawn);
    boardGroup.add(pawn);
  }

  function buildBoardGeometry() {
    const wood = makeMaterial("#956839", 0.67, 0.08);
    const woodEdge = makeMaterial("#754a27", 0.78, 0.02);
    const felt = makeMaterial("#eee9d8", 0.9, 0.01);
    const trackMaterial = makeMaterial("#fffdf4", 0.58, 0.02);
    const safeMaterial = makeMaterial("#ffe7a5", 0.52, 0.04);
    const gold = makeMaterial("#d5a33e", 0.38, 0.18);
    const slotMaterial = makeMaterial("#fff8e7", 0.75, 0.02);

    const baseMaterials = {
      red: makeMaterial("#ed7379"),
      green: makeMaterial("#70c994"),
      yellow: makeMaterial("#f1cf66"),
      blue: makeMaterial("#70a6e7")
    };
    const houseMaterials = {
      red: makeMaterial("#ffd4d4"),
      green: makeMaterial("#d5f3df"),
      yellow: makeMaterial("#fff1bb"),
      blue: makeMaterial("#d7e8ff")
    };
    const laneMaterials = {};
    for (const color of PLAYER_COLORS) laneMaterials[color] = makeMaterial(COLORS[color].hex, 0.5, 0.04);

    addBox(16.1, 0.68, 16.1, woodEdge, 0, -0.39, 0);
    addBox(15.75, 0.22, 15.75, wood, 0, -0.055, 0);
    addBox(15.25, 0.08, 15.25, felt, 0, 0.09, 0);

    for (const color of PLAYER_COLORS) {
      const base = COLORS[color].base;
      const centerX = worldX(base.x + 2.5);
      const centerZ = worldZ(base.y + 2.5);
      addBox(6, 0.075, 6, baseMaterials[color], centerX, 0.15, centerZ);
      addBox(4.2, 0.085, 4.2, houseMaterials[color], centerX, 0.22, centerZ);

      const offsets = [[2, 2], [4, 2], [2, 4], [4, 4]];
      offsets.forEach(([dx, dy], index) => {
        const slotX = worldX(base.x + dx);
        const slotZ = worldZ(base.y + dy);
        const slot = new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.37, 0.055, 32), slotMaterial);
        slot.position.set(slotX, 0.292, slotZ);
        slot.receiveShadow = true;
        boardGroup.add(slot);
        baseSlots.set(color + ":" + index, new THREE.Vector3(slotX, 0.322, slotZ));
      });
    }

    const starts = new Map();
    for (const color of PLAYER_COLORS) starts.set(COLORS[color].start, color);

    PATH.forEach(([x, row], index) => {
      const startColor = starts.get(index);
      const tileMaterial = startColor ? laneMaterials[startColor] : safeIndexes.has(index) ? safeMaterial : trackMaterial;
      addBox(0.94, 0.14, 0.94, tileMaterial, worldX(x), 0.2, worldZ(row), true);
      if (safeIndexes.has(index)) addStar(x, 0.279, row, gold, 0.8);
      const challenge = CHALLENGE_TILES.get(index);
      if (challenge) {
        const challengeMaterial = makeMaterial(challenge.color, 0.38, 0.12);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.065, 10, 28), challengeMaterial);
        ring.rotation.x = Math.PI / 2;
        ring.position.set(worldX(x), 0.31, worldZ(row));
        ring.castShadow = true;
        boardGroup.add(ring);
        const challengeDot = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.09, 24), challengeMaterial);
        challengeDot.position.set(worldX(x), 0.305, worldZ(row));
        challengeDot.castShadow = true;
        boardGroup.add(challengeDot);
      }
    });

    for (const color of PLAYER_COLORS) {
      for (const [x, row] of COLORS[color].lane) {
        addBox(0.94, 0.14, 0.94, laneMaterials[color], worldX(x), 0.2, worldZ(row), true);
      }
    }

    const centerBase = new THREE.Mesh(new THREE.CylinderGeometry(1.13, 1.13, 0.12, 56), gold);
    centerBase.position.set(0, 0.15, 0);
    centerBase.castShadow = true;
    centerBase.receiveShadow = true;
    boardGroup.add(centerBase);

    addGoalTriangle([[-1.02, -1.02], [1.02, -1.02], [0, 0]], laneMaterials.yellow);
    addGoalTriangle([[1.02, -1.02], [1.02, 1.02], [0, 0]], laneMaterials.blue);
    addGoalTriangle([[1.02, 1.02], [-1.02, 1.02], [0, 0]], laneMaterials.red);
    addGoalTriangle([[-1.02, 1.02], [-1.02, -1.02], [0, 0]], laneMaterials.green);

    const goalRing = new THREE.Mesh(new THREE.TorusGeometry(0.47, 0.055, 12, 40), slotMaterial);
    goalRing.rotation.x = Math.PI / 2;
    goalRing.position.set(0, 0.245, 0);
    boardGroup.add(goalRing);
    addStar(7, 0.265, 7, gold, 1.2);
  }

  function initThreeBoard() {
    if (threeReady || threeFailed) return;
    try {
      if (!THREE) throw threeImportError || new Error("Three.js no está disponible.");
      scene = new THREE.Scene();

      camera = new THREE.PerspectiveCamera(36, 1, 0.1, 100);
      camera.position.set(13, 18, 15);
      camera.lookAt(0, 0, 0);

      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.8));
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFShadowMap;
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.05;
      renderer.domElement.setAttribute("aria-label", "Tablero 3D. Arrastra para girar la vista y toca una ficha resaltada para moverla.");
      renderer.domElement.setAttribute("role", "img");
      renderer.domElement.tabIndex = 0;
      renderer.domElement.style.display = "block";
      renderer.domElement.style.width = "100%";
      renderer.domElement.style.height = "100%";
      board.replaceChildren(renderer.domElement);

      const hemisphere = new THREE.HemisphereLight(0xffffff, 0x806b4d, 2.1);
      scene.add(hemisphere);
      const keyLight = new THREE.DirectionalLight(0xfff3da, 2.7);
      keyLight.position.set(-9, 18, 12);
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.left = -12;
      keyLight.shadow.camera.right = 12;
      keyLight.shadow.camera.top = 12;
      keyLight.shadow.camera.bottom = -12;
      scene.add(keyLight);
      const fillLight = new THREE.DirectionalLight(0xcce5ff, 0.7);
      fillLight.position.set(10, 10, -8);
      scene.add(fillLight);

      boardGroup = new THREE.Group();
      scene.add(boardGroup);
      starGeometry = makeStarGeometry();
      buildBoardGeometry();
      for (const color of PLAYER_COLORS) {
        for (let index = 0; index < 4; index++) createPawn(color, index);
      }

      if (OrbitControls) {
        orbitControls = new OrbitControls(camera, renderer.domElement);
        orbitControls.enableDamping = true;
        orbitControls.dampingFactor = 0.075;
        orbitControls.enablePan = false;
        orbitControls.minDistance = 19;
        orbitControls.maxDistance = 32;
        orbitControls.minPolarAngle = 0.42;
        orbitControls.maxPolarAngle = 1.28;
        orbitControls.target.set(0, 0, 0);
        orbitControls.update();
      }

      raycaster = new THREE.Raycaster();
      pointer = new THREE.Vector2();
      attachBoardPointerEvents();

      if (typeof ResizeObserver !== "undefined") {
        resizeObserver = new ResizeObserver(resizeBoard);
        resizeObserver.observe(board);
        if (board.parentElement) resizeObserver.observe(board.parentElement);
      }
      window.addEventListener("resize", resizeBoard);
      resizeBoard();
      renderer.setAnimationLoop(renderThreeFrame);
      threeReady = true;
    } catch (error) {
      threeFailed = true;
      console.error("No se pudo iniciar la escena 3D de Ludo.", error);
      const fallback = document.createElement("div");
      fallback.className = "board-fallback";
      fallback.textContent = "No se pudo abrir el tablero 3D. Revisa la conexión y que el navegador permita WebGL.";
      board.replaceChildren(fallback);
      setMessage("La vista 3D no está disponible; puedes seguir jugando con los botones de fichas.");
    }
  }

  function resizeBoard() {
    if (!renderer || !camera) return;
    const surface = board.parentElement || board;
    const bounds = surface.getBoundingClientRect();
    if (bounds.width < 2 || bounds.height < 2) return;
    renderer.setSize(Math.floor(bounds.width), Math.floor(bounds.height), false);
    camera.aspect = bounds.width / bounds.height;
    camera.updateProjectionMatrix();
  }

  function renderThreeFrame() {
    if (!renderer || !scene || !camera) return;
    if (ui.game.hidden) return;
    if (orbitControls) orbitControls.update();
    const time = performance.now() * 0.001;
    for (const pawn of allPawnGroups) {
      if (!pawn.visible) continue;
      const distance = pawn.position.distanceTo(pawn.userData.target);
      if (distance > 0.006) pawn.position.lerp(pawn.userData.target, 0.23);
      else pawn.position.copy(pawn.userData.target);
      const highlight = pawn.userData.highlight;
      if (highlight.visible) highlight.rotation.z = time * 1.35;
    }
    renderer.render(scene, camera);
  }

  function attachBoardPointerEvents() {
    const canvas = renderer.domElement;
    canvas.addEventListener("pointerdown", (event) => {
      pointerStart = { x: event.clientX, y: event.clientY, id: event.pointerId };
    });
    canvas.addEventListener("pointercancel", () => { pointerStart = null; });
    canvas.addEventListener("pointerup", (event) => {
      if (!pointerStart || pointerStart.id !== event.pointerId) return;
      const distance = Math.hypot(event.clientX - pointerStart.x, event.clientY - pointerStart.y);
      pointerStart = null;
      if (distance > 8 || !game || game.busy || game.winner) return;

      const bounds = canvas.getBoundingClientRect();
      pointer.x = ((event.clientX - bounds.left) / bounds.width) * 2 - 1;
      pointer.y = -((event.clientY - bounds.top) / bounds.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const intersections = raycaster.intersectObjects(allPawnGroups, true);
      for (const intersection of intersections) {
        let object = intersection.object;
        while (object && !object.userData.isPawn) object = object.parent;
        if (object && object.userData.isPawn && object.userData.selectable) {
          choosePiece(object.userData.color, object.userData.pieceIndex);
          return;
        }
      }
    });
  }

  function buildBoard() {
    if (!threeReady && !threeFailed) initThreeBoard();
    resizeBoard();
  }

  function cleanPlayerName(value, fallback) {
    const name = String(value || "").trim().replace(/\s+/g, " ").slice(0, 20);
    return name || fallback;
  }

  function createGame(count, namesByColor = {}) {
    const activeColors = PLAYER_SETS[count] || PLAYER_SETS[4];
    return {
      players: activeColors.map((color) => ({
        color,
        name: cleanPlayerName(namesByColor[color], "Jugador " + colorName(color)),
        pieces: Array.from({ length: 4 }, () => ({ progress: -1 })),
        shield: false,
        skipNextTurn: false
      })),
      turn: 0,
      die: null,
      legal: [],
      busy: false,
      winner: null,
      count
    };
  }

  function currentPlayer() {
    return game.players[game.turn];
  }

  function globalIndex(player, progress) {
    return (COLORS[player.color].start + progress) % PATH.length;
  }

  function legalProgress(piece, roll) {
    if (piece.progress === -1) return roll === 6 ? 0 : null;
    const target = piece.progress + roll;
    return target <= 57 ? target : null;
  }

  function getLegalMoves(player, roll) {
    return player.pieces.flatMap((piece, index) => {
      const target = legalProgress(piece, roll);
      return target === null ? [] : [{ pieceIndex: index, to: target }];
    });
  }

  function setMessage(message) {
    ui.message.textContent = message;
  }

  function colorName(color) {
    return COLORS[color].name;
  }

  function playerLabel(player) {
    return player.name + " · " + colorName(player.color);
  }

  function readLocalPlayerNames() {
    return Object.fromEntries([...ui.playerNameFields.querySelectorAll("input")]
      .map((input) => [input.dataset.color, cleanPlayerName(input.value, "Jugador " + colorName(input.dataset.color))]));
  }

  function renderPlayerNameFields() {
    if (!ui.playerNameFields) return;
    const names = readLocalPlayerNames();
    const colors = PLAYER_SETS[chosenCount] || PLAYER_SETS[4];
    ui.playerNameFields.replaceChildren();
    for (const color of colors) {
      const label = document.createElement("label");
      label.className = "player-name-field";
      label.style.setProperty("--player-color", COLORS[color].hex);
      label.textContent = colorName(color);
      const input = document.createElement("input");
      input.type = "text";
      input.maxLength = 20;
      input.autocomplete = "name";
      input.placeholder = "Nombre del jugador";
      input.value = names[color] || "";
      input.dataset.color = color;
      input.setAttribute("aria-label", "Nombre del jugador " + colorName(color));
      label.append(input);
      ui.playerNameFields.append(label);
    }
  }

  function colorTint(color) {
    const tints = {
      red: "#ffc7c7",
      green: "#c7f1d5",
      yellow: "#fff0b3",
      blue: "#c9e0ff"
    };
    return tints[color];
  }

  function setCurrentTurnMessage(message) {
    ui.turnName.textContent = playerLabel(currentPlayer());
    ui.turnIndicator.style.backgroundColor = COLORS[currentPlayer().color].hex;
    ui.turnIndicator.style.boxShadow = "0 0 0 5px " + colorTint(currentPlayer().color);
    ui.turnSubtitle.textContent = message;
  }

  function setConnectionStatus(message) {
    ui.connectionStatus.textContent = message;
  }

  function isLocalTurn() {
    return !onlineRole || currentPlayer().color === localColor;
  }

  function sendGameState() {
    if (onlineRole !== "host" || !game) return;
    for (const [peerId, dataConnection] of roomConnections) {
      if (!dataConnection.open || !connectionColors.has(peerId)) continue;
      try {
        dataConnection.send({ type: "state", game, count: chosenCount, color: connectionColors.get(peerId) });
      } catch (error) {
        console.error("No se pudo sincronizar la partida online.", error);
        setConnectionStatus("Se perdió la conexión con una persona de la sala.");
      }
    }
  }

  function sendRemoteCommand(command) {
    if (onlineRole !== "guest" || !connection || !connection.open) {
      setMessage("No hay conexión con la sala.");
      return;
    }
    try {
      connection.send({ type: "command", command });
    } catch (error) {
      console.error("No se pudo enviar la jugada online.", error);
      setConnectionStatus("No se pudo enviar la jugada. Revisa la conexión.");
    }
  }

  async function handleRemoteCommand(command, senderColor) {
    if (onlineRole !== "host" || !game || !command || currentPlayer().color !== senderColor ||
        game.busy || game.winner || typeof command.type !== "string") return;
    handlingRemoteCommand = true;
    try {
      if (command.type === "roll") await rollDie();
      else if (command.type === "pass") passTurn();
      else if (command.type === "move" && Number.isInteger(command.pieceIndex)) {
        await choosePiece(senderColor, command.pieceIndex);
      }
    } finally {
      handlingRemoteCommand = false;
    }
  }

  function updateRoomWaitingStatus() {
    const connectedPlayers = 1 + connectionColors.size;
    setConnectionStatus("Sala " + connectedPlayers + "/" + chosenCount + " jugadores. " +
      (connectedPlayers === chosenCount ? "Iniciando partida…" : "Comparte el código para que se unan."));
  }

  function attachPeerConnection(dataConnection, role) {
    if (role === "guest") connection = dataConnection;
    dataConnection.on("open", () => {
      if (role === "host") {
        if (roomConnections.size >= chosenCount - 1 || roomStarted) {
          dataConnection.close();
          return;
        }
        roomConnections.set(dataConnection.peer, dataConnection);
        const availableColors = PLAYER_SETS[chosenCount].filter((color) => color !== "red" &&
          ![...connectionColors.values()].includes(color));
        const assignedColor = availableColors[0];
        if (!assignedColor) {
          roomConnections.delete(dataConnection.peer);
          dataConnection.close();
          return;
        }
        connectionColors.set(dataConnection.peer, assignedColor);
        const guestName = cleanPlayerName(dataConnection.metadata?.name, "Jugador " + colorName(assignedColor));
        onlinePlayerNames.set(assignedColor, guestName);
        dataConnection.send({ type: "welcome", color: assignedColor, count: chosenCount, name: guestName });
        updateRoomWaitingStatus();
        if (connectionColors.size === chosenCount - 1) {
          roomStarted = true;
          onlinePlayerNames.set("red", cleanPlayerName(ui.onlinePlayerName.value, "Anfitrión"));
          startGame(chosenCount, Object.fromEntries(onlinePlayerNames));
        }
      } else {
        setConnectionStatus("Conectado. Esperando a que se complete la sala…");
      }
    });
    dataConnection.on("data", (data) => {
      if (!data || typeof data !== "object") return;
      if (role === "host" && data.type === "command") {
        const senderColor = connectionColors.get(dataConnection.peer);
        if (senderColor) void handleRemoteCommand(data.command, senderColor);
      } else if (role === "guest" && data.type === "welcome" && PLAYER_COLORS.includes(data.color)) {
        localColor = data.color;
        chosenCount = PLAYER_SETS[data.count] ? data.count : 2;
        ui.onlinePlayerName.value = cleanPlayerName(data.name, "Jugador " + colorName(localColor));
        ui.onlineGameStatus.hidden = false;
        ui.onlineGameStatus.textContent = "Online · invitado (" + colorName(localColor) + ")";
      } else if (role === "guest" && data.type === "state" && data.game &&
          Array.isArray(data.game.players) && Number.isInteger(data.game.turn) &&
          data.game.players.length === data.count && data.game.players[data.game.turn] &&
          PLAYER_SETS[data.count] && data.game.players.every((player, index) => player.color === PLAYER_SETS[data.count][index])) {
        game = data.game;
        chosenCount = data.count;
        if (PLAYER_COLORS.includes(data.color)) localColor = data.color;
        ui.setup.hidden = true;
        ui.game.hidden = false;
        ui.onlineGameStatus.hidden = false;
        ui.onlineGameStatus.textContent = "Online · " + playerLabel(game.players.find((item) => item.color === localColor) || game.players[0]);
        ui.die.textContent = game.die ? DIE_GLYPHS[game.die] : "⚀";
        buildBoard();
        renderControls();
      }
    });
    dataConnection.on("close", () => {
      if (role === "guest") {
        if (connection !== dataConnection) return;
        connection = null;
        setConnectionStatus("Se desconectó el anfitrión.");
        if (onlineRole) ui.onlineGameStatus.textContent = "Desconectado";
      } else {
        roomConnections.delete(dataConnection.peer);
        connectionColors.delete(dataConnection.peer);
        if (!roomStarted) updateRoomWaitingStatus();
        else setConnectionStatus("Una persona se desconectó de la sala.");
      }
    });
    dataConnection.on("error", (error) => {
      console.error("Error en la conexión online.", error);
      setConnectionStatus("Error de conexión. Comprueba el código e inténtalo de nuevo.");
    });
  }

  function closeOnlineConnection() {
    onlineRole = null;
    localColor = null;
    roomStarted = false;
    handlingRemoteCommand = false;
    const oldConnection = connection;
    const oldPeer = peer;
    connection = null;
    peer = null;
    roomConnections.clear();
    connectionColors.clear();
    onlinePlayerNames.clear();
    if (oldConnection) oldConnection.close();
    if (oldPeer) oldPeer.destroy();
    ui.createRoom.disabled = false;
    ui.joinRoom.disabled = false;
    ui.start.disabled = false;
    for (const button of ui.countButtons) button.disabled = false;
    ui.onlineGameStatus.hidden = true;
    setConnectionStatus("");
  }

  function createOnlineRoom() {
    if (typeof window.Peer !== "function") {
      setConnectionStatus("No se pudo cargar PeerJS. Revisa tu conexión a internet.");
      return;
    }
    const hostName = String(ui.onlinePlayerName.value || "").trim();
    if (!hostName) {
      setConnectionStatus("Escribe tu nombre antes de crear la sala.");
      ui.onlinePlayerName.focus();
      return;
    }
    closeOnlineConnection();
    onlineRole = "host";
    localColor = "red";
    onlinePlayerNames = new Map([["red", cleanPlayerName(hostName, "Anfitrión")]]);
    roomStarted = false;
    const code = Array.from({ length: 6 }, () => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[Math.floor(Math.random() * 32)]).join("");
    setConnectionStatus("Creando sala para " + chosenCount + " jugadores…");
    ui.createRoom.disabled = true;
    ui.joinRoom.disabled = true;
    ui.start.disabled = true;
    for (const button of ui.countButtons) button.disabled = true;
    try {
      peer = new window.Peer("ludo-" + code);
      peer.on("open", () => {
        setConnectionStatus("Comparte este código: " + code + ". Sala 1/" + chosenCount + " jugadores.");
      });
      peer.on("connection", (incoming) => {
        if (connection) {
          incoming.close();
          return;
        }
        attachPeerConnection(incoming, "host");
      });
      peer.on("error", (error) => {
        console.error("No se pudo crear la sala online.", error);
        setConnectionStatus("No se pudo crear la sala. Inténtalo de nuevo.");
        ui.createRoom.disabled = false;
        ui.joinRoom.disabled = false;
        ui.start.disabled = false;
        for (const button of ui.countButtons) button.disabled = false;
      });
    } catch (error) {
      console.error("No se pudo iniciar PeerJS.", error);
      setConnectionStatus("No se pudo iniciar la sala online.");
      closeOnlineConnection();
    }
  }

  function joinOnlineRoom() {
    if (typeof window.Peer !== "function") {
      setConnectionStatus("No se pudo cargar PeerJS. Revisa tu conexión a internet.");
      return;
    }
    const code = ui.roomCode.value.trim().toUpperCase();
    if (!/^[A-Z0-9]{6}$/.test(code)) {
      setConnectionStatus("Escribe el código de 6 letras o números.");
      return;
    }
    const guestName = String(ui.onlinePlayerName.value || "").trim();
    if (!guestName) {
      setConnectionStatus("Escribe tu nombre antes de unirte.");
      ui.onlinePlayerName.focus();
      return;
    }
    closeOnlineConnection();
    onlineRole = "guest";
    localColor = null;
    setConnectionStatus("Conectando a la sala " + code + "…");
    ui.createRoom.disabled = true;
    ui.joinRoom.disabled = true;
    ui.start.disabled = true;
    for (const button of ui.countButtons) button.disabled = true;
    try {
      peer = new window.Peer();
      peer.on("open", () => {
        connection = peer.connect("ludo-" + code, { reliable: true, metadata: { name: cleanPlayerName(guestName, "Jugador") } });
        attachPeerConnection(connection, "guest");
      });
      peer.on("error", (error) => {
        console.error("No se pudo conectar a la sala online.", error);
        setConnectionStatus("No se pudo conectar. Verifica el código y que la sala siga abierta.");
        ui.createRoom.disabled = false;
        ui.joinRoom.disabled = false;
        ui.start.disabled = false;
        for (const button of ui.countButtons) button.disabled = false;
      });
    } catch (error) {
      console.error("No se pudo iniciar PeerJS.", error);
      setConnectionStatus("No se pudo iniciar la conexión online.");
      closeOnlineConnection();
    }
  }

  function isLegalPiece(color, index) {
    return Boolean(game && game.die !== null && game.legal.some((move) =>
      currentPlayer().color === color && move.pieceIndex === index
    ));
  }

  function piecePosition(player, piece, index, occupancy) {
    let x;
    let row;
    let positionKey;
    const targetY = 0.27;

    if (piece.progress === -1) {
      const basePosition = baseSlots.get(player.color + ":" + index);
      positionKey = "base:" + player.color + ":" + index;
      if (!basePosition) return { target: new THREE.Vector3(), key: positionKey };
      return { target: basePosition.clone(), key: positionKey };
    }

    if (piece.progress <= 51) {
      const pathIndex = globalIndex(player, piece.progress);
      [x, row] = PATH[pathIndex];
      positionKey = "path:" + pathIndex;
    } else {
      const laneIndex = piece.progress - 52;
      [x, row] = COLORS[player.color].lane[laneIndex];
      positionKey = "lane:" + player.color + ":" + laneIndex;
    }

    const stackIndex = occupancy.get(positionKey) || 0;
    occupancy.set(positionKey, stackIndex + 1);
    const offsets = [[0,0],[-0.21,-0.21],[0.21,-0.21],[-0.21,0.21],[0.21,0.21],[0,-0.25],[0,0.25]];
    const offset = offsets[stackIndex % offsets.length];
    return {
      target: new THREE.Vector3(worldX(x) + offset[0], targetY + Math.floor(stackIndex / offsets.length) * 0.22, worldZ(row) + offset[1]),
      key: positionKey
    };
  }

  function renderBoard() {
    if (!threeReady || !game) return;
    const occupancy = new Map();
    const activePlayers = new Map(game.players.map((player) => [player.color, player]));

    for (const color of PLAYER_COLORS) {
      for (let index = 0; index < 4; index++) {
        const pawn = pawnMeshes.get(color + ":" + index);
        if (!pawn) continue;
        const player = activePlayers.get(color);
        if (!player) {
          pawn.visible = false;
          pawn.userData.selectable = false;
          pawn.userData.highlight.visible = false;
          continue;
        }
        pawn.visible = true;
        const piece = player.pieces[index];
        const position = piecePosition(player, piece, index, occupancy);
        pawn.userData.target.copy(position.target);
        const selectable = isLocalTurn() && !game.busy && !game.winner && isLegalPiece(color, index);
        pawn.userData.selectable = selectable;
        pawn.userData.highlight.visible = selectable;
      }
    }
  }

  function renderPlayers() {
    ui.players.replaceChildren();
    for (const player of game.players) {
      const row = document.createElement("li");
      row.className = "player-row" + (player === currentPlayer() && !game.winner ? " active" : "");
      row.style.setProperty("--player-color", COLORS[player.color].hex);
      const dot = document.createElement("span");
      dot.className = "player-dot";
      dot.setAttribute("aria-hidden", "true");
      const name = document.createElement("span");
      name.className = "player-name";
      name.textContent = player.name;
      const colorLabel = document.createElement("small");
      colorLabel.className = "player-color-label";
      colorLabel.textContent = colorName(player.color);
      name.append(colorLabel);
      const stats = document.createElement("span");
      stats.className = "player-stats";
      const home = player.pieces.filter((piece) => piece.progress === -1).length;
      const finish = player.pieces.filter((piece) => piece.progress === 57).length;
      stats.textContent = home + " base · " + finish + " meta" +
        (player.shield ? " · 🛡️" : "") +
        (player.skipNextTurn ? " · ⏸️ pierde turno" : "");
      if (player === currentPlayer() && !game.winner) {
        const badge = document.createElement("span");
        badge.className = "player-turn";
        badge.textContent = "TURNO";
        name.append(badge);
      }
      row.append(dot, name, stats);
      ui.players.append(row);
    }
    ui.playerCount.textContent = game.players.length + (game.players.length === 1 ? " jugador" : " jugadores");
  }

  function renderControls() {
    const player = currentPlayer();
    ui.newGame.disabled = onlineRole === "guest";
    ui.changePlayers.disabled = onlineRole === "guest";
    ui.moves.replaceChildren();
    ui.moves.hidden = true;
    ui.turnName.textContent = playerLabel(player);
    ui.turnIndicator.style.backgroundColor = COLORS[player.color].hex;
    ui.turnIndicator.style.boxShadow = "0 0 0 5px " + colorTint(player.color);

    if (game.winner) {
      const winner = game.players.find((item) => item.color === game.winner);
      const winnerName = winner ? playerLabel(winner) : colorName(game.winner);
      ui.turnSubtitle.textContent = winnerName + " ganó la partida.";
      ui.message.textContent = "🏆 ¡" + winnerName + " llevó sus cuatro fichas a la meta!";
      ui.roll.disabled = true;
      ui.pass.disabled = true;
    } else if (game.busy) {
      ui.turnSubtitle.textContent = "La ficha está avanzando…";
      ui.roll.disabled = true;
      ui.pass.disabled = true;
    } else if (game.die === null) {
      ui.turnSubtitle.textContent = "Tira el dado para empezar.";
      ui.roll.disabled = false;
      ui.roll.textContent = "🎲 Tirar dado";
      ui.pass.disabled = true;
    } else if (game.legal.length === 0) {
      ui.turnSubtitle.textContent = "No hay fichas que puedan avanzar.";
      ui.roll.disabled = true;
      ui.pass.disabled = false;
      ui.roll.textContent = "🎲 Tirar dado";
    } else {
      ui.turnSubtitle.textContent = "Salió " + game.die + ". Elige una ficha.";
      ui.roll.disabled = true;
      ui.roll.textContent = "🎲 Dado: " + game.die;
      ui.pass.disabled = true;
      for (const move of game.legal) {
        const choice = document.createElement("button");
        choice.type = "button";
        choice.className = "move-choice";
        choice.style.setProperty("--player-color", COLORS[player.color].hex);
        choice.textContent = "Ficha " + (move.pieceIndex + 1) + (player.pieces[move.pieceIndex].progress === -1 ? " · base" : "");
        choice.setAttribute("aria-label", "Mover ficha " + (move.pieceIndex + 1) + " de " + colorName(player.color));
        choice.addEventListener("click", () => choosePiece(player.color, move.pieceIndex));
        ui.moves.append(choice);
      }
      ui.moves.hidden = false;
    }

    renderPlayers();
    renderBoard();
    if (onlineRole && !isLocalTurn()) {
      ui.roll.disabled = true;
      ui.pass.disabled = true;
      for (const choice of ui.moves.querySelectorAll("button")) choice.disabled = true;
      if (!game.winner) ui.turnSubtitle.textContent = "Esperando la jugada de " + colorName(player.color) + "…";
    }
    sendGameState();
  }

  function startGame(count, namesByColor = readLocalPlayerNames()) {
    gameEpoch++;
    chosenCount = count;
    game = createGame(count, namesByColor);
    ui.setup.hidden = true;
    ui.game.hidden = false;
    ui.onlineGameStatus.hidden = !onlineRole;
    ui.onlineGameStatus.textContent = onlineRole === "host" ? "Online · " + playerLabel(game.players[0]) : "Online";
    ui.newGame.disabled = onlineRole === "guest";
    ui.changePlayers.disabled = onlineRole === "guest";
    ui.die.textContent = "⚀";
    ui.die.classList.remove("rolling");
    buildBoard();
    window.requestAnimationFrame(() => {
      resizeBoard();
      window.requestAnimationFrame(resizeBoard);
    });
    setMessage(threeFailed
      ? "La vista 3D no está disponible; puedes seguir jugando con los botones de fichas."
      : "Turno de " + playerLabel(currentPlayer()) + ". Tira el dado.");
    renderControls();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function advanceTurn(prefix = "") {
    const skipped = [];
    for (let attempts = 0; attempts < game.players.length; attempts++) {
      game.turn = (game.turn + 1) % game.players.length;
      const nextPlayer = currentPlayer();
      if (nextPlayer.skipNextTurn) {
        nextPlayer.skipNextTurn = false;
        skipped.push(colorName(nextPlayer.color));
      } else {
        break;
      }
    }
    game.die = null;
    game.legal = [];
    setMessage((prefix ? prefix + " " : "") + (skipped.length
      ? skipped.join(" y ") + " pierde" + (skipped.length === 1 ? "" : "n") + " el turno. Ahora juega " + colorName(currentPlayer().color) + "."
      : "Turno de " + colorName(currentPlayer().color) + ". Tira el dado."));
    renderControls();
  }

  async function rollDie() {
    if (onlineRole === "guest" && !handlingRemoteCommand) {
      sendRemoteCommand({ type: "roll" });
      return;
    }
    if (!game || game.busy || game.winner || game.die !== null) return;
    const epoch = gameEpoch;
    game.busy = true;
    ui.die.classList.remove("rolling");
    void ui.die.offsetWidth;
    ui.die.classList.add("rolling");
    ui.roll.disabled = true;
    ui.pass.disabled = true;
    ui.turnSubtitle.textContent = "El dado está rodando…";
    setMessage("El dado está rodando…");
    sendGameState();
    await wait(650);
    if (epoch !== gameEpoch || !game || game.winner) return;
    const value = 1 + Math.floor(Math.random() * 6);
    ui.die.textContent = DIE_GLYPHS[value];
    game.busy = false;
    game.die = value;
    game.legal = getLegalMoves(currentPlayer(), value);
    if (game.legal.length === 0) {
      setMessage(value === 6
        ? "Salió 6, pero no hay jugadas posibles. Pasa para volver a tirar."
        : "Salió " + value + ". No tienes jugadas posibles: pasa el turno.");
    } else if (game.legal.length > 1) {
      setMessage("Salió " + value + ". Elige una de las fichas que parpadean en el tablero.");
    } else {
      setMessage("Salió " + value + ". Elige la ficha que parpadea en el tablero.");
    }
    renderControls();
  }

  function askMathChallenge(index) {
    const challenge = CHALLENGE_TILES.get(index);
    if (!challenge) return Promise.resolve(true);

    const sample = chooseMathQuestion();
    ui.mathEffectLabel.textContent = "CASILLA " + challenge.name.toUpperCase() + " · NIVEL " + sample.level.toUpperCase();
    ui.mathEffectDescription.textContent = challenge.description;
    ui.mathQuestion.textContent = sample.topic + ": " + sample.question;
    ui.mathFeedback.textContent = "";
    ui.mathAnswers.replaceChildren();

    return new Promise((resolve) => {
      for (const answer of sample.answers) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "math-answer";
        button.textContent = answer;
        button.addEventListener("click", async () => {
          if (button.disabled) return;
          const correct = answer === sample.correct;
          for (const answerButton of ui.mathAnswers.querySelectorAll("button")) {
            answerButton.disabled = true;
            if (answerButton.textContent === sample.correct) answerButton.classList.add("correct");
          }
          button.classList.add(correct ? "correct" : "wrong");
          ui.mathFeedback.textContent = correct
            ? "¡Correcto! El efecto se activará."
            : "Respuesta incorrecta. Pierdes tu siguiente turno.";
          await wait(850);
          ui.mathModal.hidden = true;
          resolve(correct);
        });
        ui.mathAnswers.append(button);
      }
      ui.mathModal.hidden = false;
      ui.mathAnswers.querySelector("button")?.focus();
    });
  }

  async function applyChallengeEffect(player, piece, index) {
    const challenge = CHALLENGE_TILES.get(index);
    if (!challenge) return;
    const correct = await askMathChallenge(index);

    if (!correct) player.skipNextTurn = true;

    if (challenge.type === "shield") {
      if (correct) player.shield = true;
    } else if (challenge.type === "advance") {
      if (correct) {
        const amount = index === 32 ? 3 : index === 41 ? 1 : 2;
        piece.progress = Math.min(57, piece.progress + amount);
      }
    } else if (challenge.type === "back") {
      if (index === 14 && correct) piece.progress = Math.max(0, piece.progress - 2);
      if (index === 41 && !correct) piece.progress = Math.max(0, piece.progress - 1);
      if (index === 41 && correct) piece.progress = Math.min(57, piece.progress + 1);
      if (index === 44 && correct) piece.progress = Math.min(57, piece.progress + 1);
      if (index === 44 && !correct) piece.progress = Math.max(0, piece.progress - 2);
    }

    renderBoard();
  }

  async function choosePiece(color, pieceIndex) {
    if (onlineRole === "guest" && !handlingRemoteCommand) {
      sendRemoteCommand({ type: "move", pieceIndex });
      return;
    }
    if (!game || game.busy || game.winner || !isLegalPiece(color, pieceIndex)) return;
    const epoch = gameEpoch;
    const player = currentPlayer();
    const piece = player.pieces[pieceIndex];
    const roll = game.die;
    const move = game.legal.find((option) => option.pieceIndex === pieceIndex);
    if (!move) return;

    game.busy = true;
    const start = piece.progress;
    ui.message.textContent = start === -1 ? colorName(color) + " saca la ficha " + (pieceIndex + 1) + "." : colorName(color) + " avanza " + roll + " casillas.";
    renderControls();

    if (start === -1) {
      piece.progress = 0;
      renderBoard();
      sendGameState();
      await wait(260);
      if (epoch !== gameEpoch) return;
    } else {
      for (let progress = start + 1; progress <= move.to; progress++) {
        piece.progress = progress;
        renderBoard();
        sendGameState();
        await wait(115);
        if (epoch !== gameEpoch) return;
      }
    }

    let captured = 0;
    if (piece.progress <= 51) {
      const landedIndex = globalIndex(player, piece.progress);
      if (!safeIndexes.has(landedIndex)) {
        for (const opponent of game.players) {
          if (opponent === player) continue;
          for (const otherPiece of opponent.pieces) {
            if (otherPiece.progress >= 0 && otherPiece.progress <= 51 && globalIndex(opponent, otherPiece.progress) === landedIndex) {
                if (opponent.shield) {
                  opponent.shield = false;
                } else {
                  otherPiece.progress = -1;
                  captured++;
                }
            }
          }
        }
      }
    }

    if (piece.progress >= 0 && piece.progress <= 51) {
      const landedIndex = globalIndex(player, piece.progress);
      await applyChallengeEffect(player, piece, landedIndex);
    }

    const reachedFinish = piece.progress === 57;
    const won = player.pieces.every((item) => item.progress === 57);
    game.die = null;
    game.legal = [];
    game.busy = false;

    if (won) {
      game.winner = player.color;
      setMessage("🏆 ¡" + colorName(player.color) + " ganó la partida!");
      setCurrentTurnMessage("¡Victoria!");
    } else if (roll === 6 && !player.skipNextTurn) {
      setMessage(captured > 0
        ? "¡Capturaste " + captured + " ficha" + (captured === 1 ? "" : "s") + "! Como salió 6, vuelves a tirar."
        : reachedFinish
          ? "¡Una ficha llegó a la meta! Como salió 6, vuelves a tirar."
          : "¡Salió 6! Vuelves a tirar.");
    } else {
      let result = "";
      if (captured > 0) result = " ¡Capturaste " + captured + " ficha" + (captured === 1 ? "" : "s") + "!";
      if (reachedFinish) result += " ¡Una ficha llegó a la meta!";
      advanceTurn(result.trim());
    }
    renderControls();
  }

  function passTurn() {
    if (onlineRole === "guest" && !handlingRemoteCommand) {
      sendRemoteCommand({ type: "pass" });
      return;
    }
    if (!game || game.busy || game.winner || game.die === null || game.legal.length > 0) return;
    const rolledSix = game.die === 6;
    game.die = null;
    game.legal = [];
    if (rolledSix) {
      setMessage("No había jugadas posibles. Como salió 6, vuelve a tirar.");
      renderControls();
      return;
    }
    advanceTurn();
  }

  function updateCountChoices() {
    for (const button of ui.countButtons) {
      button.setAttribute("aria-pressed", Number(button.dataset.count) === chosenCount ? "true" : "false");
    }
    renderPlayerNameFields();
  }

  function showSetup() {
    closeOnlineConnection();
    gameEpoch++;
    game = null;
    if (ui.die) {
      ui.die.classList.remove("rolling");
      ui.die.textContent = "⚀";
    }
    ui.roll.disabled = false;
    ui.pass.disabled = true;
    ui.moves.hidden = true;
    ui.moves.replaceChildren();
    ui.game.hidden = true;
    ui.setup.hidden = false;
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  for (const button of ui.countButtons) {
    button.addEventListener("click", () => {
      chosenCount = Number(button.dataset.count);
      updateCountChoices();
    });
  }
  ui.start.addEventListener("click", () => {
    const names = readLocalPlayerNames();
    closeOnlineConnection();
    startGame(chosenCount, names);
  });
  ui.createRoom.addEventListener("click", createOnlineRoom);
  ui.joinRoom.addEventListener("click", joinOnlineRoom);
  ui.roll.addEventListener("click", rollDie);
  ui.pass.addEventListener("click", passTurn);
  ui.newGame.addEventListener("click", () => startGame(game ? game.count : chosenCount,
    game ? Object.fromEntries(game.players.map((player) => [player.color, player.name])) : readLocalPlayerNames()));
  ui.changePlayers.addEventListener("click", showSetup);
  buildBoard();
  updateCountChoices();
  ui.start.disabled = false;
  ui.createRoom.disabled = false;
  ui.joinRoom.disabled = false;
  setConnectionStatus("");
})();
