import fs from 'fs';
function fix(f, pairs){
  let s=fs.readFileSync(f,'utf8'); const o=s;
  for(const [a,b] of pairs) s=s.split(a).join(b);
  if(s!==o){fs.writeFileSync(f,s,'utf8'); console.log('fixed',f);} else console.log('nochange',f);
}
fix('src/components/cards/ServiceCard.tsx',[
  ['/** Posi��o no cat�logo (define o lado de onde a carta � distribu�da). */','/** Posição no catálogo (define o lado de onde a carta é distribuída). */'],
  ['* O bot�o n�o abre o WhatsApp direto: ele marca a consulta no formul�rio','* O botão não abre o WhatsApp direto: ele marca a consulta no formulário'],
]);
fix('src/components/sections/ritual/fire.ts',[
  ['// M�scara do corpo + eros�o irregular na ponta (l�nguas soltas)','// Máscara do corpo + erosão irregular na ponta (línguas soltas)'],
  ['// Ondula��o de brilho subindo pela chama','// Ondulação de brilho subindo pela chama'],
  ['attribute vec4 aMisc;   // fase, tamanho, tom (0 quente -> 1 rubro), cintila��o','attribute vec4 aMisc;   // fase, tamanho, tom (0 quente -> 1 rubro), cintilação'],
  ['Sigilo de fogo no ch�o: preserva a arte original (ouro/rubro) e a mant�m viva','Sigilo de fogo no chão: preserva a arte original (ouro/rubro) e a mantém viva'],
  ['// Brasa viva percorrendo o sigilo devagar, com cintila��o fina por cima','// Brasa viva percorrendo o sigilo devagar, com cintilação fina por cima'],
]);
fix('src/components/sections/ritual/post.ts',[
  ['espa�o linear (o fogo passa de 1.0 e floresce de verdade) e a grada��o','espaço linear (o fogo passa de 1.0 e floresce de verdade) e a gradação'],
  ['final aplica separa��o de tons, satura��o, vinheta �ptica e gr�o fino.','final aplica separação de tons, saturação, vinheta óptica e grão fino.'],
  ['O tone mapping (ACES) e a convers�o sRGB acontecem no OutputPass interno','O tone mapping (ACES) e a conversão sRGB acontecem no OutputPass interno'],
  ['// Separa��o de tons: sombras puxam para o luar frio,','// Separação de tons: sombras puxam para o luar frio,'],
  ['// Satura��o levemente maior para o fogo n�o lavar','// Saturação levemente maior para o fogo não lavar'],
  ['// Gr�o de filme bem fino: tamb�m funciona como dither contra banding','// Grão de filme bem fino: também funciona como dither contra banding'],
]);
fix('src/components/sections/ritual/scene.ts',[
  ['pavio incandescente e halo). As geometrias s�o assadas por material e','pavio incandescente e halo). As geometrias são assadas por material e'],
  ['* Monta a cena da Encruzilhada Viva no host e devolve a fun��o de limpeza.','* Monta a cena da Encruzilhada Viva no host e devolve a função de limpeza.'],
  ['* Lan�a se o contexto WebGL n�o puder ser criado (o chamador mostra o fallback).','* Lança se o contexto WebGL não puder ser criado (o chamador mostra o fallback).'],
  ['// Preenchimento frontal suave (n�o compete com o luar)','// Preenchimento frontal suave (não compete com o luar)'],
  ['Ch�o de pedra/terra e clar�o do fogo','Chão de pedra/terra e clarão do fogo'],
  ['Sigilo de fogo no ch�o (arte do logo, mantida viva pelo shader)','Sigilo de fogo no chão (arte do logo, mantida viva pelo shader)'],
  ['P�s-processamento HDR (bloom + grada��o cinematogr�fica)','Pós-processamento HDR (bloom + gradação cinematográfica)'],
  ['Intera��o, anima��o e ciclo de vida','Interação, animação e ciclo de vida'],
  ['// Fogo em shader + fagulhas em GPU + sigilo vivo no ch�o','// Fogo em shader + fagulhas em GPU + sigilo vivo no chão'],
]);
