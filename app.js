const $ = id => document.getElementById(id);
const screens = { home: $("homeScreen"), quiz: $("quizScreen"), result: $("resultScreen") };
const levelNames = ["", "Iniciante", "Fácil", "Intermediário", "Avançado", "Especialista"];
let selectedLevel = 1, questionNumber = 0, score = 0, correct = 0, currentQuestion = null;
let usedTopics = [], questionHistory = [], answered = false, soundOn = false, audioContext = null;
let currentLevel = 1, correctStreak = 0, wrongStreak = 0;
const totalQuestions = 5;
const QUESTION_TIME = 20;
let timeLeft = QUESTION_TIME, timerInterval = null;
const keys = ["A", "B", "C", "D"];

function showScreen(name) {
  Object.entries(screens).forEach(([key, el]) => el.classList.toggle("hidden", key !== name));
  window.scrollTo({ top: 0, behavior: "smooth" });
}
function toast(message) {
  const el = $("toast"); el.textContent = message; el.classList.add("show");
  clearTimeout(toast.timer); toast.timer = setTimeout(() => el.classList.remove("show"), 2600);
}
function playTone(freq = 520, duration = .09, type = "sine") {
  if (!soundOn) return;
  try {
    audioContext ||= new (window.AudioContext || window.webkitAudioContext)();
    const osc = audioContext.createOscillator(), gain = audioContext.createGain();
    osc.type = type; osc.frequency.value = freq; gain.gain.value = .045;
    osc.connect(gain); gain.connect(audioContext.destination); osc.start();
    gain.gain.exponentialRampToValueAtTime(.001, audioContext.currentTime + duration);
    osc.stop(audioContext.currentTime + duration);
  } catch {}
}
$("soundToggle").addEventListener("click", () => {
  soundOn = !soundOn; $("soundToggle").classList.toggle("active", soundOn);
  $("soundToggle").textContent = soundOn ? "♫" : "♪";
  if (soundOn) playTone(660, .12);
  toast(soundOn ? "Efeitos sonoros ativados" : "Efeitos sonoros desativados");
});

document.querySelectorAll(".level-card").forEach(card => {
  card.addEventListener("click", () => {
    selectedLevel = Number(card.dataset.level);
    document.querySelectorAll(".level-card").forEach(c => c.classList.toggle("selected", c === card));
    playTone(420, .06);
  });
});

$("startButton").addEventListener("click", startGame);
$("quitButton").addEventListener("click", () => {
  if (confirm("Deseja sair do desafio? Seu progresso desta partida será perdido.")) { stopTimer(); showScreen("home"); }
});
$("retryButton").addEventListener("click", startGame);
$("homeButton").addEventListener("click", () => showScreen("home"));

async function startGame() {
  questionNumber = 0; score = 0; correct = 0; usedTopics = []; questionHistory = [];
  currentLevel = selectedLevel; correctStreak = 0; wrongStreak = 0;
  showScreen("quiz");
  await nextQuestion();
}

async function nextQuestion() {
  stopTimer();
  answered = false;
  questionNumber++;
  $("questionCounter").textContent = `QUESTÃO ${String(questionNumber).padStart(2,"0")} / ${String(totalQuestions).padStart(2,"0")}`;
  $("questionIndex").textContent = `Q. ${String(questionNumber).padStart(2,"0")}`;
  $("quizLevel").textContent = `NÍVEL 0${currentLevel} · ${levelNames[currentLevel].toUpperCase()}`;
  $("progressFill").style.width = `${((questionNumber - 1) / totalQuestions) * 100}%`;
  $("questionText").textContent = "A inteligência artificial está preparando sua pergunta...";
  $("topicLabel").textContent = "GERANDO DESAFIO";
  $("questionSource").textContent = "AI QUESTION GENERATOR";
  $("answers").innerHTML = `<div class="loading-line">ANALISANDO NÍVEL DE DIFICULDADE...</div>`;
  $("quizCard").classList.remove("card-refresh"); void $("quizCard").offsetWidth; $("quizCard").classList.add("card-refresh");
  try {
    const response = await fetch("/api/question", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        level: currentLevel,
        previousTopics: usedTopics,
        previousQuestions: questionHistory
      })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Falha ao gerar pergunta.");
    currentQuestion = data;
    usedTopics.push(data.topic || "Informática");
    questionHistory.push({ question: data.question, topic: data.topic || "Informática", level: currentLevel });
    renderQuestion(data);
  } catch (error) {
    $("questionText").textContent = "Não foi possível carregar a pergunta.";
    $("answers").innerHTML = `<p class="error-message">${escapeHtml(error.message)} Verifique sua conexão e tente novamente.</p><button class="secondary-button" id="tryQuestion">TENTAR NOVAMENTE</button>`;
    $("tryQuestion").addEventListener("click", () => { questionNumber--; nextQuestion(); });
  }
}

function renderQuestion(q) {
  $("topicLabel").textContent = (q.topic || "INFORMÁTICA").toUpperCase();
  $("questionText").textContent = q.question;
  $("questionSource").textContent = q.source === "ai" ? "GERADO POR IA" : "MODO DE DEMONSTRAÇÃO";
  $("answers").innerHTML = "";
  q.options.forEach((option, index) => {
    const button = document.createElement("button");
    button.className = "answer";
    button.innerHTML = `<span class="answer-key">${keys[index]}</span><span>${escapeHtml(option)}</span>`;
    button.addEventListener("click", () => chooseAnswer(index));
    $("answers").appendChild(button);
  });
  startTimer();
}
function chooseAnswer(index) {
  if (answered || !currentQuestion) return;
  stopTimer();
  answered = true;
  revealAnswer(index === currentQuestion.answer, index, false);
}

