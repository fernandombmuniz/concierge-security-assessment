# Concierge Assessment V14 | Incremental sobre a V13

## O que mudou
- Jornada de devolutiva compartilhada pelas duas trilhas: visão geral, prioridades, controles e evidências, próximos passos e conclusão.
- Mapa interativo: índice legível dentro do gráfico, orientação integrada, seleção por dimensão, marcador e controle.
- Barra de navegação e download de relatório com destaque, conclusão de verdade com entrega do PDF, transições de 720 ms sem apagar toda a tela.
- Hover discreto sem borda grossa, foco de teclado preservado, validação da estimativa acima de 2 TB.
- Remoção da estimativa financeira/paramétrica de parada da devolutiva, do PDF do cliente e dos novos briefings internos. Informações declaradas de continuidade continuam disponíveis para o levantamento. Cálculos legados armazenados não são alterados.
- Mantidos a escolha do diagnóstico na entrada, a metodologia de pontuação, as regras de prioridade, o encaminhamento existente, o destinatário de teste e os links internos.
- PDF exportado a partir de uma cópia independente do relatório, sem alterar a tela ativa.

## Aplicar
1. Extraia o ZIP na raiz do repositório em que a V13 já está aplicada (a pasta que contém package.json), aceitando substituir os arquivos existentes.
2. No terminal dessa pasta, execute:
   ```powershell
   npm run build
   ```
3. Atualize apenas a função alterada, para que os novos briefings internos não incluam a referência financeira. Use o projeto correto que apareceu no seu `npx supabase projects list`:
   ```powershell
   npx supabase functions deploy assessment-api --remote=otytofbozhmvptthzyxi --use-api
   ```
   Nenhuma migração SQL ou alteração de secrets é necessária.
4. Se o build e o deploy passarem, publique o frontend pelo fluxo habitual do GitHub/Cloudflare. Confira `git status` antes de adicionar arquivos; não inclua arquivos de segredo ou temporários.
   ```powershell
   git add src supabase/functions/assessment-api/internal-email.ts scripts/test-v12.ts APLICAR_V14.md
   git commit -m "V14 - Refinamento da devolutiva"
   git push origin main
   ```
   Caso o Git indique alterações remotas não sincronizadas, não use push forçado.

## Verificações locais
- TypeScript, build e seis cenários de regressão (2 trilhas, 3 estados); exportação PDF de 4 e 6 páginas em exemplos.
- Prévia de ambas as jornadas, desktop e mobile; navegação e download na rota real do diagnóstico completo com dados de teste locais.
- Para repetir a prévia local: `npm run dev`; abra `/executive?revisao=1` e selecione “Experiência interativa”.
- Envio real do e-mail, permissões de deploy e ambiente publicado precisam de validação após a instalação. A entrega não executa deploy nem modifica dados do cliente.
