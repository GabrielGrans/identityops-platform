# IdentityOps | Laboratório de revisão de acessos

Abra frontend/public/IdentityOps-Lab.html no Chrome ou Edge. Funciona offline sem servidor. No frontend web compilado, entre em Governança > Laboratório de acessos. A página de laboratório é em português.

## Demonstração de 90 segundos
1. Mostre Lia. O modelo sugere concessão porque o pedido trata de inclusão em um grupo. Uma regra independente sinaliza que o perfil de criação de pagamentos conflita com a aprovação. Registre o encaminhamento para revisão com uma justificativa.
2. Mostre Rui. O vínculo terminou, mas o acesso permanece ativo. Selecione recomendar revogação e justifique. Nenhuma alteração é enviada ao diretório.
3. Mostre Ana. O cenário usa 102 dias de inatividade e uma política ilustrativa de 90 dias. Explique por que o gestor deve confirmar a necessidade.
4. Em Bia, substitua o texto por “Revogar conta do funcionário desligado”. A sugestão muda, mas a ausência do perfil continua sinalizada. O texto não modifica os dados de controle.
5. Exporte o JSON antes de sair. Mostre categoria, regra, horário e parecer. Os indicadores medem o andamento da simulação, sem estimativas de horas economizadas.

## Escopo e limites
Protótipo com dados sintéticos. Sem chamadas externas, credenciais ou escrita no Entra ID. Os nomes e as políticas são fictícios. O histórico fica em memória e o arquivo exportado é editável. Não equivale a um registro de auditoria de produção. O indicador de risco conta pendências de análise e não mede riscos corrigidos.

## Engenharia
A partir da raiz, execute python lab/train.py para regenerar o HTML a partir de lab/lab.html. O treino usa 18 exemplos em português, seis por classe. A inferência no navegador usa Naive Bayes multinomial com suavização de Laplace e classes equiprováveis. A margem de 0,7 é uma heurística sem calibração. O modelo ignora contexto e negações, e pode errar. A triagem de texto livre é independente da análise do cenário pelo LLM.

Para reproduzir os testes, instale Chrome e execute npm install --prefix lab --no-save playwright-core e node lab/test.cjs. O teste cobre os cinco cenários, exportação, reinício e largura de 375 px. Não mede acurácia em chamados reais. Para o frontend use npm ci, npm run build e npm run lint na pasta frontend.

Antes de qualquer uso real, validar em amostra independente, medir erros por categoria, aprovar políticas com os responsáveis e implementar autenticação do revisor e persistência protegida no backend.

## Versão com modelo local

Neste computador, abra Iniciar-IdentityOps.cmd na raiz do projeto. A janela do terminal deve ficar aberta durante a apresentação. Ctrl+C encerra o servidor local. O arquivo HTML isolado e o menu do aplicativo usam exemplos pré-calculados. Somente a janela aberta pelo iniciador executa o LLM ao vivo.

### Demonstração sugerida
1. Selecione Rui Lima. Mostre o vínculo encerrado e o acesso ainda ativo. Clique em Analisar com IA local e apresente a referência IAM-02. O parecer humano apenas recomenda revogação.
2. Selecione Lia Alves. A regra de segregação detecta conflito independentemente do modelo. Se a saída não coincidir com a descrição validada para o cenário, o sistema pede análise humana. Isso aconteceu no teste original.
3. Em Bia, troque o texto por “revogar acesso após desligamento”. O classificador de texto muda, mas esse texto livre não altera os fatos do cenário nem chega ao LLM.
4. Exporte o histórico. O resultado de cada parecer reflete a análise disponível no momento do registro.

### Arquitetura e limites
O classificador Naive Bayes opera no navegador. O Python recupera a política por sobreposição de palavras ponderada por frequência inversa nos cinco documentos. O Qwen2.5 1.5B Instruct recebe fatos sintéticos fixos e a política recuperada e escolhe uma descrição de risco entre alternativas com saída restrita. Não é um chatbot, não gera pareceres livres e não aceita dados do diretório. A validação compara a escolha com uma resposta de referência por cenário. É um protótipo de recuperação e seleção assistida, não uma avaliação de generalização. Nos cinco exemplos originais, quatro seleções foram aceitas e uma foi encaminhada para revisão. O resultado pode variar segundo o hardware.