function startTimer() {
  stopTimer();
  timeLeft = QUESTION_TIME;
  updateTimerDisplay();
  $("timerBox").classList.remove("warning", "expired");
  $("timerFill").classList.remove("warning");
  timerInterval = setInterval(() => {
    if (answered) return stopTimer();
    timeLeft = Math.max(0, timeLeft - 1);
    updateTimerDisplay();
    if (timeLeft <= 5) {
      $("timerBox").classList.add("warning");
      $("timerFill").classList.add("warning");
    }
    if (timeLeft <= 0) {
      stopTimer();
      answered = true;
      $("timerBox").classList.add("expired");
      revealAnswer(false, -1, true);
    }
  }, 1000);
}

function stopTimer() {
  if (timerInterval) clearInterval(timerInterval);
  timerInterval = null;
}

function updateTimerDisplay() {
  $("timerValue").textContent = String(timeLeft).padStart(2, "0");
  $("timerFill").style.width = `${(timeLeft / QUESTION_TIME) * 100}%`;
}

function revealAnswer(isCorrect, selectedIndex, timedOut) {
  const buttons = [...document.querySelectorAll(".answer")];
  buttons.forEach((button, i) => {
    button.disabled = true;
    if (i === currentQuestion.answer) button.classList.add("correct");
    else if (i === selectedIndex) button.classList.add("wrong");
  });
  if (isCorrect) {
    correct++;
    score += currentLevel * 100 + 50;
    correctStreak++;
    wrongStreak = 0;
    if (correctStreak >= 2 && currentLevel < 5) {
      currentLevel++;
      correctStreak = 0;
      toast(`Nível aumentado: ${levelNames[currentLevel]}`);
    }
    playTone(760, .16);
  } else {
    correctStreak = 0;
    wrongStreak++;
    if (wrongStreak >= 2 && currentLevel > 1) {
      currentLevel--;
      wrongStreak = 0;
      toast(`Nível ajustado: ${levelNames[currentLevel]}`);
    }
    playTone(180, .18, "triangle");
  }
  $("scoreLabel").textContent = `${score} PONTOS`;
  const explanation = document.createElement("div");
  explanation.className = "answer-explanation";
  const heading = timedOut ? "TEMPO ESGOTADO" : isCorrect ? "RESPOSTA CORRETA" : "NÃO FOI DESSA VEZ";
  explanation.innerHTML = `<strong>${heading}</strong><p>${escapeHtml(currentQuestion.explanation)}</p>`;
  $("answers").appendChild(explanation);
  const next = document.createElement("button");
  next.className = "primary-button next-button";
  next.innerHTML = questionNumber === totalQuestions ? 'VER RESULTADO <span>→</span>' : 'PRÓXIMA QUESTÃO <span>→</span>';
  next.addEventListener("click", () => questionNumber >= totalQuestions ? finishGame() : nextQuestion());
  $("answers").appendChild(next);
  $("progressFill").style.width = `${(questionNumber / totalQuestions) * 100}%`;
}
function finishGame() {
  stopTimer();
  const accuracy = Math.round(correct / totalQuestions * 100);
  const xp = correct * (selectedLevel * 10 + 10);
  $("finalScore").textContent = String(score).padStart(3, "0");
  $("correctCount").textContent = `${correct}/${totalQuestions}`;
  $("accuracy").textContent = `${accuracy}%`;
  $("xpEarned").textContent = `+${xp}`;
  $("resultTitle").textContent = accuracy === 100 ? "Perfeito." : accuracy >= 60 ? "Muito bem." : "Continue evoluindo.";
  $("resultCopy").textContent = accuracy === 100 ? "Você dominou este desafio. Impressionante!" : accuracy >= 60 ? "Você concluiu esta etapa e está evoluindo." : "Cada tentativa é uma oportunidade de aprender.";
  $("resultIcon").textContent = accuracy === 100 ? "✧" : "✦";
  showScreen("result");
  playTone(accuracy >= 60 ? 720 : 400, .3);
  launchConfetti(accuracy >= 60 ? 110 : 45);
}
function launchConfetti(amount) {
  const layer = $("confettiLayer"); layer.innerHTML = "";
  for (let i = 0; i < amount; i++) {
    const piece = document.createElement("i"); piece.className = "confetti";
    piece.style.left = `${Math.random() * 100}%`;
    piece.style.setProperty("--delay", `${Math.random() * 1.1}s`);
    piece.style.setProperty("--duration", `${2.4 + Math.random() * 2.4}s`);
    piece.style.setProperty("--drift", `${(Math.random() - .5) * 260}px`);
    piece.style.setProperty("--spin", `${Math.random() * 900 - 450}deg`);
    layer.appendChild(piece);
  }
  setTimeout(() => layer.innerHTML = "", 6500);
}
function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, char => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[char]));
}
document.addEventListener("keydown", event => {
  if (screens.quiz.classList.contains("hidden") || answered) return;
  const index = Number(event.key) - 1;
  if (index >= 0 && index < 4) document.querySelectorAll(".answer")[index]?.click();
});
