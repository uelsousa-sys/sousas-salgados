/* ---------- Estado ---------- */
let catalogo = [];
let categoriasSelecionada = '';
let termoBusca = '';
let taxas = [];
let configLoja = {};
let carrinho = carregarCarrinho();

/* ---------- Utilidades ---------- */
const moeda = new Intl.NumberFormat('pt-BR', { style:'currency', currency:'BRL' });

function escapar(texto) {
  return String(texto == null ? '' : texto)
    .replace(/&/g,'&amp;').replace(/</g,'&lt;')
    .replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function carregarCarrinho() {
  try {
    const bruto = JSON.parse(localStorage.getItem('carrinho') || '[]');
    if (!Array.isArray(bruto)) return [];
    return bruto
      .map(i => ({ produto_id: Number(i.produto_id), quantidade: Number(i.quantidade) || 0 }))
      .filter(i => i.produto_id > 0 && i.quantidade > 0);
  } catch (e) { return []; }
}

function limparCarrinhoInvalido() {
  const antes = carrinho.length;
  carrinho = carrinho.filter(i => catalogo.some(p => Number(p.id) === i.produto_id));
  if (carrinho.length !== antes) salvarCarrinho();
}

function salvarCarrinho() {
  localStorage.setItem('carrinho', JSON.stringify(carrinho));
}

function mostrarAviso(texto, tipo) {
  const el = document.getElementById('aviso');
  el.className = 'aviso' + (tipo === 'erro' ? ' aviso--erro' : '');
  el.textContent = texto;
  el.hidden = false;
}

/* ---------- Inicialização ---------- */
document.addEventListener('DOMContentLoaded', iniciar);

async function iniciar() {
  ligarEventos();   // primeiro: os cliques já funcionam mesmo se a API falhar

  try {
    const [produtos, cfg, listaTaxas] = await Promise.all([
      apiGet('cardapio'), apiGet('config'), apiGet('taxas')
    ]);
    catalogo = (produtos || []).sort((a, b) => (b.destaque ? 1 : 0) - (a.destaque ? 1 : 0));
    configLoja = cfg || {};
    taxas = listaTaxas || [];
  } catch (erro) {
    mostrarAviso('Não foi possível carregar o cardápio agora. Tente novamente em instantes.', 'erro');
  }

  limparCarrinhoInvalido();
  aplicarConfig();
  preencherBairros();
  montarChips();
  desenharCatalogo();
  desenharCarrinho();

  if (EH_DEMO) {
    mostrarAviso('Modo demonstração: preencha API_URL em js/config.js.', '');
  }
}

function aplicarConfig() {
  if (configLoja.nome_loja) {
    document.getElementById('nomeLoja').textContent = configLoja.nome_loja;
    document.getElementById('rodapeLoja').textContent = configLoja.nome_loja;
    document.title = configLoja.nome_loja + ' — Cardápio';
  }
  document.getElementById('infoHorario').textContent = configLoja.horario || '';
  document.getElementById('infoEndereco').textContent = configLoja.endereco || '';
  document.getElementById('rodapeEndereco').textContent = configLoja.endereco || '';

  const numero = String(configLoja.whatsapp || CONFIG.WHATSAPP).replace(/\D/g, '');
  document.getElementById('linkWhats').href = 'https://wa.me/' + numero;
}

/* ---------- Vitrine ---------- */
function montarChips() {
  const nav = document.getElementById('chips');
  const categorias = [...new Set(catalogo.map(p => p.categoria).filter(Boolean))];
  nav.innerHTML = '';

  const criar = (rotulo, valor) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'chip';
    b.textContent = rotulo;
    b.setAttribute('aria-pressed', String(categoriasSelecionada === valor));
    b.addEventListener('click', () => {
      categoriasSelecionada = valor;
      montarChips();
      desenharCatalogo();
    });
    return b;
  };

  nav.appendChild(criar('Todos', ''));
  categorias.forEach(c => nav.appendChild(criar(c, c)));
}

