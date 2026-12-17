# V13 | Experience Refinement

Extraia na raiz do projeto V12, substituindo os arquivos correspondentes.
Não contém dist, .output, node_modules, credenciais ou arquivos temporários.

Mudanças: entrada técnica em Stage e escolha dos diagnósticos, seletor de localização dos dados em alternativas, volume de 1 a 2 TB e estimativa em GB acima de 2 TB, ajustes de interação, índice, gráfico, transições, download e conclusão personalizada. O PDF não recebe a nova tela de encerramento. A lógica de destinatários e envio de e-mail permanece inalterada; a função de e-mail foi alterada apenas para formatar o volume.

Validação realizada: análise estática e transpile TypeScript/TSX sem diagnósticos sintáticos. Build completo e testes no navegador não executados neste ambiente.

Antes de publicar: npm run build; testar ambos os fluxos, download PDF, tema, celular, volume personalizado e e-mail fictício.

Para atualizar a formatação de volume no e-mail:
npx supabase functions deploy assessment-api --remote=otytofbozhmvptthzyxi --use-api

Git (após validar):
git add src supabase/functions/assessment-api/internal-email.ts APLICAR_V13.md
git commit -m "V13 - Experience Refinement"
git push origin main
