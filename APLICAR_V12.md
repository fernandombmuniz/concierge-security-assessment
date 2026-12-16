# Concierge Security Assessment V12 | Incremental sobre a V11

Aplique os arquivos sobre a raiz do projeto completo, preservando a estrutura das pastas e todos os arquivos que não estão neste ZIP. Faça backup ou commit da V11 antes. Não há novas dependências nem migração SQL. O código do motor compartilhado é usado tanto pelo front-end como pela Edge Function.

## O que muda
- Fluxo executivo de 2 minutos e completo de 5 minutos preservados. Conexões visuais vinculadas às alternativas do executivo em telas largas, seleção com estado destacado, indicação de interatividade do gráfico, barras de avanço visíveis e controles de navegação.
- Priorização contextual por preocupação, dependências, limitações declaradas e informações ausentes. Diferencia fundamentos a validar, evolução operacional, validação técnica e práticas informadas. O cálculo de nota anterior é preservado. Respostas desconhecidas continuam sendo desconhecidas.
- Cruzamentos de backup, restauração e independência; MFA e acessos remotos; equipamento de borda e proteção; equipe sobrecarregada e triagem de alertas; inventário e demais controles. A interpretação depende das respostas, não de uma inspeção real.
- Relatórios preservam 4 e 6 páginas nos cenários de revisão. A capa apresenta contexto de computadores/internet quando informado, sem telefone pessoal. Legenda dos estados alinhada à matriz; referências anteriores e responsabilidades mantidas.
- Trilha completa: referência ilustrativa de indisponibilidade quando parada tolerada finita e computadores estão declarados. Hipótese ajustável na tela; o PDF usa a faixa de R$ 35 a R$ 65 por pessoa/hora. Não é cálculo de prejuízo, faturamento ou headcount real.
- Briefing interno: exportação em PDF textual pesquisável, a partir do HTML real recebido por e-mail, com cabeçalho, paginação e sem URLs de tokens de acesso. Dados de contato e contexto continuam internos.
- Exportação opcional do contexto estruturado JSON pelo link protegido, com fatos declarados, desconhecidos, não coletados e hipóteses. Não inventa topologia. A importação automática no Concierge Experience não faz parte deste pacote.
- Correção de envio: a V11 ignorava TEST_EMAIL_OVERRIDE. A função volta a ler o secret privado, valida um único endereço, registra o destinatário usado e preserva o fluxo idempotente. Sem override, mantém o roteamento de produção existente. A interface permite nova tentativa quando o envio não é confirmado e a sessão original permanece válida.

## 1. Configure e confira o Supabase

No Dashboard do projeto usado pela aplicação, em Edge Functions > Secrets, confira os valores:
- RESEND_API_KEY: chave válida da conta Resend.
- TEST_EMAIL_OVERRIDE: o endereço pessoal autorizado para testes (fernandombmuniz@outlook.com). Não precisa alterar DNS do domínio corporativo para receber neste endereço. Este secret redireciona todos os envios internos da função, inclusive quando há um executivo atribuído; use em ambiente de testes e somente com dados fictícios até aprovação do responsável pelos dados. Não exponha secrets no GitHub ou em variáveis VITE.
- RESEND_FROM: remetente autorizado na sua conta Resend. Se não estiver configurado, a função usa onboarding@resend.dev e o Resend em modo de teste pode enviar apenas ao endereço associado à conta. O override não contorna as restrições do provedor. Para produção, configure um domínio remetente verificado e retire o override.
- Confira ASSESSMENT_APP_URL, ASSESSMENT_ALLOWED_ORIGINS, INTERNAL_REPORT_LINK_SECRET e INTERNAL_REPORT_LINK_TTL_DAYS. Preserve os valores válidos existentes, inclusive a configuração de JWT/CORS já aplicada. Não altere o segredo de assinatura sem necessidade.

No terminal, na raiz do projeto completo, confirme que VITE_SUPABASE_URL aponta para o mesmo projeto que receberá a Edge Function. A base V11 aponta para rhkactxtnwhcphdkkvww. Caso use outro ambiente, substitua a referência abaixo.

```sh
npx supabase functions deploy assessment-api --project-ref rhkactxtnwhcphdkkvww
```

A função inclui os módulos em supabase/functions/_shared. Não envie apenas index.ts. Depois publique o frontend pelo fluxo Git/Cloudflare habitual. Nenhum deploy é feito pelo ZIP.

## 2. Validação antes de usar com clientes

1. Execute cada trilha com dados fictícios, fora de modo de revisão. Verifique botões de navegação e explore os eixos no resultado. Baixe o PDF (4 ou 6 páginas nos cenários padrão).
2. Confira o recebimento de um e-mail de cada trilha na caixa pessoal configurada. Em caso de pendência, use a nova tentativa na sessão original; veja também spam e registros do Resend.
3. Abra o botão de briefing interno e baixe o PDF. Confira que as respostas e pautas estão presentes. Baixe o JSON só para uso interno e trate-o como dado confidencial. O PDF e JSON baixados não expiram automaticamente: compartilhe apenas por um canal interno aprovado.
4. Verifique no painel do Resend o status de entrega. A aceitação da API não significa entrega na caixa de destino.

Se os e-mails continuarem sem chegar: consulte os logs da função pela marca assessment-mail-v12 e rode no SQL Editor uma consulta exclusivamente de leitura:

```sql
select a.completed_at, a.id, n.recipient_email,
       coalesce(n.status,'sem registro') as envio, n.attempts, n.sent_at,
       n.provider_message_id, left(n.error_message,240) as detalhe
from public.assessments a
left join public.assessment_notifications n
  on n.assessment_id=a.id and n.notification_type='email'
where a.completed_at is not null
order by a.completed_at desc
limit 30;
```

Se o status for sent, a mensagem já foi aceita pelo provedor; inspecione o evento de entrega usando provider_message_id. O deploy não reenvia automaticamente diagnósticos anteriores. A nova tentativa de um registro já marcado sent respeita o histórico e não cria outro envio. Não compartilhe tokens, endereços privados, dados de clientes ou chaves ao solicitar suporte.

## 3. Testes locais

Na raiz do projeto com as dependências instaladas:
```sh
node scripts/test-v12.mjs
npx tsc --noEmit
npm run build
```

A bateria cobre as duas trilhas com cenários em atenção, estabelecido e desconhecido; cruzamentos, destinatário de teste, faixa de parada, geração de briefing e handoff. Build e TypeScript validados localmente. Os PDFs dos seis cenários foram exportados no navegador e apresentaram 4/6 páginas respectivamente; dois briefings também foram gerados. Campos excepcionalmente longos podem exigir revisão de conteúdo pelo exportador, que protege contra cortes silenciosos.
O envio de e-mail real, o acesso ao link assinado em produção e a importação pelo Experience ainda precisam ser validados nos respectivos ambientes autorizados. O ambiente de revisão é local e não grava no banco nem envia mensagens.
