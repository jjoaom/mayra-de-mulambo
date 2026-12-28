import fs from 'fs';
function fixFile(f) {
  let s = fs.readFileSync(f,'utf8');
  const o = s;
  const reps = [
    [/Posi��o/g,'Posição'],[/cat�logo/g,'catálogo'],[/� distribu�da/g,'é distribuída'],
    [/bot�o/g,'botão'],[/n�o/g,'não'],[/formul�rio/g,'formulário'],
    [/M�scara/g,'Máscara'],[/eros�o/g,'erosão'],[/l�nguas/g,'línguas'],
    [/Ondula��o/g,'Ondulação'],[/cintila��o/g,'cintilação'],[/ch�o/g,'chão'],[/mant�m/g,'mantém'],
    [/espa�o/g,'espaço'],[/grada��o/g,'gradação'],[/separa��o/g,'separação'],[/satura��o/g,'saturação'],
    [/�ptica/g,'óptica'],[/gr�o/g,'grão'],[/tamb�m/g,'também'],[/convers�o/g,'conversão'],
    [/s�o/g,'são'],[/S�o/g,'São'],[/fun��o/g,'função'],[/Lan�a/g,'Lança'],
    [/Intera��o/g,'Interação'],[/anima��o/g,'animação'],[/P�s-processamento/g,'Pós-processamento'],
    [/cinematogr�fica/g,'cinematográfica'],[/n�o/g,'não'],[/clar�o/g,'clarão'],[/Clar�o/g,'Clarão'],
  ];
  for (const [a,b] of reps) s = s.replace(a,b);
  // generic remaining: replace � followed by common chars
  if (s !== o) { fs.writeFileSync(f,s,'utf8'); console.log('fixed',f); }
  else console.log('nochange',f);
}
['src/components/cards/ServiceCard.tsx','src/components/sections/ritual/fire.ts','src/components/sections/ritual/post.ts','src/components/sections/ritual/scene.ts'].forEach(fixFile);
