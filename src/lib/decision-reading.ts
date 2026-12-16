import type {AssessmentReportModel,ReportControl} from './assessment-report';
import {concernContext} from '../../supabase/functions/_shared/concern-context.ts';

const topics:Record<string,[string,string,string,string]>={
 owner:['Responsável pela TI','Sem alguém designado para decidir, o bloqueio de uma conta ou a interrupção de um serviço pode aguardar autorização.','Quem assume a decisão e quem substitui essa pessoa?','GV.RR'],
 mfa:['Segunda confirmação','Se uma senha for exposta, a conta pode permitir acesso a mensagens, documentos ou aprovações financeiras.','Quais acessos ao e-mail, financeiro e administração ainda dependem só da senha?','PR.AA'],
 backup:['Cópias de segurança','Recuperar arquivos e voltar a atender clientes são etapas diferentes. A retomada depende também dos sistemas que usam esses arquivos.','Qual serviço precisa voltar primeiro e quando foi recuperado pela última vez?','PR.DS-11'],
 restore:['Restauração','O tempo de restaurar os dados pode superar o prazo que a operação tolera sem o serviço.','Quanto tempo levou o último teste, incluindo a abertura do sistema pela equipe?','PR.DS-11'],
 isolation:['Separação das cópias','Se o mesmo acesso permitir alterar originais e cópias, um incidente pode comprometer as duas fontes de recuperação.','Qual cópia continuaria acessível se o ambiente principal fosse perdido?','PR.DS-11'],
 'after-hours':['Fora do expediente','Entre o primeiro alerta e a autorização para agir, outros serviços podem ser afetados.','Se o aviso chegasse às 2h, quem poderia agir sem esperar pelo próximo expediente?','RS.MA'],
 incident:['Resposta a incidentes','Se não houver uma ordem de acionamento conhecida, duas equipes podem esperar uma pela outra enquanto o serviço permanece indisponível.','Quem coordena a primeira decisão e como comunica a direção?','RS.MA'],
 ai:['Uso de IA','Um funcionário pode enviar dados de clientes a uma ferramenta externa sem saber quais informações a empresa permite compartilhar.','Que tipo de dado precisa ser retirado de uma solicitação antes de usar IA?','GV.PO'],
 shared:['Contas compartilhadas','Uma conta usada por várias pessoas dificulta identificar quem alterou um documento ou autorizou uma ação.','Quais operações precisam ser associadas a uma pessoa específica?','PR.AA'],
 offboarding:['Desligamentos','Uma credencial ainda válida pode manter o acesso a informações depois do desligamento.','Como confirmar a remoção do acesso ao e-mail e aos sistemas externos?','PR.AA'],
 firewall:['Proteção da conexão','Manter a conexão disponível e controlar os acessos à rede são tarefas distintas. É preciso identificar qual equipamento aplica as regras.','Onde a empresa controla as conexões e quem revisa as exceções?','PR.IR'],
 threat:['Prevenção na rede','A compra do equipamento não esclarece quais comunicações ele consegue interromper hoje.','Quais políticas estão ativas e como a equipe acompanha os bloqueios?','DE.CM'],
 monitoring:['Alertas da rede','Uma conexão suspeita pode se repetir sem que alguém relacione os eventos e decida como agir.','Quem investiga um alerta de rede até a conclusão?','DE.CM'],
 reporting:['Relatórios da rede','Sem uma revisão das ocorrências, falhas recorrentes podem seguir sem um responsável pela correção.','Qual decisão foi tomada a partir da última revisão de eventos?','GV.OV'],
 endpoint:['Proteção dos dispositivos','Um único equipamento comprometido pode interromper a rotina de quem depende dele e expor os arquivos aos quais ele tem acesso.','Como a equipe identifica equipamentos que ficaram sem proteção?','PR.PS'],
 protection:['Computadores e notebooks','Uma proteção instalada pode emitir um alerta sem que alguém avalie a tempo quais arquivos ou contas foram afetados.','Quem recebe e acompanha um alerta até a resolução?','DE.CM'],
 'endpoint-response':['Alertas dos dispositivos','Atrasos para avaliar um alerta podem prolongar a exposição de arquivos compartilhados.','Quem pode autorizar o isolamento de um computador usado pela operação?','RS.MA'],
 inventory:['Inventário','Uma máquina fora do inventário pode ficar de fora das atualizações e do acompanhamento de alertas.','Como é feita a comparação entre a lista de máquinas e a cobertura real?','ID.AM'],
 vulnerability:['Correções','Adiar uma correção em um sistema crítico prolonga a exposição. Interrompê-lo sem planejamento também pode afetar o atendimento.','Como a empresa escolhe o que corrigir primeiro e em qual janela?','ID.RA'],
};
export function insight(c:ReportControl){
 let [title,impact,question,ref]=topics[c.id]??[c.title,c.impact,c.action,''];
 const answer=c.informed.replace(/^[^:]{1,85}:\s*/,'').replace(/\.$/,'');
 if(c.id==='restore'&&/nunca|desconhecido|não sei|não informado/i.test(answer)){
   question=/nunca/i.test(answer)?'Qual serviço deve ser recuperado no primeiro teste e qual prazo a equipe precisa atingir?':'Há registro de uma restauração que inclua o retorno do serviço?';
 }
 if(c.id==='backup'&&/sem backup|ausente|sem processo/i.test(answer)){
   question='Qual informação seria mais difícil de reconstruir após uma perda?';
   impact='Sem uma rotina de cópias identificada, a retomada pode exigir a reconstrução manual de documentos e registros.';
 }
 if(c.id==='backup'&&/não confirmada/i.test(answer))question='Há um teste que mostre quanto tempo seria necessário para retomar o serviço mais importante?';
 if(c.id==='mfa'&&c.state==='confirmed')question='Como a segunda confirmação é aplicada a contas novas e aos acessos administrativos?';
 if(c.id==='owner'&&c.state==='confirmed')question='Quem assume as decisões quando o responsável principal está indisponível?';
 return {title,answer,ref,question,impact:c.state==='not-applicable'?impact:c.impact};
}
export function decision(m:AssessmentReportModel,priorities:ReportControl[]){
 const key=concernContext(m.concern).key;
 const has=(...ids:string[])=>m.controls.some(c=>ids.includes(c.id)&&c.state==='attention');
 const known=(id:string)=>m.controls.find(c=>c.id===id&&c.state==='confirmed');
 const first=priorities[0];
 if(!first)return {title:'O que já funciona e precisa ser preservado?',reason:'As respostas indicam práticas em uso. O próximo passo é identificar quais serviços e pessoas estão cobertos.'};
 if(first.state==='unknown')return {title:'Quais proteções a empresa consegue confirmar?',reason:'As respostas em aberto indicam o que esclarecer com a equipe. Uma dúvida sobre um controle não significa que ele esteja ausente.'};
 const title={invasion:'Se os sistemas fossem bloqueados, como a empresa voltaria a operar?',data_loss:'Quais dados sua empresa conseguiria recuperar hoje?',downtime:'Qual atividade precisa voltar primeiro depois de uma parada?',fraud:'Quem confirma uma solicitação financeira fora da rotina?',leak:'Quem consegue acessar e compartilhar os dados da empresa?',compliance:'Quem responde pela proteção dos dados da empresa?',general:insight(first).question}[key];
 const openings:Record<string,string>={
  invasion:'Começamos pela capacidade que mais ajuda a limitar uma ocorrência ou recuperar a operação, conforme as respostas.',
  data_loss:'A primeira validação precisa esclarecer quais informações são essenciais para a empresa e quais recursos permitem protegê-las.',
  downtime:'A ordem sugerida parte do que sustenta os serviços essenciais e da capacidade de agir quando houver uma interrupção.',
  fraud:'Começamos pelas condições que ajudam a verificar identidades, solicitações e acessos importantes.',
  leak:'A ordem considera quem consegue alcançar as informações, como os dispositivos são protegidos e quais práticas limitam a exposição.',
  compliance:'Começamos pelo controle que merece maior atenção pelas respostas, considerando as responsabilidades e as evidências necessárias.',
  general:'As respostas indicam onde concentrar a primeira validação, antes de discutir mudanças ou investimentos.',
 };
 let reason=openings[key]+' Primeiro destaque: '+insight(first).title.toLocaleLowerCase('pt-BR')+'.';
 if(first.id==='owner'&&has('mfa','ai'))reason='A primeira decisão é definir quem coordena a proteção dos dados. Essa pessoa poderá reunir os responsáveis por '+[has('mfa')?'rever os acessos importantes':'',has('ai')?'orientar o uso de informações em ferramentas de IA':''].filter(Boolean).join(' e ')+'.';
 else if(['restore','backup','isolation'].includes(first.id)&&has('after-hours','incident'))reason='A parada inclui o tempo até alguém agir e o tempo para recuperar o serviço. Começamos pela recuperação para saber qual atividade precisa voltar primeiro e quanto tempo resta para a equipe reagir.';
 else if(first.id==='mfa'&&has('shared','offboarding','ai'))reason='Começamos pelos acessos porque uma conta pode abrir vários sistemas. '+(has('shared','offboarding')?'Depois, vale verificar se cada acesso continua ligado à pessoa certa.':'Também é preciso saber quais dados essas pessoas podem encaminhar a serviços de IA.');
 else if(first.id==='after-hours'&&known('owner'))reason=known('owner')!.informed+' O ponto a esclarecer é se essa mesma estrutura consegue receber o aviso e autorizar uma ação fora do expediente.';
 else if(first.id==='mfa'&&key==='fraud')reason='Uma solicitação de pagamento enviada por uma conta legítima pode parecer confiável. A primeira decisão é identificar quais contas autorizam pagamentos e como uma alteração bancária é confirmada.';
 return {title,reason};
}
