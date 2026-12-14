# INFOQUIZ AI

Aplicação web de quiz de informática com cinco níveis de dificuldade, interface escura, animações, pontuação e geração de perguntas por IA.

## Requisitos

- Node.js 18 ou superior.
- Uma chave de API de um serviço compatível com a API Chat Completions.
- Conta em uma plataforma de hospedagem Node (o projeto inclui configuração para Render).

## Executar localmente

1. Instale o Node.js 18 ou superior.
2. Abra um terminal dentro da pasta do projeto.
3. Execute `node server.js`.
4. Acesse `http://localhost:3000`.

Não é necessário executar `npm install`: o servidor usa módulos nativos do Node.js.

## Configurar a IA

Configure estas variáveis de ambiente no painel da hospedagem:

- `AI_API_KEY`: sua chave privada de API.
- `AI_BASE_URL`: endereço base compatível com `/chat/completions` (padrão: `https://api.openai.com/v1`).
- `AI_MODEL`: nome do modelo disponível na sua conta (padrão: `gpt-4o-mini`).

A chave deve ficar somente no servidor, nunca no HTML ou no JavaScript do navegador.

Sem `AI_API_KEY`, o app funciona em modo de demonstração com perguntas de exemplo. A interface identifica esse modo. Para perguntas realmente geradas por IA, configure uma chave válida e confira `/api/health`.

## Publicar no Render

1. Crie um repositório no GitHub e envie os arquivos deste projeto.
2. No Render, escolha **New +** → **Blueprint** e conecte o repositório.
3. O Render reconhecerá `render.yaml` e criará o serviço.
4. No painel do serviço, abra **Environment** e informe `AI_API_KEY`.
5. Confira `AI_BASE_URL` e `AI_MODEL` conforme o provedor escolhido.
6. Faça o deploy e abra a URL pública criada pelo Render.

## Funcionalidades

- Cinco níveis: Iniciante, Fácil, Intermediário, Avançado e Especialista.
- Cinco questões por rodada.
- Quatro alternativas por questão.
- Correção e explicação após cada resposta.
- Pontuação, precisão e XP.
- Animação de conclusão com confetes.
- Efeitos sonoros opcionais.
- Layout responsivo para computador e celular.

## Observações

- Esta versão não possui contas, ranking global ou salvamento de progresso entre dispositivos.
- O modo sem chave é apenas demonstração; ele não gera questões novas por IA.
- O consumo da API pode gerar custos conforme o provedor e o modelo. Consulte os preços e limites do provedor antes de habilitar a chave.
