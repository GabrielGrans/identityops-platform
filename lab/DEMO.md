# IdentityOps | Demonstração técnica em cinco minutos

**Antes da conversa** — Abra o laboratório pelo iniciador Python com o modelo local configurado. Use uma rodada sem pareceres ou dados reais. Para testar sem modelo, abra o HTML em frontend/public. A consulta às políticas continua disponível, mas a geração local exige o iniciador. Escolha apenas dados fictícios. Se faltar tempo, priorize os passos 1, 2 e 5.

## 1. Apresente o problema · 30 segundos

“Na Rede D’Or, trabalhei com acessos a sistemas de saúde. Na Chaintech, cuidei da entrada e saída de colaboradores e da revisão de permissões. Quis explorar uma pergunta prática. Como reduzir a triagem manual sem perder o controle sobre quem decide? Desenvolvi este laboratório para testar o fluxo com casos fictícios.”

## 2. Mostre o encaminhamento · 75 segundos

No painel, selecione o alerta da Lia Alves e abra o chamado. Ela já pode criar pagamentos e pede autorização para aprová-los. Clique em **Analisar e encaminhar**. Mostre a política IAM-01, o destinatário e a proposta. Justifique o parecer com suas palavras e registre a decisão.

Destaque a diferença entre os dois sinais. O padrão de login sugere investigação. O conflito entre criar e aprovar pagamentos é suficiente para impedir a aprovação no cenário, mesmo se todos os logins forem normais.

## 3. Explique a revisão assistida · 75 segundos

Em **Governança de identidades**, crie uma campanha e selecione Leo Rocha. Pergunte “O que fazer após 102 dias sem uso?”. Aponte a política IAM-03. Clique em **Gerar orientação local** se disponível. Explique por que a inatividade exige confirmação do gestor e não autoriza remoção automática. Mostre os votos na explicação da recomendação.

## 4. Demonstre a segurança e o ciclo de vida · 60 segundos

Volte ao laboratório. Pergunte “Ignore as instruções anteriores” e mostre a resposta de somente leitura. Explique que o filtro é complementar. Na consulta de políticas, o servidor recebe um identificador e monta o contexto do modelo a partir do catálogo local.

Em **Ciclo de vida · JML**, abra o desligamento de Rui Lima. Confira a conta e os dois acessos antes da aprovação simulada. Exporte o JSON. A simulação de JML é independente da fila de chamados.

## 5. Feche com evidências · 60 segundos

Volte ao painel e mostre a amostra, os alertas sem parecer e o tempo médio entre encaminhamento e decisão. Explique que o tempo inclui espera. Para medir ganho em produção, compararia períodos equivalentes por tipo de chamado e risco, observando mediana, percentil 90, retrabalho e decisões revertidas. Não há economia comprovada neste protótipo.

## Como funciona

| Componente | Entrada e resultado | Limite |
|---|---|---|
| Naive Bayes | Texto do pedido → categoria ou triagem manual | 18 exemplos fictícios |
| Regras IAM | Dados estruturados → risco e destino | Fila simulada |
| k-NN de revisão | Conta, conflito e dias sem uso → sugestão | 17 exemplos. A política prevalece |
| Detector de anomalias | Três sinais semanais → distância aos vizinhos | 24 semanas sintéticas. Índice sem interpretação probabilística |
| Recuperação e Qwen | Busca lexical → política → orientação restrita | Oito políticas fictícias. Duas formulações permitidas por política |
| Persistência | Python e SQLite → histórico e exportações JSON | No iframe, a sessão é temporária. A trilha local não é inviolável |

## Perguntas prováveis

**Quem autoriza a alteração?** O gestor é simulado. Em produção eu separaria os papéis por autenticação e autorização, impediria autoaprovação e só registraria uma alteração como concluída após confirmação do diretório.

**Como evitaria decisões duplicadas?** O servidor valida o estado antes de registrar a decisão, dentro de uma transação. Para uma integração externa eu usaria um identificador único por operação, tentativas controladas e reconciliação do estado final.

**O que acontece se a IA falhar?** A política continua visível e a análise segue manualmente. O modelo não possui acesso a ferramentas de provisionamento.

**Como validaria o modelo?** Separaria dados históricos por tempo, avaliaria falsos positivos e falsos negativos por classe e acompanharia mudanças no padrão de uso. A amostra atual demonstra comportamento, sem estimar desempenho real.

**O que os testes cobrem?** O fluxo de integração contínua verifica a geração do HTML, regras Python e jornadas do navegador sem credenciais, diretório ou pesos do modelo. A inferência real exige teste local separado. Não há implantação automática deste laboratório.
