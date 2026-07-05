const PLAYABLE_RANKS = ["1", "2", "3", "4", "5", "6", "7", "J", "Q", "K"];
const DOG_RANKS = ["8", "9", "10"];
const SUITS = [
  { id: "corazones-rojos", name: "corazones rojos", visualClass: "hearts-red" },
  { id: "corazones-negros", name: "corazones negros", visualClass: "hearts-black" },
  { id: "trebol", name: "trebol", visualClass: "clubs-yellow" },
  { id: "diamante", name: "diamante", visualClass: "diamonds-green" },
];
const CAPTURE_SEQUENCE = ["1", "2", "3", "4", "5", "6", "7", "J", "Q", "K"];
const BOT_NAMES = [
  "Juan",
  "Maria",
  "Cristian",
  "Elbis",
  "El chonguero",
  "El ciego malbado",
  "El desovediente",
  "Tu papi",
  "El papi de las nenas",
  "El despeinador de las cotoras",
  "El fucil",
  "El chupa cabras",
  "El bampiro",
  "Jaws",
  "NVDA",
];
const SOUND_FILES = {
  intro: "sounds/inicio.juego.ogg",
  play: "sounds/arrojar.carta.ogg",
  capture: "sounds/llevaste.carta.ogg",
  fall: "sounds/caida.ogg",
  points: "sounds/llevaste-carta.ogg",
  error: "sounds/error.lanzamiento.ogg",
  win: "sounds/ganaste.ogg",
};

const game = {
  cleanFallPoints: 2,
  deck: [],
  dogs: [],
  jokers: [],
  players: [],
  teams: [
    { id: 0, name: "Pareja 1", points: 0, carton: [], consecutiveFallsAgainst: 0 },
    { id: 1, name: "Pareja 2", points: 0, carton: [], consecutiveFallsAgainst: 0 },
  ],
  table: [],
  currentPlayerIndex: 0,
  dealerIndex: 0,
  handNumber: 0,
  lastNotice: "",
  history: [],
  lastPlay: null,
  finished: false,
  botTimer: null,
  soundsEnabled: true,
  audioContext: null,
  soundElements: {},
};

const setupScreen = document.querySelector("#setupScreen");
const gameScreen = document.querySelector("#gameScreen");
const setupForm = document.querySelector("#setupForm");
const setupMessage = document.querySelector("#setupMessage");
const playerNameInput = document.querySelector("#playerName");
const scoreText = document.querySelector("#scoreText");
const liveNotice = document.querySelector("#liveNotice");
const tableCards = document.querySelector("#tableCards");
const humanHand = document.querySelector("#humanHand");
const visibleHistoryList = document.querySelector("#visibleHistoryList");
const historyButton = document.querySelector("#historyButton");
const soundButton = document.querySelector("#soundButton");
const newGameButton = document.querySelector("#newGameButton");
const historyDialog = document.querySelector("#historyDialog");
const historyList = document.querySelector("#historyList");

setupForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const humanName = playerNameInput.value.trim().replace(/\s+/g, " ");

  if (!humanName) {
    setupMessage.textContent = "Escribe tu nombre para empezar.";
    return;
  }

  if (/\d/.test(humanName)) {
    setupMessage.textContent = "El nombre no puede tener numeros.";
    playerNameInput.focus();
    return;
  }

  game.cleanFallPoints = Number(new FormData(setupForm).get("cleanFallPoints"));
  unlockAudio();
  startGame(humanName);
});

playerNameInput.addEventListener("input", () => {
  playerNameInput.value = playerNameInput.value.replace(/\d/g, "");
});

historyButton.addEventListener("click", openHistory);
soundButton.addEventListener("click", toggleSounds);
newGameButton.addEventListener("click", () => {
  clearTimeout(game.botTimer);
  setupScreen.classList.remove("hidden");
  gameScreen.classList.add("hidden");
  playerNameInput.focus();
  playIntroSound();
});

document.addEventListener("pointerdown", activateSoundOnInteraction, { once: true });
document.addEventListener("keydown", activateSoundOnInteraction, { once: true });
window.addEventListener("load", () => {
  prepareFileSounds();
  playIntroSound();
});