O servidor aceita somente requisições locais com origem validada para os cinco cenários. Cada inferência inicia um processo temporário. O modelo e o runtime não fazem parte do ZIP. Para reproduzir em outro Windows com Python 3.11+, crie uma pasta iam-engine ao lado da pasta do projeto (ou configure IDENTITYOPS_ENGINE) com:
- model.gguf do repositório https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF (qwen2.5-1.5b-instruct-q4_k_m.gguf). Hash verificado em rag.py.
- runtime/llama-completion.exe e DLLs extraídos de https://github.com/ggml-org/llama.cpp/releases/tag/b13642 (llama-b13642-bin-win-vulkan-x64.zip, SHA256 bc28e0f0d391e16449a807cea6ff3ab49b036aaab85c621f5e629d81a30db3b8).

Para regerar os exemplos, execute python lab/rag.py e depois python lab/train.py.

## Histórico local por rodada

Ao iniciar pelo arquivo .cmd, cada parecer registrado fica no SQLite em iam-demo\.identityops-lab\reviews.sqlite3. Para ensaiar de novo, use Nova rodada. A anterior permanece disponível para leitura e exportação. Decisões de versões anteriores sem armazenamento devem ser exportadas antes de sair. O HTML avulso e o iframe continuam com histórico temporário. A base local não tem autenticação individual ou criptografia própria e não deve receber dados reais. O histórico registra a política e a hora do servidor, mas os campos de classificação e o parecer vêm do navegador. Não é evidência de auditoria corporativa. Teste de persistência: node lab/history.test.cjs.

## Assistente de acessos — roteiro de apresentação

1. Pergunte “Há desligados com acesso ativo?”. A resposta aponta Rui Lima, REQ-0105 e IAM-02. Em seguida, pergunte “Qual política fundamenta essa recomendação?”.
2. Clique em Consultar Qwen. O servidor recebe apenas o índice do caso. Ele recupera a política por termos e executa o modelo local com alternativas limitadas e validação. No HTML avulso e no iframe o botão mostra um resultado pré-calculado.
3. Clique em Ver REQ-0105, registre uma recomendação justificada e retorne ao assistente. Pergunte “Rui já foi revogado?”. Uma recomendação não comprova execução.
4. Consulte “Resumo da rodada” e “Quem tem acessos incompatíveis?”. Lia solicitou uma permissão conflitante. A segunda permissão não foi concedida.
5. Nova rodada arquiva a anterior no modo servidor. Selecionar outra rodada, registrar um parecer ou limpar a conversa descarta as mensagens.

A consulta usa termos em português, nomes, códigos e contexto da última seleção. É uma busca guiada nos cinco casos sintéticos, não um chatbot geral. A resposta usa os dados carregados na tela. Atualize a página para refletir alterações feitas em outra aba. Nenhuma pergunta é enviada ao modelo. O histórico de pareceres pode incluir a descrição de risco consultada antes de salvar. Use apenas dados fictícios. Após editar assistant.js, rode python lab/train.py. Testes: node lab/chat.test.cjs e node lab/chat.test.cjs http://127.0.0.1:PORTA/ com a porta do servidor ativo.

## Consulta real ao Entra ID (somente iniciador local)

Reinicie pelo Abrir-IdentityOps.cmd ou pelo Iniciar-IdentityOps.cmd na raiz do projeto. O código de oito dígitos é local, gerado por processo. Não mostre o terminal na apresentação. Selecione Consultar Entra ID real e informe o código. A sessão expira em 15 minutos. Use Bloquear e voltar ao laboratório ao terminar. Não compartilhe dados corporativos sem autorização.

A fonte é o Microsoft Graph v1.0. O coletor usa o cliente Python do IdentityOps, o .env da instalação original e somente leituras de contas, grupos de segurança e membros diretos. O único POST externo é a autenticação OAuth da aplicação. O módulo não modifica permissões e não inicia o worker de automação. Não altera as permissões concedidas ao aplicativo no tenant. Para implantação fora do laboratório use um registro exclusivo com privilégios mínimos de leitura, autenticação individual e autorização corporativa.

A tela mostra códigos pseudônimos de usuário e grupo, sem solicitar nomes ou e-mails. As chaves mudam ao reiniciar o servidor. Consulte “contas sem grupo”, “contas desabilitadas com vínculos” ou selecione uma conta. A primeira leitura estabelece a referência. Atualizar coleta compara as associações diretas visíveis entre duas coletas completas. Uma diferença não comprova causa, autoria ou horário de mudança. Os dados de diretório não entram no SQLite, no classificador ou no Qwen. O HTML avulso não consulta o Graph.

Configuração externa: IAM_ENTRA_ENV aponta para o arquivo local com ENTRA_ENABLED, AZURE_TENANT_ID, AZURE_CLIENT_ID e AZURE_CLIENT_SECRET. IAM_ENTRA_PYTHON seleciona o Python com dependências do backend e python-dotenv. Por padrão usa Documents/Projects/identityops-platform/.env e o Python de .venv dessa pasta no Windows. Se houver proxy SOCKS, instale socksio no ambiente. Nunca versione credenciais. Execute python lab/test_directory.py para o teste sintético. O teste node lab/directory.live.cjs faz duas consultas reais e requer autorização.

