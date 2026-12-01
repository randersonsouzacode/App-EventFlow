import { Share, Linking, Alert } from 'react-native';

const MESES_CURTOS = ['JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ'];

/**
 * Converte 'YYYY-MM-DD' em Date local (sem problema de fuso).
 */
export function parseDataEvento(iso) {
  if (!iso || typeof iso !== 'string') return null;
  const [y, m, d] = iso.split('T')[0].split('-').map(Number);
  if (!y || !m || !d) return null;
  const dt = new Date(y, m - 1, d);
  return isNaN(dt.getTime()) ? null : dt;
}

/** 'YYYY-MM-DD' -> 'DD/MM/YYYY' */
export function formatarData(iso) {
  const dt = parseDataEvento(iso);
  if (!dt) return iso || '';
  const dd = String(dt.getDate()).padStart(2, '0');
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  return `${dd}/${mm}/${dt.getFullYear()}`;
}

/** Retorna { dia: '15', mes: 'NOV' } para o selo de data do card */
export function dataSelo(iso) {
  const dt = parseDataEvento(iso);
  if (!dt) return null;
  return { dia: String(dt.getDate()).padStart(2, '0'), mes: MESES_CURTOS[dt.getMonth()] };
}

/** 'HH:MM:SS' ou 'HH:MM' -> 'HH:MM' */
export function formatarHora(hora) {
  if (!hora || typeof hora !== 'string') return '';
  return hora.slice(0, 5);
}

/** Texto relativo: 'Hoje', 'Amanhã', 'Em 3 dias', 'Encerrado' */
export function rotuloRelativo(iso) {
  const dt = parseDataEvento(iso);
  if (!dt) return null;
  const hoje = new Date();
  hoje.setHours(0, 0, 0, 0);
  const diff = Math.round((dt.getTime() - hoje.getTime()) / 86400000);
  if (diff < 0) return { texto: 'Encerrado', tipo: 'passado' };
  if (diff === 0) return { texto: 'Hoje', tipo: 'hoje' };
  if (diff === 1) return { texto: 'Amanhã', tipo: 'breve' };
  if (diff <= 7) return { texto: `Em ${diff} dias`, tipo: 'breve' };
  return null;
}

export function isGratuito(preco) {
  const p = Number(preco || 0);
  return !p || isNaN(p) || p === 0;
}

/** 0 -> 'Gratuito', 300 -> 'R$ 300,00' */
export function formatarPreco(preco) {
  if (isGratuito(preco)) return 'Gratuito';
  const p = Number(preco);
  return `R$ ${p.toFixed(2).replace('.', ',')}`;
}

/** Lista de URLs públicas (http) das imagens do evento */
export function getImagensEvento(evento) {
  if (!evento) return [];
  const raw = Array.isArray(evento.imagens) && evento.imagens.length
    ? evento.imagens
    : (evento.imagem ? [evento.imagem] : []);
  return raw
    .map(img => (typeof img === 'string' ? img : (img && img.uri ? img.uri : null)))
    .filter(uri => typeof uri === 'string' && uri.startsWith('http'));
}

function horaFimDoEvento(evento) {
  return evento?.hora_fim || evento?.horaFim || '';
}

/** Abre o menu nativo de compartilhamento (WhatsApp, Instagram, etc.) */
export async function compartilharEvento(evento) {
  if (!evento) return;
  try {
    const linhas = [
      `🎉 ${evento.nome}`,
      evento.data ? `📅 ${formatarData(evento.data)}${evento.hora ? ` às ${formatarHora(evento.hora)}` : ''}` : null,
      evento.local?.nome ? `📍 ${evento.local.nome}` : null,
      `💰 ${formatarPreco(evento.preco)}`,
      '',
      'Vi no EventFlow! 📲',
    ].filter(l => l !== null);
    await Share.share({ message: linhas.join('\n') });
  } catch (error) {
    console.warn('Erro ao compartilhar evento:', error);
  }
}

function paraFormatoAgenda(dt) {
  const pad = n => String(n).padStart(2, '0');
  return `${dt.getFullYear()}${pad(dt.getMonth() + 1)}${pad(dt.getDate())}T${pad(dt.getHours())}${pad(dt.getMinutes())}00`;
}

/** Abre o Google Agenda com o evento já preenchido (não precisa de biblioteca extra) */
export async function adicionarNaAgenda(evento) {
  const dia = parseDataEvento(evento?.data);
  if (!dia) {
    Alert.alert('Atenção', 'Este evento não tem data definida.');
    return;
  }

  const [hIni, mIni] = (formatarHora(evento.hora) || '09:00').split(':').map(Number);
  const inicio = new Date(dia);
  inicio.setHours(hIni || 0, mIni || 0, 0, 0);

  let fim = new Date(inicio.getTime() + 2 * 60 * 60 * 1000); // padrão: 2h de duração
  const horaFim = formatarHora(horaFimDoEvento(evento));
  if (horaFim) {
    const [hFim, mFim] = horaFim.split(':').map(Number);
    const candidato = new Date(dia);
    candidato.setHours(hFim || 0, mFim || 0, 0, 0);
    if (candidato > inicio) fim = candidato;
  }

  const params = [
    'action=TEMPLATE',
    `text=${encodeURIComponent(evento.nome || 'Evento')}`,
    `dates=${paraFormatoAgenda(inicio)}/${paraFormatoAgenda(fim)}`,
    `details=${encodeURIComponent(evento.descricao || '')}`,
    `location=${encodeURIComponent(evento.local?.endereco || evento.local?.nome || '')}`,
  ];

  try {
    await Linking.openURL(`https://calendar.google.com/calendar/render?${params.join('&')}`);
  } catch (error) {
    console.warn('Erro ao abrir agenda:', error);
    Alert.alert('Erro', 'Não foi possível abrir a agenda.');
  }
}