function desenharCatalogo() {
  const lista = document.getElementById('lista');

  if (!catalogo.length) {
    lista.innerHTML = '<p class="vazio">Nenhum produto disponível no momento.</p>';
    return;
  }

  const filtrados = catalogo.filter(p => {
    const porCategoria = !categoriasSelecionada || p.categoria === categoriasSelecionada;
    const porBusca = !termoBusca ||
      String(p.nome).toLowerCase().indexOf(termoBusca) !== -1;
    return porCategoria && porBusca;
  });

  if (!filtrados.length) {
    lista.innerHTML = '<p class="vazio">Nenhum produto encontrado para essa busca.</p>';
    return;
  }

  lista.innerHTML = filtrados.map(p => {
    const imagem = p.foto
      ? `<img src="${escapar(p.foto)}" alt="${escapar(p.nome)}" loading="lazy">`
      : `<div class="sem-foto" aria-hidden="true">${escapar(String(p.nome || '?').charAt(0).toUpperCase())}</div>`;

    return `
      <article class="card">
        ${imagem}
        <div class="card__corpo">
          <h3>${escapar(p.nome)}</h3>
          <p class="card__desc">${escapar(p.descricao || '')}</p>
          <p class="card__preco">${moeda.format(Number(p.preco))}</p>
          <button type="button" class="btn-adicionar" data-id="${Number(p.id)}">
            Adicionar ao carrinho
          </button>
        </div>
      </article>`;
  }).join('');
}

/* ---------- Carrinho ---------- */
function adicionar(produtoId) {
  const item = carrinho.find(i => i.produto_id === produtoId);
  if (item) {
    item.quantidade++;
  } else {
    carrinho.push({ produto_id: produtoId, quantidade: 1 });
  }
  salvarCarrinho();
  desenharCarrinho();
}

function alterarQuantidade(produtoId, delta) {
  const item = carrinho.find(i => i.produto_id === produtoId);
  if (!item) return;
  item.quantidade += delta;
  if (item.quantidade < 1) {
    carrinho = carrinho.filter(i => i.produto_id !== produtoId);
  }
  salvarCarrinho();
  desenharCarrinho();
}

function remover(produtoId) {
  carrinho = carrinho.filter(i => i.produto_id !== produtoId);
  salvarCarrinho();
  desenharCarrinho();
}

function tipoEscolhido() {
  const marcado = document.querySelector('input[name="tipo"]:checked');
  return marcado ? marcado.value : 'retirada';
}

function taxaAtual() {
  if (tipoEscolhido() === 'retirada') return 0;
  const b = document.getElementById('bairro').value;
  const t = taxas.find(x => String(x.bairro || '').trim() === b);
  return t ? Number(String(t.valor).replace(',', '.')) || 0 : 0;
}

function calcularTotais() {
  const subtotal = carrinho.reduce((soma, item) => {
    const p = catalogo.find(x => Number(x.id) === item.produto_id);
    return soma + (p ? Number(p.preco) * item.quantidade : 0);
  }, 0);
  const entrega = taxaAtual();
  return { subtotal, entrega, total: subtotal + entrega };
}