function startGame(humanName) {
  clearTimeout(game.botTimer);
  stopIntroSound();
  game.deck = shuffle(createDeck());
  game.dogs = createDogs();
  game.jokers = createJokers();
  game.table = [];
  game.handNumber = 0;
  game.lastNotice = "";
  game.history = [];
  game.lastPlay = null;
  game.finished = false;
  game.teams = [
    { id: 0, name: "Pareja 1", points: 0, carton: [], consecutiveFallsAgainst: 0 },
    { id: 1, name: "Pareja 2", points: 0, carton: [], consecutiveFallsAgainst: 0 },
  ];

  const botNames = pickBotNames(humanName, 3);
  const names = [humanName, ...botNames].sort((a, b) => a.localeCompare(b, "es"));
  game.players = names.map((name, index) => ({
    id: index,
    name,
    isHuman: name === humanName,
    teamId: index % 2,
    hand: [],
  }));
  updateTeamNames();
  game.currentPlayerIndex = 0;
  game.dealerIndex = previousPlayerIndex(game.currentPlayerIndex);

  setupScreen.classList.add("hidden");
  gameScreen.classList.remove("hidden");
  dealNewHand();
  announce(`Partida iniciada. Reparte ${dealerPlayer().name}. Empieza ${currentPlayer().name} por orden alfabetico.`);
  render();
  runBotIfNeeded();
}

function createDeck() {
  let cardIndex = 0;
  return SUITS.flatMap((suit) =>
    PLAYABLE_RANKS.map((rank) => ({
      id: `${rank}-${suit.id}-${cardIndex++}`,
      rank,
      suit: suit.name,
      visualClass: suit.visualClass,
      label: `${rankLabel(rank)} de ${suit.name}`,
      numericValue: numericValue(rank),
    }))
  );
}

function createDogs() {
  return SUITS.flatMap((suit) =>
    DOG_RANKS.map((rank) => ({
      id: `perro-${rank}-${suit.id}`,
      rank,
      suit: suit.name,
      visualClass: suit.visualClass,
      label: `perro ${rank} de ${suit.name}`,
      isDog: true,
    }))
  );
}

function createJokers() {
  return [
    { id: "joker-amarillo", rank: "Joker", suit: "amarillo", label: "Joker amarillo" },
    { id: "joker-rojo", rank: "Joker", suit: "rojo", label: "Joker rojo" },
  ];
}

function rankLabel(rank) {
  return rank === "1" ? "as" : rank;
}

function numericValue(rank) {
  if (/^\d+$/.test(rank)) return Number(rank);
  return null;
}

function shuffle(cards) {
  const copy = [...cards];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function pickBotNames(humanName, amount) {
  const normalizedHumanName = normalizeName(humanName);
  const availableNames = BOT_NAMES.filter((name) => normalizeName(name) !== normalizedHumanName);
  return shuffle(availableNames).slice(0, amount);
}

function normalizeName(name) {
  return name.trim().toLocaleLowerCase("es");
}

function dealNewHand() {
  game.handNumber += 1;
  for (const player of game.players) {
    player.hand = game.deck.splice(0, 5);
  }
  checkRondas();
}

function checkRondas() {
  for (const player of game.players) {
    const counts = countByRank(player.hand);
    for (const [rank, count] of Object.entries(counts)) {
      if (count === 4) {
        const team = game.teams[player.teamId];
        team.points = 40;
        finishGame(`${player.name} tiene cuatro cartas iguales. ${team.name} gana la partida directamente.`);
        return;
      }
      if (count === 3) {
        addPoints(player.teamId, 10, `${player.name} tiene ronda.`);
      }
    }
  }
}

function countByRank(cards) {
  return cards.reduce((acc, card) => {
    acc[card.rank] = (acc[card.rank] || 0) + 1;
    return acc;
  }, {});
}

function render() {
  const player = currentPlayer();
  scoreText.textContent = `Puntos: ${teamName(0)} ${game.teams[0].points}, ${teamName(1)} ${game.teams[1].points}.`;
  liveNotice.textContent = game.lastNotice;

  tableCards.innerHTML = "";
  if (game.table.length === 0) {
    tableCards.append(emptyText("La mesa esta vacia."));
  } else {
    game.table.forEach((card, index) => {
      const item = document.createElement("div");
      item.className = `table-card ${card.visualClass}`;
      item.setAttribute("aria-label", index < game.table.length - 1 ? `${card.label},` : card.label);
      appendCardVisual(item, card, index < game.table.length - 1);
      tableCards.append(item);
    });
  }

  const human = humanPlayer();
  humanHand.innerHTML = "";
  for (const card of human.hand) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `card-button ${card.visualClass}`;
    button.setAttribute("aria-label", card.label);
    appendCardVisual(button, card, false);
    button.addEventListener("click", () => playHumanCard(card.id));
    humanHand.append(button);
  }

  if (human.hand.length === 0) {
    humanHand.append(emptyText("No tienes cartas en este momento."));
  }

  renderVisibleHistory();
  keepFocusOnHumanCards();
}

