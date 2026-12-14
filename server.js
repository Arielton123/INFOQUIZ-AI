const http = require("http");
const fs = require("fs");
const path = require("path");

const PORT = process.env.PORT || 3000;
const ROOT = __dirname;
const LEVELS = {
  1: "Iniciante",
  2: "Fácil",
  3: "Intermediário",
  4: "Avançado",
  5: "Especialista"
};

const fallbackQuestions = {
  1: [
    { question: "Qual componente é conhecido como o cérebro do computador?", options: ["Monitor", "Processador (CPU)", "Teclado", "Gabinete"], answer: 1, explanation: "A CPU executa instruções e coordena operações do computador.", topic: "Hardware" },
    { question: "Qual destes é um sistema operacional?", options: ["Google Chrome", "Windows", "Microsoft Word", "YouTube"], answer: 1, explanation: "O Windows é um sistema operacional que gerencia o computador e seus programas.", topic: "Sistemas operacionais" }
  ],
  2: [
    { question: "Qual é a principal função da memória RAM?", options: ["Armazenar arquivos permanentemente", "Exibir imagens", "Guardar temporariamente dados em uso", "Conectar o computador à internet"], answer: 2, explanation: "A RAM mantém temporariamente os dados e programas que estão sendo usados.", topic: "Hardware" },
    { question: "O que significa a sigla URL?", options: ["Uniform Resource Locator", "Universal RAM Link", "User Register Language", "Unified Router Line"], answer: 0, explanation: "URL é o endereço usado para localizar um recurso na web.", topic: "Internet" }
  ],
  3: [
    { question: "Em programação, para que serve uma estrutura condicional?", options: ["Repetir sempre o mesmo bloco", "Executar ações conforme uma condição", "Armazenar imagens", "Conectar dispositivos"], answer: 1, explanation: "Estruturas como if/else escolhem caminhos diferentes conforme uma expressão seja verdadeira ou falsa.", topic: "Programação" },
    { question: "Qual protocolo é usado principalmente para transferir páginas web com conexão criptografada?", options: ["FTP", "HTTP", "HTTPS", "SMTP"], answer: 2, explanation: "HTTPS utiliza criptografia TLS para proteger a comunicação HTTP.", topic: "Redes" }
  ],
  4: [
    { question: "Em bancos de dados relacionais, qual propriedade garante que uma transação seja tratada como uma unidade indivisível?", options: ["Consistência", "Isolamento", "Atomicidade", "Durabilidade"], answer: 2, explanation: "Atomicidade significa que a transação acontece por completo ou não é aplicada.", topic: "Banco de dados" },
    { question: "Qual estrutura de dados segue o princípio LIFO?", options: ["Fila", "Pilha", "Árvore B", "Tabela hash"], answer: 1, explanation: "LIFO significa Last In, First Out: o último elemento inserido é o primeiro removido.", topic: "Algoritmos" }
  ],
  5: [
    { question: "Em sistemas distribuídos, o que descreve o teorema CAP?", options: ["A relação entre consistência, disponibilidade e tolerância a partições", "A velocidade máxima de uma CPU", "Um padrão de criptografia simétrica", "Um método de compressão de imagens"], answer: 0, explanation: "O CAP trata das limitações de consistência, disponibilidade e tolerância a partições em sistemas distribuídos.", topic: "Sistemas distribuídos" },
    { question: "Qual é a finalidade principal de uma árvore AVL?", options: ["Criptografar dados", "Manter uma árvore binária de busca balanceada", "Distribuir pacotes de rede", "Compactar arquivos"], answer: 1, explanation: "A AVL mantém o balanceamento da árvore para que operações de busca e atualização sejam eficientes.", topic: "Estruturas de dados" }
  ]
};

function send(res, status, data, type = "application/json; charset=utf-8") {
  res.writeHead(status, {
    "Content-Type": type,
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff"
  });
  res.end(type.startsWith("application/json") ? JSON.stringify(data) : data);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", chunk => {
      body += chunk;
      if (body.length > 12000) {
        reject(new Error("Requisição muito grande."));
        req.destroy();
      }
    });
    req.on("end", () => {
      try { resolve(JSON.parse(body || "{}")); }
      catch { reject(new Error("JSON inválido.")); }
    });
    req.on("error", reject);
  });
}