function desenharCarrinho() {
  const listaItens = document.getElementById('itensCarrinho');
  const vazio = document.getElementById('carrinhoVazio');
  const itensValidos = carrinho.filter(i => catalogo.some(p => Number(p.id) === i.produto_id));

  listaItens.innerHTML = '';
  vazio.hidden = itensValidos.length > 0;

  itensValidos.forEach(item => {
    const p = catalogo.find(x => Number(x.id) === item.produto_id);
    const li = document.createElement('li');
    li.className = 'item';
    li.innerHTML = `
      <div class="item__info">
        <p class="item__nome">${escapar(p.nome)}</p>
        <p class="item__preco">${moeda.format(Number(p.preco))} cada</p>
      </div>
      <div class="qtd">
        <button type="button" data-acao="menos" aria-label="Diminuir ${escapar(p.nome)}">−</button>
        <span>${item.quantidade}</span>
        <button type="button" data-acao="mais" aria-label="Aumentar ${escapar(p.nome)}">+</button>
      </div>
      <button type="button" class="btn-remover" data-acao="remover">Remover</button>`;

    li.querySelector('[data-acao="menos"]')
      .addEventListener('click', () => alterarQuantidade(item.produto_id, -1));
    li.querySelector('[data-acao="mais"]')
      .addEventListener('click', () => alterarQuantidade(item.produto_id, 1));
    li.querySelector('[data-acao="remover"]')
      .addEventListener('click', () => remover(item.produto_id));

    listaItens.appendChild(li);
  });

  const totais = calcularTotais();
  document.getElementById('subtotal').textContent = moeda.format(totais.subtotal);
  document.getElementById('total').textContent = moeda.format(totais.total);

  const mostrarTaxa = tipoEscolhido() === 'entrega' && totais.entrega > 0;
  document.getElementById('linhaTaxa').hidden = !mostrarTaxa;
  document.getElementById('taxa').textContent = moeda.format(totais.entrega);

  const quantidade = itensValidos.reduce((s, i) => s + i.quantidade, 0);
  document.getElementById('contadorItens').textContent = String(quantidade);
}

/* ---------- Painel lateral ---------- */
function abrirCarrinho() {
  document.getElementById('drawer').setAttribute('aria-hidden', 'false');
  document.getElementById('fundo').hidden = false;
  document.getElementById('btnFechar').focus();
}

function fecharCarrinho() {
  document.getElementById('drawer').setAttribute('aria-hidden', 'true');
  document.getElementById('fundo').hidden = true;
  document.getElementById('btnCarrinho').focus();
}

/* ---------- Eventos ---------- */
function ligarEventos() {
  if (ligarEventos.pronto) return;
  ligarEventos.pronto = true;

  const on = (id, evento, fn) => {
    const el = document.getElementById(id);
    if (el) el.addEventListener(evento, fn);
  };

  on('btnCarrinho', 'click', abrirCarrinho);
  on('btnFechar', 'click', fecharCarrinho);
  on('fundo', 'click', fecharCarrinho);
  on('lista', 'click', e => {
    const b = e.target.closest('.btn-adicionar');
    if (!b) return;
    adicionar(Number(b.dataset.id));
    abrirCarrinho();
  });
  on('busca', 'input', e => {
    termoBusca = e.target.value.trim().toLowerCase();
    desenharCatalogo();
  });
  on('bairro', 'change', desenharCarrinho);
  on('formPedido', 'submit', finalizar);

  document.querySelectorAll('input[name="tipo"]').forEach(r => {
    r.addEventListener('change', () => {
      const entrega = tipoEscolhido() === 'entrega';
      const ce = document.getElementById('campoEndereco');
      const cb = document.getElementById('campoBairro');
      if (ce) ce.hidden = !entrega;
      if (cb) cb.hidden = !entrega;
      desenharCarrinho();
    });
  });

  document.addEventListener('keydown', e => {
    const d = document.getElementById('drawer');
    if (e.key === 'Escape' && d && d.getAttribute('aria-hidden') === 'false') fecharCarrinho();
  });
}

function preencherBairros() {
  const select = document.getElementById('bairro');
  if (!select) return;                       // se o campo não existe, não quebra
  select.innerHTML = '';

  const inicial = document.createElement('option');
  inicial.value = '';
  inicial.textContent = 'Selecione o bairro';
  select.appendChild(inicial);

  taxas.forEach(t => {
    const nome = String(t.bairro || '').trim();
    if (!nome) return;
    const valor = Number(String(t.valor).replace(',', '.'));
    const opt = document.createElement('option');
    opt.value = nome;
    opt.textContent = nome + (valor > 0 ? ' (+ ' + moeda.format(valor) + ')' : ' (grátis)');
    select.appendChild(opt);
  });

  let aviso = document.getElementById('avisoBairro');
  if (!aviso) {
    aviso = document.createElement('p');
    aviso.id = 'avisoBairro';
    aviso.className = 'aviso aviso--erro';
    select.parentNode.appendChild(aviso);
  }
  aviso.hidden = taxas.length > 0;
  aviso.textContent = 'Nenhum bairro cadastrado. Escolha Retirada para finalizar o pedido.';
}