function emptyText(text) {
  const item = document.createElement("p");
  item.className = "hint";
  item.textContent = text;
  return item;
}

function appendCardVisual(element, card, includeComma) {
  const symbol = document.createElement("span");
  symbol.className = "card-symbol";
  symbol.setAttribute("aria-hidden", "true");
  symbol.textContent = suitSymbol(card.visualClass);

  const label = document.createElement("span");
  label.className = "card-label";
  label.textContent = includeComma ? `${card.label}, ` : card.label;

  element.append(symbol, label);
}

function suitSymbol(visualClass) {
  const symbols = {
    "hearts-red": "♥",
    "hearts-black": "♥",
    "diamonds-green": "♦",
    "clubs-yellow": "♣",
  };
  return symbols[visualClass] || "";
}

function currentPlayer() {
  return game.players[game.currentPlayerIndex];
}

function dealerPlayer() {
  return game.players[game.dealerIndex];
}

function humanPlayer() {
  return game.players.find((player) => player.isHuman);
}

function playHumanCard(cardId) {
  if (game.finished) return;
  const human = humanPlayer();

  if (currentPlayer().id !== human.id) {
    const otherTeamId = 1 - human.teamId;
    addPoints(otherTeamId, 10, `${human.name} lanzo sin ser su turno.`);
    playSound("error");
    announce(`${human.name} intento lanzar sin ser su turno. ${teamName(otherTeamId)} recibe 10 puntos.`);
    render();
    checkWinner();
    return;
  }

  playCard(human, cardId);
}

function runBotIfNeeded() {
  clearTimeout(game.botTimer);
  if (game.finished || currentPlayer().isHuman) return;

  game.botTimer = setTimeout(() => {
    const bot = currentPlayer();
    const card = chooseBotCard(bot);
    playCard(bot, card.id);
  }, 2000);
}

function chooseBotCard(bot) {
  const winningCard = bot.hand.find((card) => findCapture(card).cards.length > 0);
  return winningCard || bot.hand[0];
}

function playCard(player, cardId) {
  const card = removeCardFromHand(player, cardId);
  if (!card) return;

  const capture = findCapture(card);
  const opposingTeamId = 1 - player.teamId;
  let notice = `${player.name} lanzo ${card.label}.`;

  if (capture.cards.length > 0) {
    const captured = [...capture.cards, card];
    game.table = game.table.filter((tableCard) => !capture.cards.some((taken) => taken.id === tableCard.id));
    game.teams[player.teamId].carton.push(...captured);
    const isClean = game.table.length === 0;
    notice += ` Se lleva ${captured.map((taken) => taken.label).join(", ")}.`;
    playSound("capture");

    if (isFall(player, card, capture.cards)) {
      playSound("fall");
      const points = isClean ? game.cleanFallPoints : 2;
      addPoints(player.teamId, points, `${player.name} hizo caida${isClean ? " y limpia" : ""}.`);
      game.teams[opposingTeamId].consecutiveFallsAgainst += 1;
      game.teams[player.teamId].consecutiveFallsAgainst = 0;
      notice += ` Caida${isClean ? " y limpia" : ""}: ${points} puntos.`;
      if (game.teams[opposingTeamId].consecutiveFallsAgainst >= 3) {
        finishGame(`${teamName(opposingTeamId)} recibio tres caidas consecutivas. ${teamName(player.teamId)} gana.`);
        return;
      }
    } else {
      game.teams[0].consecutiveFallsAgainst = 0;
      game.teams[1].consecutiveFallsAgainst = 0;
      if (isClean) {
        addPoints(player.teamId, 2, `${player.name} hizo limpia.`);
        notice += " Limpia: 2 puntos.";
      }
    }
  } else {
    game.table.unshift(card);
    notice += " No se llevo cartas; queda en la mesa.";
    playSound("play");
  }

  game.lastPlay = { playerId: player.id, teamId: player.teamId, card };
  announce(notice);
  advanceTurn();
  checkHandEnd();
  render();
  checkWinner();
  runBotIfNeeded();
}

function removeCardFromHand(player, cardId) {
  const index = player.hand.findIndex((card) => card.id === cardId);
  if (index === -1) return null;
  return player.hand.splice(index, 1)[0];
}