function cleanQuestion(q, level) {
  if (!q || typeof q.question !== "string" || !Array.isArray(q.options) || q.options.length !== 4) {
    throw new Error("A IA retornou uma pergunta em formato inválido.");
  }
  const answer = Number(q.answer);
  if (!Number.isInteger(answer) || answer < 0 || answer > 3) {
    throw new Error("A IA retornou uma alternativa correta inválida.");
  }
  return {
    question: q.question.slice(0, 500),
    options: q.options.map(x => String(x).slice(0, 180)),
    answer,
    explanation: String(q.explanation || "Revise o conceito e tente novamente.").slice(0, 700),
    topic: String(q.topic || "Informática").slice(0, 80),
    level: LEVELS[level],
    source: "ai"
  };
}

async function generateWithAI(level, previousTopics = []) {
  const key = process.env.AI_API_KEY;
  if (!key) return null;

  const base = (process.env.AI_BASE_URL || "https://api.openai.com/v1").replace(/\/+$/, "");
  const model = process.env.AI_MODEL || "gpt-4o-mini";
  const levelName = LEVELS[level];
  const prompt = [
    "Você é um criador de questões educativas de informática em português brasileiro.",
    `Crie UMA pergunta original de múltipla escolha para o nível ${levelName}.`,
    "Assuntos possíveis: hardware, software, sistemas operacionais, internet, redes, segurança digital, lógica, programação, banco de dados, algoritmos e tecnologia.",
    "Ajuste rigorosamente a complexidade ao nível solicitado. Não use pegadinhas ambíguas.",
    "Forneça exatamente quatro alternativas plausíveis e apenas uma correta.",
    "Responda SOMENTE com JSON válido, sem markdown, neste formato:",
    '{"question":"...","options":["...","...","...","..."],"answer":0,"explanation":"...","topic":"..."}',
    previousTopics.length ? `Evite repetir estes assuntos/perguntas recentes: ${previousTopics.slice(0, 8).join("; ")}` : ""
  ].join("\n");

  const response = await fetch(`${base}/chat/completions`, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${key}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model,
      temperature: 0.9,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: "Gere questões educativas claras e corretas. Retorne somente JSON." },
        { role: "user", content: prompt }
      ]
    }),
    signal: AbortSignal.timeout(25000)
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(`O serviço de IA respondeu com erro (${response.status}). ${detail.slice(0, 180)}`);
  }

  const data = await response.json();
  const content = data.choices?.[0]?.message?.content;
  if (!content) throw new Error("A IA não retornou conteúdo.");
  return cleanQuestion(JSON.parse(content), level);
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);

  if (req.method === "GET" && url.pathname === "/api/health") {
    return send(res, 200, { ok: true, aiConfigured: Boolean(process.env.AI_API_KEY) });
  }

  if (req.method === "POST" && url.pathname === "/api/question") {
    try {
      const body = await readBody(req);
      const level = Number(body.level);
      if (!LEVELS[level]) return send(res, 400, { error: "Nível inválido." });

      const aiQuestion = await generateWithAI(level, Array.isArray(body.previousTopics) ? body.previousTopics : []);
      if (aiQuestion) return send(res, 200, aiQuestion);

      const list = fallbackQuestions[level];
      const index = Math.floor(Math.random() * list.length);
      return send(res, 200, { ...list[index], level: LEVELS[level], source: "demo" });
    } catch (error) {
      console.error("Erro ao gerar pergunta:", error.message);
      return send(res, 502, { error: "Não foi possível gerar uma pergunta agora.", detail: error.message });
    }
  }

  if (req.method === "GET" || req.method === "HEAD") {
    const requested = url.pathname === "/" ? "index.html" : decodeURIComponent(url.pathname).replace(/^\/+/, "");
    const filePath = path.resolve(ROOT, requested);
    if (!filePath.startsWith(ROOT + path.sep) && filePath !== path.join(ROOT, "index.html")) {
      return send(res, 403, "Acesso negado.", "text/plain; charset=utf-8");
    }
    fs.readFile(filePath, (err, content) => {
      if (err) return send(res, 404, "Arquivo não encontrado.", "text/plain; charset=utf-8");
      const ext = path.extname(filePath);
      const types = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".svg": "image/svg+xml" };
      res.writeHead(200, { "Content-Type": types[ext] || "application/octet-stream", "X-Content-Type-Options": "nosniff" });
      res.end(req.method === "HEAD" ? undefined : content);
    });
    return;
  }

  send(res, 405, { error: "Método não permitido." });
});

server.listen(PORT, () => console.log(`INFOQUIZ AI rodando na porta ${PORT}`));
