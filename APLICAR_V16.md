# Concierge Security Assessment V16 | Encerramento da revisão consultiva

## Base e escopo

Incremental para aplicar sobre a V15 já instalada. O design, gráfico, hover,
transições, conclusão, formulários, score, ordem de priorização, correlações,
banco, secrets e envio dos e-mails foram preservados. As mudanças estão na
apresentação e na camada editorial do relatório do cliente. O briefing interno
continua usando o motor e o envio da V15.

## Entrega

- Leitura guiada de até três destaques, selecionados pelo motor de priorização; sem
  pontos em atenção, destaca práticas informadas. O mapa e a navegação livre mantêm
  os 17 controles da trilha completa e os 6 controles da executiva disponíveis.
- O diagnóstico completo passa de sete para seis capítulos; o executivo permanece
  com cinco. A validação técnica está disponível em cada controle, com retorno
  à interpretação, sem exigir um capítulo adicional.
- Interpretação, orientação e evidência específicas por controle e por estado
  declarado. As relações entre respostas ficam concentradas em Conexões do
  ambiente, com até três relações iniciais e acesso a todas as demais.
- Prioridades passam a separar resultado esperado, decisão da empresa e contribuição
  da Concierge. Próximos passos descrevem a reunião do Experience, sem repetir
  a lista de perguntas técnicas. O PDF mantém 4 páginas (executivo) e 6 (completo)
  nos exemplos validados.
- Os textos são interpretações das respostas, não resultados de inspeção,
  validação de eficácia, auditoria ou certificação. Sem estimativas de perdas
  financeiras ou capítulo de impacto da operação.

## Referências técnicas

A matriz do PDF e a leitura interativa vinculam controle a fontes oficiais
aplicáveis. NIST CSF tem o código da categoria/subcategoria indicada na análise.
CIS referencia a especificação oficial de avaliação da versão 8 por controle.
NIST AI 600-1 é a referência adicional de IA generativa.

- NIST CSF 2.0 (NIST CSWP 29): https://doi.org/10.6028/NIST.CSWP.29
- CIS Controls v8 (publicação): https://learn.cisecurity.org/cis-controls-download-v8
- CIS Controls v8 (especificações): https://cas8.docs.cisecurity.org/en/latest/
- NIST AI 600-1 (perfil de IA generativa): https://doi.org/10.6028/NIST.AI.600-1

As referências são orientadoras, não comprovam cumprimento integral de um
controle nem conformidade. O diagnóstico parte das respostas do cliente.

## Aplicar

Extraia na raiz do projeto, junto de package.json, mantendo as demais pastas.
Confirme a substituição dos arquivos. Não altere configurações, dependências,
secrets nem outros arquivos. Não precisa redeployar o Supabase.

No terminal PowerShell:

```powershell
npm run build
git add src scripts/test-v16.mjs scripts/test-v16.ts APLICAR_V16.md
git commit -m "V16 - Leitura guiada e referencias tecnicas"
git push origin main
```

O Cloudflare atualiza pelo fluxo habitual. Caso haja alteração não sincronizada
no remoto, não use push forçado.

## Validação local

```powershell
node scripts/test-v12.mjs
node scripts/test-v16.mjs
```

O primeiro valida regressão de pontuação, priorização, correlações, relatórios,
e-mail e handoff. O segundo verifica os seis cenários de exemplo, o número de
capítulos, leituras e evidências específicas e presença de referências nos PDFs.
O ambiente real do cliente, Cloudflare e entrega de e-mail em produção não são
alterados por esta atualização.
