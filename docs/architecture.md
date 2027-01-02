# Arquitetura do frontend

Angular standalone, signals e formulários; rotas carregadas sob demanda. ArcanaService
centraliza HTTP, sessão, perfil, erros e refresh single-flight. A API configurável tem base
fixa: caminhos de recursos e tokens não são enviados para endereços recebidos de respostas.
Guard de navegação exige sessão local; o backend aplica a autorização efetiva.

Tokens opacos são mantidos em memória e sessionStorage. Não há uso de localStorage,
HTML de respostas ou bypass de sanitização. Resultados/fontes são interpolados como texto.
O mapa SVG é apresentado em contexto de imagem com URL de Blob, revogada ao trocar/sair.
Tokens de recuperação saem da barra de endereço assim que o formulário os consome.

Criações de leitura/mensagem preservam a chave de idempotência em tentativas do mesmo
formulário. Alterar a pergunta cria nova intenção. Polling de geração usa 2,5s, cancela ao
sair e descarta respostas antigas ao trocar de leitura. Não persiste perguntas em storage.

O diário combina histórico paginado de leituras com anotação da leitura selecionada.
Favoritas são paginadas pelo endpoint de diário. A mesma anotação é acessível na mesa.
Sem sincronização de rascunhos: salvar explicitamente antes de trocar de página.

## Áreas de navegação

PublicLayout contém início, biblioteca, cadastro, login e recuperação de acesso.
`/app/diario`, `/app/leitura` e `/app/mesa/:id` ocupam a tela inteira, fora dos layouts, com o mesmo
authGuard. PrivateLayout agrupa `/app/mapa` e `/app/conta`. O pai e seus filhos usam authGuard. GuestGuard encaminha sessões
existentes de login/cadastro para o diário. Login respeita returnUrl da rota protegida.
Os menus são próprios de cada layout; o formulário de perfil exige modo profile privado.
URLs antigas de leitura/mapa/diário/mesa redirecionam para /app; /conta preserva a
compatibilidade, levando visitantes a /cadastro e sessões existentes a /app/conta.
O backend continua responsável por autenticar e autorizar cada requisição.

## Mesa em 3D

`shared/book` guarda o que as telas de papel têm em comum: `TableScene` (mesa, luz, livro, câmera,
folha que vira), `TablePage` (abre a cena e mede a tela) e `papers` (papéis desenhados com os dados
recebidos). Cada tela estende os dois. Textos e controles são HTML sobre os papéis; sem WebGL, os
mesmos elementos aparecem em versão plana, usada pelos testes de regras.
Início e diário usam o livro; a leitura (`reading-room/table`) usa só a mesa: as cartas são
distribuídas no pano e a interpretação espera em um envelope até a pessoa abrir. O baralho
(`library/table`) tem duas pilhas: a cena só move as cartas, e a página decide a ordem e o texto, que
vem inteiro de `/cards`. Em `/app/leitura` (`reading-setup/table`) a pergunta é um bilhete: ao enviar,
ele vai para um envelope lacrado, e volta com o texto intacto se o envio falhar.
