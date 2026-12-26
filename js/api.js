/* Modo demonstração: ativa sozinho enquanto a API_URL não for
   trocada pela URL real. Serve para você ver o site funcionando. */
const EH_DEMO = CONFIG.API_URL.indexOf('COLE_SEU_ID') !== -1;

const DEMO = {
  cardapio: () => [
    { id:1, nome:'Coxinha de frango',   descricao:'Massa leve, recheio cremoso', categoria:'Salgados fritos', preco:6.5,  destaque:true,  foto:'' },
    { id:2, nome:'Empada de palmito',   descricao:'Massa quebradiça',             categoria:'Assados',         preco:8.0,  destaque:true,  foto:'' },
    { id:3, nome:'Quibe assado',        descricao:'Recheio de carne temperada',   categoria:'Assados',         preco:7.0,  destaque:false, foto:'' },
    { id:4, nome:'Esfiha de carne',     descricao:'Torta árabe fechada',          categoria:'Assados',         preco:6.0,  destaque:false, foto:'' },
    { id:5, nome:'Pastel de queijo',    descricao:'Frito na hora',                categoria:'Salgados fritos', preco:5.5,  destaque:false, foto:'' },
    { id:6, nome:'Mini churros',        descricao:'Com doce de leite',            categoria:'Doces',           preco:4.0,  destaque:false, foto:'' }
  ],
  config: () => ({
    nome_loja: 'Sousas Salgados (demonstração)',
    whatsapp: CONFIG.WHATSAPP,
    endereco: 'Rua Exemplo, 123 — Centro',
    horario: 'Ter a Dom, 18h às 23h'
  }),
  taxas: () => [
    { bairro:'Centro', valor:8,  tempo_estimado:'30 min' },
    { bairro:'Bela Vista', valor:12, tempo_estimado:'40 min' }
  ]
};

async function apiGet(acao) {
  if (EH_DEMO) return DEMO[acao] ? DEMO[acao]() : [];

  const url = new URL(CONFIG.API_URL);
  url.searchParams.set('acao', acao);

  const resposta = await fetch(url.toString());
  const json = await resposta.json();
  if (!json.ok) throw new Error(json.erro || 'Falha na consulta');
  return json.dados;
}

async function apiPost(corpo) {
  if (EH_DEMO) {
    await new Promise(r => setTimeout(r, 400));
    return { ok:true, codigo:'DEMO-0001', total:0 };
  }

  // text/plain evita a verificação prévia que o Apps Script não atende
  const resposta = await fetch(CONFIG.API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(corpo)
  });

  const json = await resposta.json();
  if (!json.ok) throw new Error(json.erro || 'Falha ao gravar');
  return json;
}