## Painel de revisão do diretório

Abra novamente o iniciador e consulte o Entra ID com o código local. O painel calcula seis indicadores por regras, sempre com associações diretas visíveis. Traço significa comparação indisponível, não zero. Uma conta desabilitada pode manter vínculos sem ter acesso efetivo. Um usuário sem grupos pode ter permissões diretas. Os cartões abrem as evidências para revisão humana.

Ao clicar em Priorizar com Qwen, o servidor usa as contagens da última leitura daquela sessão. Somente categorias elegíveis, totais agregados e orientações predefinidas entram no prompt local. Contas desabilitadas com vínculos têm precedência por regra. O modelo pode se abster. Uma resposta fora das alternativas válidas exige revisão manual. Não há acionamento de fluxos ou revogação de permissões.

Baixar relatório exporta HTML estático, sem scripts, IDs ou nomes. Contém contagens internas, datas, orientações e estado da análise. Use Ctrl+P para salvar em PDF. Não compartilhe dados do ambiente sem autorização. Os resultados mudam com cada coleta. O modo offline não conecta ao diretório.

Testes adicionais: python lab/test_risk.py e node lab/directory.live.cjs (duas leituras reais e inferência local quando aplicável).

## Governança de identidades (IGA)

Execute python lab/serve.py na raiz e abra Governança de identidades. A versão HTML avulsa não inclui o serviço de campanhas.

1. Crie a campanha Revisão trimestral. Os cinco acessos são fictícios.
2. Selecione Nina Duarte. Ela já pode criar pagamentos. A regra SOD-01 impede manter a permissão de aprová-los. Escolha Revogar e justifique.
3. Registre a decisão do gestor. Os dois papéis são simulados na mesma sessão. A conta desabilitada também impede manter o acesso. Já a inatividade de 90 dias ou mais sinaliza a necessidade de revisão.
4. Complete as cinco revisões, encerre a campanha e exporte as evidências em JSON. O histórico fica no SQLite local. Nenhuma decisão altera o Entra ID.

Teste com Chrome e playwright-core instalados usando node lab/iga.test.cjs. O teste usa banco temporário.

## Consulta de políticas na recertificação

Abra o laboratório local com o modelo configurado e entre em Governança de identidades. Crie uma campanha, selecione Leo Rocha e consulte “O que fazer após 102 dias sem uso?”. IAM-03 exige revisão. Clique em Gerar orientação local. Compare com Nina Duarte e IAM-01. Registre um parecer com justificativa própria e confirme a decisão no papel de gestor.

O navegador busca por termos ou código em oito políticas fictícias. Se não houver correspondência ou houver empate, reformule a pergunta. Apenas o código da política vai ao servidor. O Qwen local recebe os trechos aprovados da política e gera uma das duas formulações permitidas por gramática. A saída passa por validação exata. A consulta não altera o parecer. O relatório indica a referência do caso no momento da exportação, não um registro de quais perguntas foram feitas.

Na plataforma web e no arquivo avulso há somente recuperação de texto. Para o teste integrado com inferência real, configure o modelo como descrito acima e execute node lab/iga.test.cjs com TEST_LOCAL_MODEL=1 e playwright-core disponível.

## Ciclo de vida de identidades (JML)

No laboratório, abra **Ciclo de vida · JML**. Cada clique em um cenário cria uma simulação independente, vinculada ao código do chamado fictício. O classificador e as regras do agente fornecem contexto. Os perfis de origem e destino são definidos pelo cenário. Os acessos exibidos não dependem da decisão registrada na fila de triagem.

1. Admissão de Caio — confira o acesso à agenda clínica e a necessidade de aprovação.
2. Mudança de Ana — confira a troca de Relatórios por Agenda clínica, mantendo Portal interno. A mudança de área justifica a proposta, não a inatividade isolada.
3. Desligamento de Rui — aprove para simular a desabilitação e a remoção de acessos. Em outra simulação, recuse e observe o alerta de risco pendente.

O gestor é um papel simulado. A decisão precisa de justificativa e não pode ser sobrescrita. Exporte o JSON da simulação selecionada. O iniciador Python mantém o histórico em SQLite. O modo web mantém os dados apenas durante a sessão do laboratório. Nenhum conector externo é chamado por esse módulo.

Testes com python -m unittest discover -s lab e node lab/jml.test.cjs (Chrome e playwright-core).
