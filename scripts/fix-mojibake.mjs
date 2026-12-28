import fs from 'fs';
import path from 'path';

function walk(dir) {
  let out = [];
  for (const e of fs.readdirSync(dir, {withFileTypes:true})) {
    const p = path.join(dir,e.name);
    if (e.isDirectory()) out.push(...walk(p));
    else if (/\.(tsx?|css|html|md)$/.test(e.name)) out.push(p);
  }
  return out;
}

const files = walk('src');
let changed = 0;
for (const f of files) {
  const s = fs.readFileSync(f,'utf8');
  if (!/[ÃÂâ�]/.test(s)) continue;
  // Try to fix mojibake: latin1->utf8 for sequences that look like broken UTF-8
  let fixed = s;
  // Replace common mojibake
  const map = [
    ['Navega��ǜo','Navegação'],['navega��ǜo','navegação'],['Se��ǜo','Seção'],['se��ǜo','seção'],
    ['Se����es','Seções'],['sǜo','são'],['visǜo','visão'],['posi��ǜo','posição'],['Posi��o','Posição'],
    ['Catǭlogo','Catálogo'],['cat�logo','catálogo'],['bot�o','botão'],['n�o','não'],['estǭ','está'],
    ['�?"','—'],['in��cio','início'],['Apresenta��ǜo','Apresentação'],['��','çã'],['Ǹ','ê'],
    ['M�scara','Máscara'],['eros�o','erosão'],['l�nguas','línguas'],['Ondula��o','Ondulação'],
    ['cintila��o','cintilação'],['ch�o','chão'],['mant�m','mantém'],['espa�o','espaço'],
    ['grada��o','gradação'],['separa��o','separação'],['satura��o','saturação'],['�ptica','óptica'],
    ['gr�o','grão'],['tamb�m','também'],['n�o','não'],['convers�o','conversão'],
    ['fun��o','função'],['Lan�a','Lança'],['n�o','não'],['Intera��o','Interação'],['anima��o','animação'],
    ['cart�','cartá'],['distribu�da','distribuída'],['formul�rio','formulário'],['rodapǸ','rodapé'],['mistǸrio','mistério'],
    ['P�s-processamento','Pós-processamento'],['cinematogr�fica','cinematográfica'],['Preenchimento','Preenchimento'],
    ['Claras?o do fogo','Clarão do fogo'],['s�o','são'],['S�o','São']
  ];
  for (const [a,b] of map) fixed = fixed.split(a).join(b);
  // also try latin1->utf8 for remaining Ã sequences
  if (/[Ã]/.test(fixed)) {
    try {
      const trial = Buffer.from(fixed, 'latin1').toString('utf8');
      // accept if it reduced Ã markers
      const before = (fixed.match(/Ã/g)||[]).length;
      const after = (trial.match(/Ã/g)||[]).length;
      if (after < before) fixed = trial;
    } catch {}
  }
  if (fixed !== s) { fs.writeFileSync(f, fixed, 'utf8'); console.log('fixed', f); changed++; }
}
console.log('changed', changed);