function findCapture(playedCard) {
  const sequence = findSpecialSequence(playedCard);
  if (sequence.length > 0) return { reason: "sequence", cards: sequence };

  const sameRank = game.table.filter((card) => card.rank === playedCard.rank);
  if (sameRank.length > 0) return { reason: "same-rank", cards: sameRank };

  const sumCards = findSumCapture(playedCard);
  return { reason: "sum", cards: sumCards };
}

function findSpecialSequence(playedCard) {
  const start = CAPTURE_SEQUENCE.indexOf(playedCard.rank);
  if (start === -1) return [];

  const captured = [];
  for (let index = start; index < CAPTURE_SEQUENCE.length; index += 1) {
    const rank = CAPTURE_SEQUENCE[index];
    const match = game.table.find((card) => card.rank === rank && !captured.includes(card));
    if (!match) break;
    captured.push(match);
  }
  return captured;
}

function findSumCapture(playedCard) {
  if (!playedCard.numericValue) return [];
  const numericCards = game.table.filter((card) => card.numericValue);
  const result = [];

  function search(startIndex, sum, chosen) {
    if (sum === playedCard.numericValue) {
      result.push(...chosen);
      return true;
    }
    if (sum > playedCard.numericValue) return false;
    for (let i = startIndex; i < numericCards.length; i += 1) {
      if (search(i + 1, sum + numericCards[i].numericValue, [...chosen, numericCards[i]])) {
        return true;
      }
    }
    return false;
  }

  search(0, 0, []);
  return result;
}

function isFall(player, playedCard, capturedCards) {
  if (!game.lastPlay) return false;
  const lastCardIsOnTable = capturedCards.some((card) => card.id === game.lastPlay.card.id);
  const isOpponent = game.lastPlay.teamId !== player.teamId;
  return lastCardIsOnTable && isOpponent && playedCard.rank === game.lastPlay.card.rank;
}

function advanceTurn() {
  game.currentPlayerIndex = (game.currentPlayerIndex + 1) % game.players.length;
}

function nextPlayerIndex(index) {
  return (index + 1) % game.players.length;
}

function previousPlayerIndex(index) {
  return (index - 1 + game.players.length) % game.players.length;
}

function checkHandEnd() {
  if (game.players.some((player) => player.hand.length > 0)) return;

  if (game.deck.length >= 20) {
    dealNewHand();
    announce(`${game.lastNotice} Nueva mano repartida.`);
  } else {
    scoreCarton();
    if (checkWinner()) return;
    resetMesaState();
    startNextRound();
  }
}

function startNextRound() {
  const previousNotice = game.lastNotice;
  game.deck = shuffle(createDeck());
  game.dealerIndex = nextPlayerIndex(game.dealerIndex);
  game.currentPlayerIndex = nextPlayerIndex(game.dealerIndex);
  dealNewHand();
  announce(`${previousNotice} Se jugaron las 40 cartas. Ahora reparte ${dealerPlayer().name} y empieza ${currentPlayer().name}. Se mezcla de nuevo y continua la partida hasta llegar a 40 puntos.`);
}

function resetMesaState() {
  game.table = [];
  game.lastPlay = null;
  for (const team of game.teams) {
    team.carton = [];
    team.consecutiveFallsAgainst = 0;
  }
}

function scoreCarton() {
  for (const team of game.teams) {
    if (team.points >= 38) continue;
    const count = team.carton.length;
    if (count >= 20) {
      const points = 6 + (count - 20) * 2;
      addPoints(team.id, points, `${team.name} suma ${points} puntos por carton de ${count} cartas.`);
    }
  }
}

function addPoints(teamId, points, reason) {
  const team = game.teams[teamId];
  team.points += points;
  playSound("points");
  pushHistory(`${reason} ${team.name} recibe ${points} puntos. Total: ${team.points}.`);
}

function checkWinner() {
  const winner = game.teams.find((team) => team.points >= 40);
  if (!winner) return false;
  const loser = game.teams.find((team) => team.id !== winner.id);
  const doublePayment = loser && loser.points <= 10 ? ` ${loser.name} no salio del 10 y paga el doble.` : "";
  finishGame(`${winner.name} llego a ${winner.points} puntos y gana la partida.${doublePayment}`);
  return true;
}

function finishGame(text) {
  game.finished = true;
  playSound("win");
  announce(text);
  render();
}

function announce(text) {
  game.lastNotice = text;
  pushHistory(text);
  liveNotice.textContent = text;
}

function pushHistory(text) {
  game.history.push(text);
  renderVisibleHistory();
}

function openHistory() {
  historyList.innerHTML = "";
  for (const item of game.history) {
    const row = document.createElement("p");
    row.textContent = item;
    historyList.append(row);
  }
  historyDialog.showModal();
}