/* ---------- Finalização do pedido ---------- */
async function finalizar(evento) {
  evento.preventDefault();

  const erroEl = document.getElementById('erroForm');
  erroEl.hidden = true;

  const nome = document.getElementById('nome').value.trim();
  const whatsapp = document.getElementById('whatsapp').value.replace(/\D/g, '');
  const tipo = tipoEscolhido();
  const endereco = document.getElementById('endereco').value.trim();
  const bairro = document.getElementById('bairro').value;
  const observacao = document.getElementById('observacao').value.trim();

  const valido = carrinho.length > 0 &&
    nome.length >= 2 &&
    whatsapp.length >= 10 &&
    (tipo === 'retirada' || (endereco.length >= 5 && bairro));

  if (!valido) {
    let mensagem = 'Revise os dados: ';
    if (!carrinho.length) mensagem += 'o carrinho está vazio; ';
    if (nome.length < 2) mensagem += 'informe seu nome; ';
    if (whatsapp.length < 10) mensagem += 'informe um WhatsApp válido; ';
    if (tipo === 'entrega' && endereco.length < 5) mensagem += 'informe o endereço; ';
    if (tipo === 'entrega' && !bairro) mensagem += 'escolha o bairro; ';
    erroEl.textContent = mensagem;
    erroEl.hidden = false;
    return;
  }

  const botao = document.getElementById('btnFinalizar');
  botao.disabled = true;
  botao.textContent = 'Enviando…';

  try {
    const totais = calcularTotais();
    const pedido = await apiPost({
      acao: 'encomenda',
      cliente_nome: nome,
      whatsapp: whatsapp,
      tipo: tipo,
      endereco: endereco,
      bairro: bairro,
      observacao: observacao,
      taxa_entrega: totais.entrega,
      itens: carrinho.map(i => ({ produto_id: i.produto_id, quantidade: i.quantidade }))
    });

    const codigo = pedido.codigo || 'PEDIDO';
    const totalFinal = Number(pedido.total) || totais.total;

    const linhas = carrinho.map(item => {
      const p = catalogo.find(x => Number(x.id) === item.produto_id);
      return `• ${item.quantidade}x ${p.nome} — ${moeda.format(Number(p.preco) * item.quantidade)}`;
    }).join('\n');

    const texto =
      `*Pedido ${codigo}*\n` +
      `${linhas}\n` +
      (totais.entrega > 0 ? `Entrega: ${moeda.format(totais.entrega)}\n` : '') +
      `*Total: ${moeda.format(totalFinal)}*\n` +
      `Nome: ${nome}\n` +
      `Recebimento: ${tipo}` +
      (tipo === 'entrega' ? `\nEndereço: ${endereco}, ${bairro}` : '') +
      (observacao ? `\nObservação: ${observacao}` : '');

    const numero = String(configLoja.whatsapp || CONFIG.WHATSAPP).replace(/\D/g, '');
    window.open(`https://wa.me/${numero}?text=${encodeURIComponent(texto)}`, '_blank');

    carrinho = [];
    salvarCarrinho();
    desenharCarrinho();

    erroEl.className = 'aviso';
    erroEl.textContent = `Pedido ${codigo} registrado. Confirme o envio no WhatsApp que abriu.`;
    erroEl.hidden = false;
    document.getElementById('formPedido').reset();
  } catch (erro) {
    erroEl.className = 'aviso aviso--erro';
    erroEl.textContent = 'Não conseguimos registrar o pedido agora: ' + erro.message;
    erroEl.hidden = false;
  } finally {
    botao.disabled = false;
    botao.textContent = 'Finalizar pedido';
  }
}

/* As listas de bairros chegam da API depois do DOM: recarrega assim que possível */
document.addEventListener('DOMContentLoaded', () => {
  const original = montarChips;
  setTimeout(preencherBairros, 800);
});