function renderVisibleHistory() {
  visibleHistoryList.innerHTML = "";
  for (const item of game.history) {
    const row = document.createElement("p");
    row.textContent = item;
    visibleHistoryList.append(row);
  }
}

function keepFocusOnHumanCards() {
  if (game.finished || !currentPlayer().isHuman) return;
  const activeElement = document.activeElement;
  const alreadyInsideHand = activeElement && humanHand.contains(activeElement);
  if (alreadyInsideHand) return;

  const firstCardButton = humanHand.querySelector("button");
  if (!firstCardButton) return;
  window.setTimeout(() => {
    firstCardButton.focus({ preventScroll: true });
  }, 0);
}

function teamName(teamId) {
  return game.teams[teamId].name;
}

function updateTeamNames() {
  for (const team of game.teams) {
    const members = game.players
      .filter((player) => player.teamId === team.id)
      .map((player) => player.name);
    team.name = `Grupo de ${members.join(" y ")}`;
  }
}

function toggleSounds() {
  game.soundsEnabled = !game.soundsEnabled;
  soundButton.textContent = game.soundsEnabled ? "Desactivar audio del juego" : "Activar audio del juego";
  if (game.soundsEnabled) {
    unlockAudio();
    if (setupScreen.classList.contains("hidden")) {
      playSound("points");
    } else {
      playIntroSound();
    }
    announce("Sonidos activados.");
  } else {
    stopIntroSound();
    stopAllFileSounds();
    announce("Sonidos desactivados.");
  }
}

function prepareFileSounds() {
  for (const [type, src] of Object.entries(SOUND_FILES)) {
    if (game.soundElements[type]) continue;
    const audio = new Audio(src);
    audio.preload = "auto";
    game.soundElements[type] = audio;
  }
}

function playIntroSound() {
  if (!game.soundsEnabled) return;
  prepareFileSounds();
  const audio = game.soundElements.intro;
  if (!audio) return;
  audio.loop = true;
  audio.currentTime = 0;
  audio.play().catch(() => {
    setupMessage.textContent = "Presiona cualquier tecla o toca la pantalla para activar el sonido de inicio.";
  });
}

function stopIntroSound() {
  const audio = game.soundElements.intro;
  if (!audio) return;
  audio.pause();
  audio.currentTime = 0;
}

function stopAllFileSounds() {
  for (const audio of Object.values(game.soundElements)) {
    audio.pause();
    audio.currentTime = 0;
  }
}

function activateSoundOnInteraction() {
  unlockAudio();
  if (!setupScreen.classList.contains("hidden")) {
    playIntroSound();
  }
}

function unlockAudio() {
  if (!game.soundsEnabled) return;
  prepareFileSounds();
  if (!game.audioContext) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    game.audioContext = new AudioContextClass();
  }
  if (game.audioContext.state === "suspended") {
    game.audioContext.resume();
  }
}

function playSound(type) {
  if (!game.soundsEnabled) return;
  prepareFileSounds();
  const fileSound = game.soundElements[type];
  if (fileSound) {
    fileSound.pause();
    fileSound.currentTime = 0;
    fileSound.play().catch(() => playGeneratedSound(type));
    return;
  }

  playGeneratedSound(type);
}

function playGeneratedSound(type) {
  unlockAudio();
  const context = game.audioContext;
  if (!context) return;

  const patterns = {
    play: [{ frequency: 330, duration: 0.08 }],
    capture: [
      { frequency: 440, duration: 0.07 },
      { frequency: 660, duration: 0.09, delay: 0.08 },
    ],
    points: [
      { frequency: 523, duration: 0.07 },
      { frequency: 784, duration: 0.1, delay: 0.08 },
    ],
    error: [{ frequency: 160, duration: 0.18 }],
    win: [
      { frequency: 523, duration: 0.08 },
      { frequency: 659, duration: 0.08, delay: 0.09 },
      { frequency: 784, duration: 0.16, delay: 0.18 },
    ],
  };

  for (const tone of patterns[type] || patterns.play) {
    playTone(context, tone.frequency, tone.duration, tone.delay || 0);
  }
}

function playTone(context, frequency, duration, delay) {
  const start = context.currentTime + delay;
  const oscillator = context.createOscillator();
  const gain = context.createGain();

  oscillator.type = "sine";
  oscillator.frequency.setValueAtTime(frequency, start);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(0.12, start + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

  oscillator.connect(gain);
  gain.connect(context.destination);
  oscillator.start(start);
  oscillator.stop(start + duration + 0.02);
}
